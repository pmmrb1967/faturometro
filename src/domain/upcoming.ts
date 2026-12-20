import type { MonthItem, MonthSummary } from './month';

/** What is still to pay this month from today on, soonest (then largest) first: the Início card. */
export function upcomingPayments(
  summary: Pick<MonthSummary, 'items'>,
  today: string,
  limit = 6,
): MonthItem[] {
  return summary.items
    .filter((item) => !item.paidOn && item.date >= today)
    .sort((a, b) => a.date.localeCompare(b.date) || b.amountCents - a.amountCents)
    .slice(0, limit);
}

/** "2026-12-27" from "2026-12-20" and 7. */
function addDays(date: string, days: number): string {
  const day = new Date(`${date}T00:00:00Z`);
  day.setUTCDate(day.getUTCDate() + days);
  return day.toISOString().slice(0, 10);
}

/**
 * What to pay in the next `days` days, and what is overdue: the lines of the
 * month still to pay up to `today + days`, soonest first. Overdue lines are
 * the ones whose due (or debit) date has passed; an invoice without a due date,
 * or a forecast still to arrive, is never overdue.
 */
export function dueSoon<
  T extends Pick<MonthItem, 'paidOn' | 'date' | 'amountCents' | 'kind' | 'hasDueDate'>,
>(items: readonly T[], today: string, days = 7, limit = 3): { item: T; overdue: boolean }[] {
  const until = addDays(today, days);
  return items
    .filter((item) => !item.paidOn && item.date <= until)
    .filter((item) => item.date >= today || (item.hasDueDate && item.kind !== 'forecast'))
    .sort((a, b) => a.date.localeCompare(b.date) || b.amountCents - a.amountCents)
    .slice(0, limit)
    .map((item) => ({ item, overdue: item.date < today }));
}
