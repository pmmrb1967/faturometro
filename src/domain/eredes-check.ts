/**
 * What the E-Redes consumption profile says about the invoices
 * (docs/superpowers/specs/2026-12-14-eredes-invoice-check-design.md):
 * kWh billed against kWh the meter recorded in the same period, and the
 * notice of the 2027 time periods for bi and tri-horária contracts.
 */
import { profileUsage } from './consumption-profile';
import type { ConsumptionProfile, Contract, Invoice, InvoiceLine, IsoDate, Reading } from './types';

/** An estimated invoice is over-billed from this many kWh above E-Redes… */
export const EREDES_MIN_EXCESS_KWH = 20;
/** …and this share of the E-Redes kWh. */
export const EREDES_MIN_EXCESS_SHARE = 0.1;
/** With more of the period estimated by E-Redes itself, no verdict. */
export const EREDES_MAX_ESTIMATED_SHARE = 0.05;

export interface InvoiceCheck {
  invoiceId: string;
  issueDate: IsoDate;
  periodStart: IsoDate;
  periodEnd: IsoDate;
  billedKwh: number;
  eredesKwh: number;
  /** Billed − E-Redes. */
  differenceKwh: number;
  /** Some kWh reading of the invoice is estimated. */
  estimated: boolean;
  /** Estimated and billed clearly more than recorded: worth a complaint. */
  overbilled: boolean;
  /** Estimated and billed clearly less: a catch-up is coming. */
  underbilled: boolean;
}

function nextDay(date: IsoDate): IsoDate {
  const day = new Date(`${date}T00:00:00Z`);
  day.setUTCDate(day.getUTCDate() + 1);
  return day.toISOString().slice(0, 10);
}

/** kWh and estimated kWh of the profile from `start` to `end` (both included); null if a day is missing. */
function periodKwh(
  byDate: Map<string, ConsumptionProfile['days'][number]>,
  start: IsoDate,
  end: IsoDate,
): { kwh: number; estimatedKwh: number } | null {
  if (end < start) return null;
  let wh = 0;
  let estimated = 0;
  for (let date = start; date <= end; date = nextDay(date)) {
    const day = byDate.get(date);
    if (!day) return null;
    wh += day.wh;
    estimated += day.estimatedWh ?? 0;
  }
  return { kwh: wh / 1000, estimatedKwh: estimated / 1000 };
}

/**
 * Invoices whose whole period is in the profile, newest first. Billed kWh
 * come from the invoice's kWh readings, or its energy lines without readings.
 */
export function checkInvoices(
  invoices: readonly Invoice[],
  readings: readonly Reading[],
  lines: readonly InvoiceLine[],
  profile: ConsumptionProfile,
): InvoiceCheck[] {
  const byDate = new Map(profile.days.map((day) => [day.date, day]));
  const rows: InvoiceCheck[] = [];
  for (const invoice of invoices) {
    const { periodStart, periodEnd } = invoice;
    if (!periodStart || !periodEnd) continue;
    const eredes = periodKwh(byDate, periodStart, periodEnd);
    if (!eredes) continue;

    const kwhReadings = readings.filter(
      (reading) => reading.invoiceId === invoice.id && reading.unit === 'kWh',
    );
    const billedKwh =
      kwhReadings.length > 0
        ? kwhReadings.reduce((sum, reading) => sum + reading.quantity, 0)
        : lines
            .filter(
              (line) =>
                line.invoiceId === invoice.id && line.kind === 'energy' && line.unit === 'kWh',
            )
            .reduce((sum, line) => sum + (line.quantity ?? 0), 0);
    if (billedKwh <= 0) continue;

    const estimated = kwhReadings.some((reading) => reading.readingType === 'estimated');
    const differenceKwh = billedKwh - eredes.kwh;
    const trusted =
      estimated && eredes.kwh > 0 && eredes.estimatedKwh <= eredes.kwh * EREDES_MAX_ESTIMATED_SHARE;
    const clear = (gap: number) =>
      gap >= EREDES_MIN_EXCESS_KWH && gap >= eredes.kwh * EREDES_MIN_EXCESS_SHARE;
    rows.push({
      invoiceId: invoice.id,
      issueDate: invoice.issueDate,
      periodStart,
      periodEnd,
      billedKwh,
      eredesKwh: eredes.kwh,
      differenceKwh,
      estimated,
      overbilled: trusted && clear(differenceKwh),
      underbilled: trusted && clear(-differenceKwh),
    });
  }
  return rows.sort(
    (a, b) => b.periodEnd.localeCompare(a.periodEnd) || b.issueDate.localeCompare(a.issueDate),
  );
}

/** The 2027 alert shows on Início from the month before the meters start being reprogrammed… */
export const PERIODS_2027_ALERT_FROM = '2027-06-01';
/** …until the reprogramming ends (Diretiva ERSE 3/2026, art. 3.º; docs/time-cycles.md). */
export const PERIODS_2027_ALERT_TO = '2027-12-31';

export interface Periods2027Notice {
  cycleType: 'daily' | 'weekly';
  tri: boolean;
  /** kWh a year that move out of the empty hours, from the E-Redes profile. */
  kwhLeavingEmpty?: number;
}

/** Bi and tri-horária electricity contracts: their empty (and peak) hours move in 2027. */
export function periods2027Notice(
  contract: Contract,
  profile: ConsumptionProfile | undefined,
  today: IsoDate,
): Periods2027Notice | null {
  const electricity = contract.sector === 'electricity' ? contract.electricity : undefined;
  if (!electricity || electricity.cycle === 'simple') return null;
  const cycleType = electricity.cycleType ?? 'daily';
  const notice: Periods2027Notice = { cycleType, tri: electricity.cycle === 'tri' };
  if (!profile) return notice;
  const now = profileUsage(profile, 'pre-2027', today);
  const next = profileUsage(profile, '2027', today);
  if (!now?.byCycle || !next?.byCycle) return notice;
  const leaving = Math.round(now.byCycle[cycleType].empty - next.byCycle[cycleType].empty);
  return leaving > 0 ? { ...notice, kwhLeavingEmpty: leaving } : notice;
}
