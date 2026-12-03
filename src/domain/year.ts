/**
 * The totals of a year, as "Este mês" shows them for a month: what it costs,
 * what came in and the balance. The current year runs up to this month, which
 * counts whole (forecasts and what is still due included), the same numbers
 * as the month's own totals. Pure: no React, no database.
 */
import { sumCents, type Cents } from '../lib/money';
import type { IncomeMonth } from './income';
import { monthOf, type MonthSummary } from './month';

export interface YearTotals {
  year: string;
  /** Months counted, January first: up to this month in the current year. */
  months: number;
  totalCents: Cents;
  /** Part of the total that is forecast. */
  forecastCents: Cents;
  /** Income of all the months counted; zero when none was entered. */
  incomeCents: Cents;
  /** Only the months with income, so a month without it does not look like a loss. */
  balance: { months: number; incomeCents: Cents; balanceCents: Cents } | null;
  /** Due before today and not marked as paid: forecasts are left out (still to arrive). */
  unpaid: { count: number; totalCents: Cents };
}

/** Null for a year still to come. */
export function yearTotals(
  year: string,
  summaryOf: (month: string) => MonthSummary,
  incomeOf: (month: string) => IncomeMonth,
  today: string,
): YearTotals | null {
  const current = monthOf(today);
  const months = Array.from(
    { length: 12 },
    (_, index) => `${year}-${String(index + 1).padStart(2, '0')}`,
  ).filter((month) => month <= current);
  if (months.length === 0) return null;

  const summaries = months.map(summaryOf);
  const incomes = months.map(incomeOf);
  const withIncome = months.flatMap((_, index) => {
    const income = incomes[index];
    const summary = summaries[index];
    return income && summary && income.items.length > 0 ? [{ income, summary }] : [];
  });
  const unpaid = summaries.flatMap((summary) =>
    summary.items.filter((item) => !item.paidOn && item.kind !== 'forecast' && item.date < today),
  );

  return {
    year,
    months: months.length,
    totalCents: sumCents(summaries.map((summary) => summary.totalCents)),
    forecastCents: sumCents(summaries.map((summary) => summary.forecastCents)),
    incomeCents: sumCents(incomes.map((income) => income.totalCents)),
    balance:
      withIncome.length > 0
        ? {
            months: withIncome.length,
            incomeCents: sumCents(withIncome.map(({ income }) => income.totalCents)),
            balanceCents: sumCents(
              withIncome.map(({ income, summary }) => income.totalCents - summary.totalCents),
            ),
          }
        : null,
    unpaid: {
      count: unpaid.length,
      totalCents: sumCents(unpaid.map((item) => item.amountCents)),
    },
  };
}

/** Share of the income left over, whole percent; null without income. */
export function savedShare(balance: NonNullable<YearTotals['balance']>): number | null {
  if (balance.incomeCents <= 0) return null;
  return Math.round((balance.balanceCents * 100) / balance.incomeCents);
}
