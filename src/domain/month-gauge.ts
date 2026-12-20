import type { Cents } from '../lib/money';
import { lastDay, monthOf, type MonthItem } from './month';

/**
 * The "termómetro" of a month: what is paid, still to pay and only forecast,
 * against the month's income. The bar's scale is the larger of the two, so
 * spending above the income shows as such.
 */
export interface MonthGauge {
  paidCents: Cents;
  /** Still to pay, invoices and expenses already known. */
  dueCents: Cents;
  /** Still to pay, invoices only forecast. */
  forecastCents: Cents;
  totalCents: Cents;
  incomeCents: Cents;
  /** Full width of the bar: the income, or the expenses when they are more. */
  scaleCents: Cents;
  /** Income minus expenses (negative when the expenses are more). */
  balanceCents: Cents;
  /**
   * Where the income would be by today if it were spent evenly along the month
   * (current month with income only): the pace marker.
   */
  paceCents: Cents | null;
  /** Day of the month today (current month only). */
  day: number | null;
}

export function monthGauge(
  month: string,
  items: readonly Pick<MonthItem, 'kind' | 'amountCents' | 'paidOn'>[],
  incomeCents: Cents,
  today: string,
): MonthGauge {
  let paidCents = 0;
  let dueCents = 0;
  let forecastCents = 0;
  for (const item of items) {
    if (item.paidOn) paidCents += item.amountCents;
    else if (item.kind === 'forecast') forecastCents += item.amountCents;
    else dueCents += item.amountCents;
  }
  const totalCents = paidCents + dueCents + forecastCents;
  const current = monthOf(today) === month;
  const day = current ? Number(today.slice(8, 10)) : null;
  const paceCents =
    day !== null && incomeCents > 0 ? Math.round((incomeCents * day) / lastDay(month)) : null;
  return {
    paidCents,
    dueCents,
    forecastCents,
    totalCents,
    incomeCents,
    scaleCents: Math.max(incomeCents, totalCents),
    balanceCents: incomeCents - totalCents,
    paceCents,
    day,
  };
}

/** Share of the bar, 0–100, for a value of the gauge. */
export function gaugeShare(cents: Cents, scaleCents: Cents): number {
  if (scaleCents <= 0) return 0;
  return Math.min(100, Math.max(0, (cents / scaleCents) * 100));
}
