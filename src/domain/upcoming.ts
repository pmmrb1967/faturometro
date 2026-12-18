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
