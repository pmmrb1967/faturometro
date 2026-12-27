/**
 * Prices a supplier announced in a letter ("Atualização das Condições
 * Contratuais"), and whether the invoices charge them. Facts only: the
 * announced prices include network tariffs, which the regulator can change.
 */
import type { Cents } from '../lib/money';
import type { AuditFinding } from './audit';
import { lineInForce, lineKey, type PricedLine } from './line-prices';
import type { Contract, Invoice, IsoDate, PriceNotice } from './types';

/** Every price in a letter; a contract keeps only its own (`noticeForContract`). */
export interface AnnouncedPrices {
  effectiveDate: IsoDate;
  electricity?: {
    /** €/day by contracted power. */
    power: { kva: number; perDay: string }[];
    /** €/kWh by period. */
    energy: PriceNotice['energy'];
  };
  gas?: { escalao: number; perDay: string; perKwh: string }[];
}

/** The announced prices that apply to a contract; null when the letter has none for it. */
export function noticeForContract(
  prices: AnnouncedPrices,
  contract: Pick<Contract, 'sector' | 'electricity' | 'gas'>,
): PriceNotice | null {
  const notice: PriceNotice = { effectiveDate: prices.effectiveDate, energy: {} };
  if (contract.sector === 'electricity' && prices.electricity && contract.electricity) {
    const { powerKva, cycle } = contract.electricity;
    const power = prices.electricity.power.find((row) => Math.abs(row.kva - powerKva) < 0.01);
    if (power) notice.fixedPerDay = power.perDay;
    const { simple, off_empty, empty } = prices.electricity.energy;
    if (cycle === 'simple' && simple) notice.energy.simple = simple;
    if (cycle === 'bi') {
      if (off_empty) notice.energy.off_empty = off_empty;
      if (empty) notice.energy.empty = empty;
    }
  } else if (contract.sector === 'gas' && prices.gas) {
    const row = prices.gas.find((candidate) => candidate.escalao === contract.gas?.escalao);
    if (row) {
      notice.fixedPerDay = row.perDay;
      notice.energy.simple = row.perKwh;
    }
  }
  return notice.fixedPerDay || Object.keys(notice.energy).length > 0 ? notice : null;
}

/** Adds a notice to a contract's; a second reading of the same letter replaces the first. */
export function withNotice(notices: readonly PriceNotice[] = [], notice: PriceNotice) {
  return [...notices.filter((other) => other.effectiveDate !== notice.effectiveDate), notice].sort(
    (a, b) => a.effectiveDate.localeCompare(b.effectiveDate),
  );
}

export interface NoticeCheckItem {
  what: 'fixed' | keyof PriceNotice['energy'];
  announced: string;
  /** Missing when the invoice does not say which price was in force. */
  billed?: string;
  /** What the difference costs on this invoice, without VAT (negative: cheaper). */
  differenceCents?: Cents;
}

const DECIMALS = 6;
const SOCIAL = /social/i;

function item(
  what: NoticeCheckItem['what'],
  announced: string,
  lines: readonly PricedLine[],
): NoticeCheckItem {
  // One charge can have several parts (supplier and network terms): their prices add up.
  const groups = new Map<string, PricedLine[]>();
  for (const line of lines) {
    if (line.unitPrice === undefined || Number(line.unitPrice) <= 0) continue;
    groups.set(lineKey(line), [...(groups.get(lineKey(line)) ?? []), line]);
  }
  const current = [...groups.values()].map((group) => lineInForce(group));
  if (current.length === 0 || current.some((line) => line === undefined))
    return { what, announced };
  const billed = current.reduce((sum, line) => sum + Number(line!.unitPrice), 0).toFixed(DECIMALS);
  // The same price can be on several lines (energy split by VAT rate).
  const quantity = [...groups.values()][0]!
    .filter((line) => Number(line.unitPrice) === Number(current[0]!.unitPrice))
    .reduce((sum, line) => sum + (line.quantity ?? 0), 0);
  return {
    what,
    announced,
    billed,
    differenceCents: Math.round((Number(billed) - Number(announced)) * quantity * 100),
  };
}

export function checkNotice(notice: PriceNotice, lines: readonly PricedLine[]): NoticeCheckItem[] {
  const items: NoticeCheckItem[] = [];
  if (notice.fixedPerDay) {
    const fixed = lines.filter(
      (line) => line.kind === 'power' && line.unit === 'day' && !SOCIAL.test(line.description),
    );
    items.push(item('fixed', notice.fixedPerDay, fixed));
  }
  for (const what of ['simple', 'off_empty', 'empty'] as const) {
    const announced = notice.energy[what];
    if (!announced) continue;
    const energy = lines.filter(
      (line) =>
        line.kind === 'energy' &&
        line.unit === 'kWh' &&
        (what === 'simple' ? line.period === undefined : line.period === what),
    );
    items.push(item(what, announced, energy));
  }
  return items;
}

/** The latest invoice billed under a notice: after its date and before the next one's. */
export function invoiceUnderNotice<T extends Pick<Invoice, 'periodEnd'>>(
  notice: PriceNotice,
  notices: readonly PriceNotice[],
  invoices: readonly T[],
): T | undefined {
  const next = notices
    .map((other) => other.effectiveDate)
    .filter((date) => date > notice.effectiveDate)
    .sort()[0];
  return invoices
    .filter(
      ({ periodEnd }) =>
        periodEnd !== undefined && periodEnd > notice.effectiveDate && (!next || periodEnd < next),
    )
    .sort((a, b) => a.periodEnd!.localeCompare(b.periodEnd!))
    .at(-1);
}

/** Differences below this (on the whole invoice) are rounding of the announced prices. */
const TOLERANCE_CENTS = 5;

export interface AnnouncedRise {
  effectiveDate: IsoDate;
  /** Prices the invoice charges above what was announced. */
  above: NoticeCheckItem['what'][];
  /** Something other than prices also costs more (a discount gone, a new charge). */
  others: boolean;
}

/**
 * Whether the price rises of an audit were announced in a letter already read.
 * Null when they were not, or when the invoice does not allow checking it.
 */
export function announcedRise(
  findings: readonly AuditFinding[],
  notices: readonly PriceNotice[],
  invoice: Pick<Invoice, 'periodEnd'>,
  lines: readonly PricedLine[],
): AnnouncedRise | null {
  const rises = findings.filter(
    (finding) => finding.kind === 'price_changed' && Number(finding.after) > Number(finding.before),
  );
  const notice = notices.find((candidate) => invoiceUnderNotice(candidate, notices, [invoice]));
  if (rises.length === 0 || !notice) return null;
  const items = checkNotice(notice, lines);
  if (items.length === 0 || items.some((entry) => entry.billed === undefined)) return null;
  return {
    effectiveDate: notice.effectiveDate,
    above: items
      .filter((entry) => (entry.differenceCents ?? 0) >= TOLERANCE_CENTS)
      .map((entry) => entry.what),
    others: findings.some(
      (finding) => finding.kind !== 'price_changed' && finding.kind !== 'extra_usage',
    ),
  };
}
