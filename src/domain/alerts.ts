/**
 * Alert rules (PLAN.md §9). Pure: given contracts, invoices, lines, readings,
 * settings and today's date, returns the alerts that should exist now.
 * Each alert has a stable key, so recomputing replaces it and a dismissed
 * alert stays dismissed.
 */
import { sameSupplyPoint } from './consumption-profile';
import {
  checkInvoices,
  periods2027Notice,
  PERIODS_2027_ALERT_FROM,
  PERIODS_2027_ALERT_TO,
} from './eredes-check';
import { insuranceRenewalDate } from './insurance';
import { auditInvoice, needsAuditAlert, type AuditFinding } from './audit';
import { oldCharges, prescriptionApplies } from './prescription';
import { isSocialDiscount, socialTariffState, socialTariffSuggestions } from './social-tariff';
import { autoPaidDateOf, debitDateOf, invoicePaid, paymentId } from './month';
import type {
  Alert,
  ConsumptionProfile,
  Contract,
  Invoice,
  InvoiceLine,
  Payment,
  Reading,
  Sector,
  Settings,
  Warranty,
} from './types';
import {
  hasWarranty,
  PRESUMPTION_ALERT_DAYS,
  warrantyMilestones,
  warrantyStatus,
} from './warranty';

export const MISSING_INVOICE_DAYS = 40;
/** The meter reading reminder shows this many days before the window opens. */
export const READING_NOTICE_DAYS = 3;
/** Old charges are flagged on invoices issued in the last days, while they may be unpaid. */
export const OLD_CHARGES_RECENT_DAYS = 60;
/** An invoice not marked as paid is flagged this many days before it is due. */
export const PAYMENT_DUE_DAYS = 3;
export const ESTIMATED_IN_A_ROW = 3;
/** Days after a billing period's length before an invoice counts as missing. */
const MISSING_INVOICE_SLACK_DAYS = 10;
/** Invoice intervals looked at for the usual rhythm. */
const RHYTHM_INVOICES = 6;
/** Shorter intervals are not the rhythm (credit notes, split documents). */
const MIN_INTERVAL_DAYS = 7;
/** With a usual rhythm: days after the usual arrival before an invoice counts as missing… */
export const MISSING_AFTER_USUAL_DAYS = 5;
/** …or days before the usual due date, whichever comes first. */
export const MISSING_BEFORE_DUE_DAYS = 3;
const PRICE_HISTORY = 3;
/** Total-based price rule only where the total does not depend on consumption. */
const FIXED_PRICE_SECTORS: readonly Sector[] = ['telecom', 'transport', 'other'];
const ENERGY_SECTORS: readonly Sector[] = ['electricity', 'gas'];

export type AlertDraft = Omit<Alert, 'id' | 'updatedAt' | 'createdAt' | 'message'> & {
  /** Stable identity: same situation → same key. */
  key: string;
};

export interface AlertInput {
  contracts: Contract[];
  invoices: Invoice[];
  lines: InvoiceLine[];
  readings: Reading[];
  /** "Paid" marks; the due-payment alert only shows for users who mark payments. */
  payments?: Payment[];
  settings: Pick<Settings, 'priceIncreaseThresholdPct' | 'loyaltyAlertDays'>;
  /** Legal warranties of purchases: an alert in their last days. */
  warranties?: Pick<Warranty, 'id' | 'product' | 'deliveryDate' | 'months' | 'retiredOn'>[];
  /** E-Redes consumption, one per CPE: invoices checked against it. */
  consumptionProfiles?: ConsumptionProfile[];
  /** ISO date. */
  today: string;
}

const DAY_MS = 86_400_000;

export function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / DAY_MS);
}

function byDate(a: Invoice, b: Invoice): number {
  return a.issueDate.localeCompare(b.issueDate) || a.createdAt.localeCompare(b.createdAt);
}

function loyaltyAlert(contract: Contract, input: AlertInput): AlertDraft | null {
  if (!contract.loyaltyEndDate) return null;
  const daysLeft = daysBetween(input.today, contract.loyaltyEndDate);
  if (daysLeft < 0) return null;
  // The smallest threshold already reached (60 → 30 → 7): a new alert at each step.
  const reached = [...input.settings.loyaltyAlertDays]
    .sort((a, b) => a - b)
    .find((threshold) => daysLeft <= threshold);
  if (reached === undefined) return null;
  return {
    key: `${contract.id}:loyalty_ending:${contract.loyaltyEndDate}:${reached}`,
    contractId: contract.id,
    kind: 'loyalty_ending',
    severity: daysLeft <= 30 ? 'warning' : 'info',
    data: { endDate: contract.loyaltyEndDate, daysLeft, threshold: reached },
  };
}

/** Insurance renewal letter: the premium goes up at the next renewal (before it is paid). */
function premiumNotice(contract: Contract, input: AlertInput): AlertDraft | null {
  const renewal = contract.insurance?.renewal;
  if (contract.sector !== 'insurance' || !renewal || renewal.date < input.today) return null;
  if (renewal.nextCents <= renewal.currentCents || renewal.currentCents <= 0) return null;
  return {
    key: `${contract.id}:premium_notice:${renewal.date}`,
    contractId: contract.id,
    kind: 'premium_notice',
    severity: 'warning',
    data: {
      date: renewal.date,
      before: renewal.currentCents,
      after: renewal.nextCents,
      increasePct: ((renewal.nextCents - renewal.currentCents) / renewal.currentCents) * 100,
    },
  };
}

/** Insurance: before the policy renews (same steps as loyalty). */
function renewalAlert(
  contract: Contract,
  history: Invoice[],
  input: AlertInput,
): AlertDraft | null {
  if (contract.sector !== 'insurance') return null;
  const renewal = insuranceRenewalDate(contract, history, input.today);
  if (!renewal) return null;
  // The renewal letter's notice already says when, and for how much.
  if (premiumNotice(contract, input)?.data?.date === renewal) return null;
  const daysLeft = daysBetween(input.today, renewal);
  if (daysLeft < 0) return null;
  const reached = [...input.settings.loyaltyAlertDays]
    .sort((a, b) => a - b)
    .find((threshold) => daysLeft <= threshold);
  if (reached === undefined) return null;
  return {
    key: `${contract.id}:renewal:${renewal}:${reached}`,
    contractId: contract.id,
    kind: 'renewal',
    severity: daysLeft <= 30 ? 'warning' : 'info',
    data: { date: renewal, daysLeft, threshold: reached },
  };
}

function baseFee(lines: InvoiceLine[]): number | null {
  const fees = lines.filter((line) => line.kind === 'base_fee');
  return fees.length > 0 ? fees.reduce((sum, line) => sum + line.amountCents, 0) : null;
}

/** Energy price in €/kWh (or €/m³), weighted by quantity; null when the invoice has no unit prices. */
function energyUnitPrice(lines: InvoiceLine[]): number | null {
  const energy = lines.filter(
    (line) => line.kind === 'energy' && line.unitPrice !== undefined && (line.quantity ?? 0) > 0,
  );
  const quantity = energy.reduce((sum, line) => sum + (line.quantity ?? 0), 0);
  if (quantity === 0) return null;
  return (
    energy.reduce((sum, line) => sum + Number(line.unitPrice) * (line.quantity ?? 0), 0) / quantity
  );
}

function priceAlert(
  contract: Contract,
  history: Invoice[],
  linesOf: (invoice: Invoice) => InvoiceLine[],
  input: AlertInput,
): AlertDraft | null {
  const latest = history.at(-1);
  const previous = history.at(-2);
  // Tolls and parking: the amount follows usage, there is no price to compare.
  if (!latest || !previous || contract.usageBased) return null;
  const threshold = input.settings.priceIncreaseThresholdPct / 100;
  const make = (reason: string, before: number, after: number): AlertDraft => ({
    key: `${contract.id}:price_increase:${latest.id}`,
    contractId: contract.id,
    kind: 'price_increase',
    severity: 'warning',
    data: {
      invoiceId: latest.id,
      reason,
      before,
      after,
      increasePct: ((after - before) / before) * 100,
    },
  });

  // Insurance: what was paid against the previous premium (receipts are yearly or by instalment).
  if (contract.sector === 'insurance') {
    return previous.totalCents > 0 && latest.totalCents > previous.totalCents * (1 + threshold)
      ? make('premium', previous.totalCents, latest.totalCents)
      : null;
  }

  // Monthly base fee went up (any sector that bills one).
  const feeNow = baseFee(linesOf(latest));
  const feeBefore = baseFee(linesOf(previous));
  if (feeNow !== null && feeBefore !== null && feeBefore > 0 && feeNow > feeBefore) {
    return make('base_fee', feeBefore, feeNow);
  }

  if (ENERGY_SECTORS.includes(contract.sector)) {
    const priceNow = energyUnitPrice(linesOf(latest));
    const priceBefore = energyUnitPrice(linesOf(previous));
    if (priceNow !== null && priceBefore !== null && priceNow > priceBefore * (1 + threshold)) {
      return make('unit_price', priceBefore, priceNow);
    }
    return null;
  }

  if (FIXED_PRICE_SECTORS.includes(contract.sector)) {
    const earlier = history.slice(-1 - PRICE_HISTORY, -1);
    if (earlier.length < PRICE_HISTORY) return null;
    const average = earlier.reduce((sum, invoice) => sum + invoice.totalCents, 0) / earlier.length;
    if (average > 0 && latest.totalCents > average * (1 + threshold)) {
      return make('total', Math.round(average), latest.totalCents);
    }
  }
  return null;
}

function estimatedAlert(
  contract: Contract,
  history: Invoice[],
  readingsOf: (invoice: Invoice) => Reading[],
): AlertDraft | null {
  let streak = 0;
  for (const invoice of [...history].reverse()) {
    const readings = readingsOf(invoice);
    if (readings.length > 0 && readings.every((reading) => reading.readingType === 'estimated')) {
      streak++;
    } else {
      break;
    }
  }
  if (streak < ESTIMATED_IN_A_ROW) return null;
  const latest = history.at(-1);
  return {
    key: `${contract.id}:estimated_readings:${latest?.id}`,
    contractId: contract.id,
    kind: 'estimated_readings',
    severity: 'warning',
    data: { count: streak },
  };
}

function profileOf(contract: Contract, input: AlertInput): ConsumptionProfile | undefined {
  if (contract.sector !== 'electricity') return undefined;
  return input.consumptionProfiles?.find((profile) =>
    sameSupplyPoint(profile.supplyPointId, contract.supplyPointId),
  );
}

/** Recent estimated invoices that bill clearly more than E-Redes recorded in the same period. */
function eredesMismatchAlerts(
  contract: Contract,
  history: Invoice[],
  linesOf: (invoice: Invoice) => InvoiceLine[],
  readingsOf: (invoice: Invoice) => Reading[],
  input: AlertInput,
): AlertDraft[] {
  const profile = profileOf(contract, input);
  if (!profile) return [];
  const recent = history.filter(
    (invoice) => daysBetween(invoice.issueDate, input.today) <= OLD_CHARGES_RECENT_DAYS,
  );
  return checkInvoices(recent, recent.flatMap(readingsOf), recent.flatMap(linesOf), profile)
    .filter((check) => check.overbilled)
    .map((check) => ({
      key: `${contract.id}:eredes_mismatch:${check.invoiceId}`,
      contractId: contract.id,
      kind: 'eredes_mismatch',
      severity: 'warning',
      data: {
        invoiceId: check.invoiceId,
        issueDate: check.issueDate,
        periodStart: check.periodStart,
        periodEnd: check.periodEnd,
        billedKwh: Math.round(check.billedKwh),
        eredesKwh: Math.round(check.eredesKwh),
      },
    }));
}

/** Bi and tri-horária: the empty hours move while the meters are reprogrammed (2nd half of 2027). */
function periods2027Alert(contract: Contract, input: AlertInput): AlertDraft | null {
  if (input.today < PERIODS_2027_ALERT_FROM || input.today > PERIODS_2027_ALERT_TO) return null;
  const notice = periods2027Notice(contract, profileOf(contract, input), input.today);
  if (!notice) return null;
  return {
    key: `${contract.id}:periods_2027`,
    contractId: contract.id,
    kind: 'periods_2027',
    severity: 'info',
    data: { ...notice },
  };
}

/** The newest invoice says when to send the next meter reading: remind until the window closes. */
function meterReadingAlert(
  contract: Contract,
  history: Invoice[],
  today: string,
): AlertDraft | null {
  const window = history.findLast((invoice) => invoice.readingWindow)?.readingWindow;
  if (!window || today > window.end) return null;
  if (daysBetween(today, window.start) > READING_NOTICE_DAYS) return null;
  return {
    key: `${contract.id}:meter_reading:${window.start}`,
    contractId: contract.id,
    kind: 'meter_reading',
    severity: 'info',
    data: { start: window.start, end: window.end },
  };
}

/** Recent invoices that bill services from more than six months before: invoke before paying. */
function oldChargesAlerts(
  contract: Contract,
  history: Invoice[],
  today: string,
  isPaid: (invoice: Invoice) => boolean,
): AlertDraft[] {
  if (!prescriptionApplies(contract.sector)) return [];
  return history.flatMap((invoice) => {
    // Once paid, the right to invoke it is gone: nothing to say.
    if (isPaid(invoice)) return [];
    if (daysBetween(invoice.issueDate, today) > OLD_CHARGES_RECENT_DAYS) return [];
    const old = oldCharges(invoice);
    if (!old) return [];
    // Paid by direct debit: it pays itself on that day.
    const debitDate = debitDateOf(invoice, contract);
    return [
      {
        key: `${contract.id}:old_charges:${invoice.id}`,
        contractId: contract.id,
        kind: 'old_charges' as const,
        severity: 'warning' as const,
        data: { ...old, ...(debitDate && debitDate >= today ? { debitDate } : {}) },
      },
    ];
  });
}

/**
 * Invoices due in the next days and not paid: the direct debit coming (for
 * everyone), or the due date (only for users who mark payments).
 */
function paymentDueAlerts(
  contract: Contract,
  history: Invoice[],
  today: string,
  isPaid: (invoice: Invoice) => boolean,
  marksPayments: boolean,
): AlertDraft[] {
  return history.flatMap((invoice): AlertDraft[] => {
    if (invoice.totalCents <= 0 || isPaid(invoice)) return [];
    const debitDate = debitDateOf(invoice, contract);
    if (debitDate) {
      const daysLeft = daysBetween(today, debitDate);
      if (daysLeft < 0 || daysLeft > PAYMENT_DUE_DAYS) return [];
      return [
        {
          key: `${contract.id}:direct_debit_soon:${invoice.id}`,
          contractId: contract.id,
          kind: 'direct_debit_soon' as const,
          severity: 'info' as const,
          data: { invoiceId: invoice.id, debitDate, totalCents: invoice.totalCents, daysLeft },
        },
      ];
    }
    if (!marksPayments || !invoice.dueDate) return [];
    const daysLeft = daysBetween(today, invoice.dueDate);
    if (daysLeft < 0 || daysLeft > PAYMENT_DUE_DAYS) return [];
    return [
      {
        key: `${contract.id}:payment_due:${invoice.id}`,
        contractId: contract.id,
        kind: 'payment_due' as const,
        severity: 'info' as const,
        data: {
          invoiceId: invoice.id,
          dueDate: invoice.dueDate,
          totalCents: invoice.totalCents,
          daysLeft,
        },
      },
    ];
  });
}

/** The previous invoice had the social tariff discount and the latest one does not. */
function socialTariffLostAlert(
  contract: Contract,
  history: Invoice[],
  linesOf: (invoice: Invoice) => InvoiceLine[],
): AlertDraft | null {
  const social = socialTariffState(contract, history, linesOf);
  if (social?.state !== 'lost') return null;
  return {
    key: `${contract.id}:social_tariff_lost:${social.invoice.id}`,
    contractId: contract.id,
    kind: 'social_tariff_lost',
    severity: 'warning',
    data: {
      issueDate: social.invoice.issueDate,
      previousIssueDate: social.previous.issueDate,
      previousDiscountCents: social.previousDiscountCents,
    },
  };
}

/** How often a contract's invoices arrive and how long after they are due (both medians). */
export interface InvoiceRhythm {
  intervalDays: number;
  dueAfterDays?: number;
}

/** Usual rhythm from the latest invoices; null with fewer than `minIntervals` + 1. */
export function invoiceRhythm(history: readonly Invoice[], minIntervals = 2): InvoiceRhythm | null {
  const recent = history.slice(-(RHYTHM_INVOICES + 1));
  // Invoices a few days apart (a credit note, two documents of one bill) are not the rhythm.
  const intervals = recent
    .slice(1)
    .map((invoice, index) => daysBetween(recent[index]!.issueDate, invoice.issueDate))
    .filter((days) => days >= MIN_INTERVAL_DAYS);
  if (intervals.length < minIntervals) return null;
  const dueAfter = recent
    .filter((invoice) => invoice.dueDate && invoice.dueDate >= invoice.issueDate)
    .map((invoice) => daysBetween(invoice.issueDate, invoice.dueDate!));
  return {
    intervalDays: median(intervals),
    ...(dueAfter.length >= 2 ? { dueAfterDays: median(dueAfter) } : {}),
  };
}

/** Upper median: with an even count, the later of the two, so a warning never comes early. */
export function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)]!;
}

function addDays(date: string, days: number): string {
  return new Date(Date.parse(`${date}T00:00:00Z`) + days * DAY_MS).toISOString().slice(0, 10);
}

/**
 * The next invoice has not been added. With a usual rhythm: a few days after
 * it usually arrives, or a few days before it is usually due, whichever comes
 * first. Without one: after 40 days, or the billed period plus 10 days.
 */
function missingAlert(contract: Contract, history: Invoice[], today: string): AlertDraft | null {
  const latest = history.at(-1);
  if (!contract.active || !latest) return null;
  const days = daysBetween(latest.issueDate, today);
  const draft = (extra: Record<string, unknown> = {}): AlertDraft => ({
    key: `${contract.id}:missing_invoice:${latest.id}`,
    contractId: contract.id,
    kind: 'missing_invoice',
    severity: 'info',
    data: { lastIssueDate: latest.issueDate, days, ...extra },
  });

  const rhythm = invoiceRhythm(history);
  if (rhythm) {
    const expectedIssueDate = addDays(latest.issueDate, rhythm.intervalDays);
    let from = addDays(expectedIssueDate, MISSING_AFTER_USUAL_DAYS);
    if (rhythm.dueAfterDays === undefined) {
      return today >= from ? draft({ expectedIssueDate }) : null;
    }
    const expectedDueDate = addDays(expectedIssueDate, rhythm.dueAfterDays);
    const beforeDue = addDays(expectedDueDate, -MISSING_BEFORE_DUE_DAYS);
    if (beforeDue < from)
      from = beforeDue > expectedIssueDate ? beforeDue : addDays(expectedIssueDate, 1);
    return today >= from ? draft({ expectedIssueDate, expectedDueDate }) : null;
  }

  // Invoices for longer periods (bimonthly water, yearly insurance) come less often.
  const period =
    latest.periodStart && latest.periodEnd
      ? daysBetween(latest.periodStart, latest.periodEnd) + 1
      : 0;
  if (days <= Math.max(MISSING_INVOICE_DAYS, period + MISSING_INVOICE_SLACK_DAYS)) return null;
  return draft();
}

/** Discounts gone, new charges or above the contracted price (price rises have their own alert). */
function auditAlert(
  contract: Contract,
  history: Invoice[],
  linesOf: (invoice: Invoice) => InvoiceLine[],
): AlertDraft | null {
  const latest = history.at(-1);
  if (!latest) return null;
  const previous = history.at(-2);
  const audit = auditInvoice({
    contract,
    invoice: latest,
    lines: linesOf(latest),
    ...(previous ? { previous, previousLines: linesOf(previous) } : {}),
  });
  // A social tariff discount that ended has its own alert.
  const findings = audit.findings.filter(
    (finding: AuditFinding) =>
      finding.kind !== 'discount_ended' ||
      !isSocialDiscount({ kind: 'discount', description: finding.description }),
  );
  if (!needsAuditAlert({ ...audit, findings })) return null;
  const kinds = [...new Set(findings.map((finding) => finding.kind))];
  return {
    key: `${contract.id}:invoice_audit:${latest.id}`,
    contractId: contract.id,
    kind: 'invoice_audit',
    severity: 'warning',
    data: { invoiceId: latest.id, issueDate: latest.issueDate, kinds },
  };
}

export function computeAlerts(input: AlertInput): AlertDraft[] {
  const linesByInvoice = groupBy(input.lines, (line) => line.invoiceId);
  const readingsByInvoice = groupBy(input.readings, (reading) => reading.invoiceId);
  const invoicesByContract = groupBy(input.invoices, (invoice) => invoice.contractId);
  const linesOf = (invoice: Invoice) => linesByInvoice.get(invoice.id) ?? [];
  const readingsOf = (invoice: Invoice) => readingsByInvoice.get(invoice.id) ?? [];
  const payments = new Map((input.payments ?? []).map((payment) => [payment.id, payment]));
  const contractById = new Map(input.contracts.map((contract) => [contract.id, contract]));
  const isPaid = (invoice: Invoice) =>
    invoicePaid(
      payments.get(paymentId({ invoiceId: invoice.id })),
      autoPaidDateOf(invoice, contractById.get(invoice.contractId)),
      input.today,
    ) !== null;
  // Users who never mark payments would get the due-date alert for every invoice.
  const marksPayments = [...payments.values()].some((payment) => payment.paidOn);

  const withSocialTariff = new Set(
    input.contracts
      .filter(
        (contract) =>
          socialTariffState(contract, invoicesByContract.get(contract.id) ?? [], linesOf)?.state ===
          'active',
      )
      .map((contract) => contract.id),
  );
  const suggestions: AlertDraft[] = socialTariffSuggestions(input.contracts, withSocialTariff).map(
    ({ contractId, suggestion }) => ({
      key: `${contractId}:social_tariff_suggestion:${suggestion}`,
      contractId,
      kind: 'social_tariff_suggestion',
      // Gas has it and electricity not: very likely a right not applied.
      severity: suggestion === 'electricity_missing' ? 'warning' : 'info',
      data: { suggestion },
    }),
  );

  const perContract = input.contracts
    .filter((contract) => contract.active)
    .flatMap((contract) => {
      const history = [...(invoicesByContract.get(contract.id) ?? [])].sort(byDate);
      return [
        loyaltyAlert(contract, input),
        renewalAlert(contract, history, input),
        premiumNotice(contract, input),
        priceAlert(contract, history, linesOf, input),
        estimatedAlert(contract, history, readingsOf),
        meterReadingAlert(contract, history, input.today),
        missingAlert(contract, history, input.today),
        auditAlert(contract, history, linesOf),
        socialTariffLostAlert(contract, history, linesOf),
        ...oldChargesAlerts(contract, history, input.today, isPaid),
        ...paymentDueAlerts(contract, history, input.today, isPaid, marksPayments),
        ...eredesMismatchAlerts(contract, history, linesOf, readingsOf, input),
        periods2027Alert(contract, input),
      ].filter((alert): alert is AlertDraft => alert !== null);
    });
  return [...perContract, ...suggestions, ...warrantyAlerts(input.warranties ?? [], input.today)];
}

/**
 * A warranty in its last days, or near the end of the presumption of the
 * defect (not tied to a contract: `contractId` is empty). Only items in use
 * with a warranty recorded.
 */
export function warrantyAlerts(
  warranties: readonly Pick<Warranty, 'id' | 'product' | 'deliveryDate' | 'months' | 'retiredOn'>[],
  today: string,
): AlertDraft[] {
  return warranties.flatMap((warranty): AlertDraft[] => {
    if (warranty.retiredOn || !hasWarranty(warranty)) return [];
    const presumption = warrantyMilestones(warranty).find(
      (milestone) => milestone.kind === 'presumption',
    );
    const proofDays = presumption ? daysBetween(today, presumption.date) : -1;
    const proof: AlertDraft[] =
      presumption && proofDays >= 0 && proofDays <= PRESUMPTION_ALERT_DAYS
        ? [
            {
              key: `warranty:${warranty.id}:proof`,
              contractId: '',
              kind: 'warranty_proof',
              severity: 'info',
              data: {
                warrantyId: warranty.id,
                product: warranty.product,
                date: presumption.date,
                daysLeft: proofDays,
              },
            },
          ]
        : [];
    const status = warrantyStatus(warranty, today);
    if (status.state !== 'ending') return proof;
    return [
      ...proof,
      {
        key: `warranty:${warranty.id}:ending`,
        contractId: '',
        kind: 'warranty_ending' as const,
        severity: 'info' as const,
        data: {
          warrantyId: warranty.id,
          product: warranty.product,
          endDate: status.endDate,
          daysLeft: status.daysLeft,
        },
      },
    ];
  });
}

function groupBy<T>(items: T[], key: (item: T) => string): Map<string, T[]> {
  const groups = new Map<string, T[]>();
  for (const item of items) {
    const group = groups.get(key(item));
    if (group) group.push(item);
    else groups.set(key(item), [item]);
  }
  return groups;
}
