import { describe, expect, it } from 'vitest';
import type { IncomeMonth } from './income';
import type { MonthItem, MonthSummary } from './month';
import { savedShare, yearTotals } from './year';

function item(date: string, amountCents: number, extra: Partial<MonthItem> = {}): MonthItem {
  return { paymentId: `p-${date}`, kind: 'invoice', date, hasDueDate: true, amountCents, ...extra };
}

function summary(month: string, items: MonthItem[]): MonthSummary {
  const totalCents = items.reduce((sum, entry) => sum + entry.amountCents, 0);
  const paidCents = items
    .filter((entry) => entry.paidOn)
    .reduce((sum, entry) => sum + entry.amountCents, 0);
  const forecastCents = items
    .filter((entry) => entry.kind === 'forecast')
    .reduce((sum, entry) => sum + entry.amountCents, 0);
  return { month, items, totalCents, paidCents, toPayCents: totalCents - paidCents, forecastCents };
}

function income(month: string, totalCents: number): IncomeMonth {
  return totalCents === 0
    ? { month, items: [], totalCents: 0 }
    : {
        month,
        items: [
          { id: `i-${month}`, incomeId: 'salary', date: `${month}-25`, amountCents: totalCents },
        ],
        totalCents,
      };
}

describe('yearTotals', () => {
  const months: Record<string, MonthItem[]> = {
    '2026-01': [item('2026-01-10', 10000, { paidOn: '2026-01-10' })],
    '2026-02': [item('2026-02-10', 20000)],
    '2026-03': [
      item('2026-03-02', 5000, { paidOn: '2026-03-02' }),
      item('2026-03-20', 3000, { kind: 'forecast' }),
      item('2026-03-25', 4000),
    ],
  };
  const summaryOf = (month: string) => summary(month, months[month] ?? []);
  const salaries: Record<string, number> = { '2026-01': 50000, '2026-03': 50000 };
  const incomeOf = (month: string) => income(month, salaries[month] ?? 0);

  it('counts the current year up to this month, the month whole', () => {
    const totals = yearTotals('2026', summaryOf, incomeOf, '2026-03-15');
    expect(totals?.months).toBe(3);
    expect(totals?.totalCents).toBe(42000);
    expect(totals?.forecastCents).toBe(3000);
    expect(totals?.incomeCents).toBe(100000);
  });

  it('takes the balance only over the months with income', () => {
    const totals = yearTotals('2026', summaryOf, incomeOf, '2026-03-15');
    // January 50000 − 10000; March 50000 − 12000. February has no income.
    expect(totals?.balance).toEqual({ months: 2, incomeCents: 100000, balanceCents: 78000 });
  });

  it('lists as unpaid what was due before today, not forecasts nor what is still to come', () => {
    const totals = yearTotals('2026', summaryOf, incomeOf, '2026-03-15');
    expect(totals?.unpaid).toEqual({ count: 1, totalCents: 20000 });
  });

  it('counts a past year whole', () => {
    const totals = yearTotals('2025', summaryOf, incomeOf, '2026-03-15');
    expect(totals?.months).toBe(12);
    expect(totals?.totalCents).toBe(0);
    expect(totals?.balance).toBeNull();
  });

  it('has nothing for a year still to come', () => {
    expect(yearTotals('2027', summaryOf, incomeOf, '2026-03-15')).toBeNull();
  });
});

describe('savedShare', () => {
  it('is the share of the income left over', () => {
    expect(savedShare({ months: 2, incomeCents: 100000, balanceCents: 78000 })).toBe(78);
    expect(savedShare({ months: 1, incomeCents: 100000, balanceCents: -5000 })).toBe(-5);
    expect(savedShare({ months: 1, incomeCents: 0, balanceCents: -5000 })).toBeNull();
  });
});
