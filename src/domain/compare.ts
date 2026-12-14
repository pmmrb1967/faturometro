/**
 * Electricity comparator (PLAN.md §8): annual consumption from the user's
 * readings or from an E-Redes export (consumption-profile.ts), current cost from the latest invoice's prices, and the estimated
 * annual cost of every valid ERSE offer for the same power. "Estimativa",
 * never "poupança garantida".
 */
import { breakdownFromLines, periodDays, type InvoiceBreakdown } from './contract-prices';
import { estimateCost, type Consumption, type Household, type Prices } from './electricity-cost';
import { powerKey, type CycleCode, type CyclePrices, type Offer } from './erse';
import { METER_CYCLES, type MeterCycle, type MeterPeriod, type PeriodsMap } from './time-cycles';
import type { Invoice, InvoiceLine, IsoDate, Reading } from './types';

const YEAR = 365;

export interface AnnualUsage {
  /** kWh per year by meter period (empty/full/peak/offEmpty) and in total. */
  byPeriod: Partial<Record<'empty' | 'offEmpty' | 'full' | 'peak', number>>;
  total: number;
  /** Days of real data behind the estimate (< 365 → extrapolated). */
  daysCovered: number;
  /** kWh per year by period of each meter cycle: known from an E-Redes export only. */
  byCycle?: Record<MeterCycle, Record<MeterPeriod, number>>;
  /** Set when the consumption comes from an E-Redes export instead of the invoices. */
  source?: { kind: 'eredes'; from: IsoDate; to: IsoDate; map: PeriodsMap };
}

/**
 * Estimated readings that a later real reading replaced: an invoice that
 * settles earlier estimates (e.g. Repsol gas, "Acerto") bills the real
 * consumption since the previous real reading and credits the estimates
 * billed meanwhile, so those estimates must not be counted again.
 */
function replacedEstimates(
  invoices: readonly Invoice[],
  readings: readonly Reading[],
  settling: ReadonlySet<string>,
): Set<Reading> {
  const order = new Map(
    [...invoices]
      .sort((a, b) => a.periodEnd!.localeCompare(b.periodEnd!))
      .map((invoice, index) => [invoice.id, index]),
  );
  const replaced = new Set<Reading>();
  for (const id of settling) {
    const position = order.get(id);
    if (position === undefined) continue;
    const before = readings.filter(
      (reading) => (order.get(reading.invoiceId) ?? Infinity) < position,
    );
    const lastReal = before
      .filter((reading) => reading.readingType !== 'estimated')
      .reduce<string | null>(
        (last, reading) => (last && last > reading.dateTo ? last : reading.dateTo),
        null,
      );
    for (const reading of before) {
      if (reading.readingType === 'estimated' && (!lastReal || reading.dateTo > lastReal)) {
        replaced.add(reading);
      }
    }
  }
  return replaced;
}

/**
 * Readings of invoices whose period ends in the last 12 months, scaled to a
 * year. `settling`: invoices that settle earlier estimates (their lines have
 * adjustments, gas-cost.ts hasEarlierAdjustments); the estimates they replace
 * are left out and the days of those invoices counted, older ones included.
 */
export function annualUsage(
  invoices: Invoice[],
  allReadings: Reading[],
  today: string,
  settling: ReadonlySet<string> = new Set(),
): AnnualUsage | null {
  const since = new Date(`${today}T00:00:00Z`);
  since.setUTCDate(since.getUTCDate() - YEAR);
  const from = since.toISOString().slice(0, 10);
  const dated = invoices.filter((invoice) => invoice.periodStart && invoice.periodEnd);
  const readings = allReadings.filter((reading) => reading.unit === 'kWh');
  const recent = dated.filter((invoice) => invoice.periodEnd! > from);
  const ids = new Set(recent.map((invoice) => invoice.id));
  const replaced = replacedEstimates(
    dated,
    readings,
    new Set([...settling].filter((id) => ids.has(id))),
  );
  // The real reading also covers the days of the invoices whose estimates it replaced.
  for (const reading of replaced) ids.add(reading.invoiceId);
  const daysCovered = dated
    .filter((invoice) => ids.has(invoice.id))
    .reduce((sum, invoice) => sum + periodDays(invoice.periodStart!, invoice.periodEnd!), 0);
  const kwhReadings = readings.filter(
    (reading) => ids.has(reading.invoiceId) && !replaced.has(reading),
  );
  if (daysCovered === 0 || kwhReadings.length === 0) return null;

  const scale = YEAR / daysCovered;
  const byPeriod: AnnualUsage['byPeriod'] = {};
  let total = 0;
  for (const reading of kwhReadings) {
    total += reading.quantity;
    const key = reading.period === 'off_empty' ? 'offEmpty' : reading.period;
    if (key) byPeriod[key] = (byPeriod[key] ?? 0) + reading.quantity;
  }
  for (const key of Object.keys(byPeriod) as (keyof AnnualUsage['byPeriod'])[]) {
    byPeriod[key] = (byPeriod[key] ?? 0) * scale;
  }
  return { byPeriod, total: total * scale, daysCovered };
}

/**
 * Consumption split for an ERSE cycle, or null when the readings cannot split
 * it. With an E-Redes profile, the split of the given meter cycle.
 */
export function consumptionFor(
  cycle: CycleCode,
  usage: AnnualUsage,
  meterCycle: MeterCycle = 'daily',
): Consumption | null {
  if (cycle === '1') return { simple: usage.total };
  const split = usage.byCycle?.[meterCycle];
  if (split) {
    return cycle === '2'
      ? { empty: split.empty, offEmpty: split.full + split.peak }
      : { empty: split.empty, full: split.full, peak: split.peak };
  }
  const { empty, offEmpty, full, peak } = usage.byPeriod;
  if (cycle === '2') {
    if (empty === undefined) return null;
    const rest =
      offEmpty ??
      (full !== undefined || peak !== undefined ? (full ?? 0) + (peak ?? 0) : undefined);
    return rest === undefined ? null : { empty, offEmpty: rest };
  }
  if (empty === undefined || full === undefined || peak === undefined) return null;
  return { empty, full, peak };
}

function offerPrices(offer: Offer, prices: CyclePrices): Prices {
  return {
    fixedPerDay: prices.fixedPerDay,
    energy: {
      ...(prices.simple !== undefined ? { simple: prices.simple } : {}),
      ...(prices.offEmpty !== undefined ? { offEmpty: prices.offEmpty } : {}),
      ...(prices.empty !== undefined ? { empty: prices.empty } : {}),
      ...(prices.full !== undefined ? { full: prices.full } : {}),
      ...(prices.peak !== undefined ? { peak: prices.peak } : {}),
    },
    fixedTermDiscountPct: offer.discounts.fixedTermPct,
    energyDiscountPct: offer.discounts.energyPct,
    energyDiscountPerKwh: offer.discounts.energyPerKwh,
    discountPerYear: offer.discounts.fixedPerYear,
    servicesPerYearWithVat: offer.servicesPerYearWithVat,
  };
}

export interface OfferResult {
  offer: Offer;
  cycle: CycleCode;
  annualCents: number;
  /** Positive = cheaper than the current contract. */
  savingCents: number;
  /** The offer's prices used, for the contracted power and this cycle (without VAT). */
  prices: CyclePrices;
  /** Daily or weekly, the cheaper for this consumption (bi- and tri-hourly with an E-Redes profile). */
  meterCycle?: MeterCycle;
}

export interface Comparison {
  usage: AnnualUsage;
  currentAnnualCents: number;
  /** The current contract's prices, from the latest invoice (without VAT, before discounts). */
  currentPrices: CyclePrices;
  results: OfferResult[];
}

export interface CompareInput {
  offers: Offer[];
  /** Lines and period of the latest electricity invoice (current prices and common charges). */
  latest: { lines: InvoiceLine[]; periodStart: string; periodEnd: string };
  usage: AnnualUsage;
  household: Household;
  today: string;
  /** Cycle of the current contract's meter (daily when not known). */
  currentMeterCycle?: MeterCycle;
}

function currentBreakdown(input: CompareInput): InvoiceBreakdown | null {
  return breakdownFromLines(
    input.latest.lines,
    periodDays(input.latest.periodStart, input.latest.periodEnd),
  );
}

/** Annual consumption split the way the current contract is billed. */
function currentConsumption(
  breakdown: InvoiceBreakdown,
  usage: AnnualUsage,
  meterCycle: MeterCycle,
): Consumption | null {
  const billed = Object.keys(breakdown.consumption) as (keyof Consumption)[];
  if (billed.length === 1 && billed[0] === 'simple') return { simple: usage.total };
  if (billed.includes('full') || billed.includes('peak')) {
    return consumptionFor('3', usage, meterCycle);
  }
  return consumptionFor('2', usage, meterCycle);
}

export function compareOffers(input: CompareInput): Comparison | null {
  const breakdown = currentBreakdown(input);
  if (!breakdown) return null;
  const consumption = currentConsumption(
    breakdown,
    input.usage,
    input.currentMeterCycle ?? 'daily',
  );
  if (!consumption) return null;
  const current = estimateCost(
    breakdown.prices,
    consumption,
    YEAR,
    input.household,
    breakdown.common,
  );

  const key = powerKey(input.household.powerKva);
  const results: OfferResult[] = [];
  for (const offer of input.offers) {
    if (offer.validFrom && offer.validFrom > input.today) continue;
    if (offer.validTo && offer.validTo < input.today) continue;
    const byCycle = offer.prices[key];
    if (!byCycle) continue;
    for (const cycle of ['1', '2', '3'] as const) {
      const prices = byCycle[cycle];
      if (!prices) continue;
      // With a profile, a bi- or tri-hourly offer can go on either meter cycle: the cheaper.
      const meterCycles = cycle !== '1' && input.usage.byCycle ? METER_CYCLES : [undefined];
      let best: OfferResult | null = null;
      for (const meterCycle of meterCycles) {
        const split = consumptionFor(cycle, input.usage, meterCycle);
        if (!split) continue;
        const estimate = estimateCost(
          offerPrices(offer, prices),
          split,
          YEAR,
          input.household,
          breakdown.common,
        );
        if (best && best.annualCents <= estimate.totalCents) continue;
        best = {
          offer,
          cycle,
          annualCents: estimate.totalCents,
          savingCents: current.totalCents - estimate.totalCents,
          prices,
          ...(meterCycle ? { meterCycle } : {}),
        };
      }
      if (best) results.push(best);
    }
  }
  results.sort((a, b) => a.annualCents - b.annualCents);
  return {
    usage: input.usage,
    currentAnnualCents: current.totalCents,
    currentPrices: { fixedPerDay: breakdown.prices.fixedPerDay, ...breakdown.prices.energy },
    results,
  };
}
