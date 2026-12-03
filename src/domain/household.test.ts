import { describe, expect, it } from 'vitest';
import {
  addMonths,
  contractForecast,
  expensesYear,
  householdSummary,
  oneOffYear,
  periodWindow,
  type HouseholdInput,
} from './household';
import type { RecurringExpense } from './types';

type Inv = HouseholdInput['invoices'][number];
const inv = (
  contractId: string,
  issueDate: string,
  totalCents: number,
  period?: [string, string],
): Inv => ({
  contractId,
  issueDate,
  totalCents,
  ...(period ? { periodStart: period[0], periodEnd: period[1] } : {}),
});

describe('addMonths', () => {
  it('crosses year ends both ways', () => {
    expect(addMonths('2026-10', -11)).toBe('2025-11');
    expect(addMonths('2026-12', 1)).toBe('2027-01');
    expect(addMonths('2026-01', -1)).toBe('2025-12');
  });
});

describe('periodWindow', () => {
  it('gives the months of each period and those it is compared with', () => {
    expect(periodWindow('last12', '2026-03-14')).toEqual({
      months: expect.arrayContaining(['2025-04', '2026-03']) as unknown,
      previous: { first: '2024-04', last: '2025-03' },
    });
    expect(periodWindow('thisYear', '2026-03-14')).toEqual({
      months: ['2026-01', '2026-02', '2026-03'],
      previous: { first: '2025-01', last: '2025-03', until: '2025-03-14' },
    });
    expect(periodWindow('lastYear', '2026-03-14').previous).toEqual({
      first: '2024-01',
      last: '2024-12',
    });
  });
});

describe('householdSummary', () => {
  const contracts: HouseholdInput['contracts'] = [
    { id: 'net', sector: 'telecom', active: true },
    { id: 'luz', sector: 'electricity', active: true },
    { id: 'old', sector: 'telecom', active: false },
  ];

  it('adds the last 12 months by month and sector', () => {
    const summary = householdSummary({
      contracts,
      invoices: [
        inv('net', '2026-10-01', 4000),
        inv('net', '2026-09-01', 4000),
        inv('luz', '2026-09-20', 6000),
        inv('old', '2025-11-03', 3000),
        // Outside the window (12 months: 2025-11 to 2026-10).
        inv('net', '2025-10-31', 9999),
      ],
      today: '2026-10-14',
    });
    expect(summary.months).toHaveLength(12);
    expect(summary.months[0]).toEqual({
      month: '2025-11',
      totalCents: 3000,
      bySector: { telecom: 3000 },
    });
    expect(summary.months.at(-2)).toEqual({
      month: '2026-09',
      totalCents: 10000,
      bySector: { telecom: 4000, electricity: 6000 },
    });
    expect(summary.months.at(-1)).toMatchObject({ month: '2026-10', totalCents: 4000 });
    expect(summary.totalCents).toBe(17000);
    expect(summary.bySector).toEqual([
      { sector: 'telecom', totalCents: 11000 },
      { sector: 'electricity', totalCents: 6000 },
    ]);
    // History does not cover the 12 months before.
    expect(summary.previousTotalCents).toBeUndefined();
  });

  it('compares with the 12 months before when the history covers them', () => {
    const summary = householdSummary({
      contracts,
      invoices: [
        inv('net', '2024-11-05', 1000),
        inv('net', '2025-10-05', 2000),
        inv('net', '2026-10-05', 4000),
      ],
      today: '2026-10-14',
    });
    expect(summary.previousTotalCents).toBe(3000);
    expect(summary.totalCents).toBe(4000);
  });

  it('this year: January to today, against the year before up to the same day', () => {
    const summary = householdSummary({
      contracts,
      invoices: [
        inv('net', '2025-01-01', 500),
        inv('net', '2025-03-10', 1000),
        // After the same day of the year before: left out of the comparison.
        inv('net', '2025-03-20', 9000),
        inv('net', '2025-12-01', 7000),
        inv('net', '2026-01-05', 2000),
        inv('net', '2026-03-12', 3000),
      ],
      today: '2026-03-14',
      period: 'thisYear',
    });
    expect(summary.months.map(({ month }) => month)).toEqual(['2026-01', '2026-02', '2026-03']);
    expect(summary.totalCents).toBe(5000);
    expect(summary.previousTotalCents).toBe(1500);
  });

  it('last year: January to December, against the year before it', () => {
    const summary = householdSummary({
      contracts,
      invoices: [
        inv('net', '2024-01-05', 1000),
        inv('net', '2024-12-20', 1000),
        inv('net', '2025-01-05', 3000),
        inv('net', '2025-12-20', 3000),
        inv('net', '2026-01-05', 9999),
      ],
      today: '2026-03-14',
      period: 'lastYear',
    });
    expect(summary.months).toHaveLength(12);
    expect(summary.months[0]?.month).toBe('2025-01');
    expect(summary.totalCents).toBe(6000);
    expect(summary.previousTotalCents).toBe(2000);
  });

  it('forecasts only the active contracts, and nothing without invoices', () => {
    expect(
      householdSummary({ contracts, invoices: [], today: '2026-10-14' }).forecastCents,
    ).toBeNull();
    const summary = householdSummary({
      contracts,
      invoices: [inv('net', '2026-10-01', 3000), inv('old', '2026-10-01', 5000)],
      today: '2026-10-14',
    });
    // One monthly invoice without a period: 30 € × 12.
    expect(summary.forecastCents).toBe(36000);
  });
});

describe('contractForecast', () => {
  it('uses the cost per day of the latest invoices, from their billing periods', () => {
    const invoices = [
      inv('w', '2026-04-01', 9999, ['2026-01-01', '2026-02-28']),
      inv('w', '2026-06-01', 3000, ['2026-03-01', '2026-04-30']),
      inv('w', '2026-08-01', 3000, ['2026-05-01', '2026-06-30']),
      inv('w', '2026-10-01', 3000, ['2026-07-01', '2026-08-31']),
    ];
    // 90 € over 61 + 61 + 62 = 184 days → × 365.
    expect(contractForecast('telecom', invoices, '2025-11')).toBe(Math.round((9000 / 184) * 365));
  });

  it('repeats the last year for metered services with a whole year of history', () => {
    const invoices = [
      inv('l', '2025-10-20', 9000),
      inv('l', '2026-01-20', 12000),
      inv('l', '2026-07-20', 5000),
    ];
    expect(contractForecast('electricity', invoices, '2025-11')).toBe(17000);
    // Telecom keeps the recent average.
    expect(contractForecast('telecom', invoices, '2025-11')).toBe(
      Math.round((26000 / 3 / (365 / 12)) * 365),
    );
  });

  it('usage-based statements (tolls): the invoices of one day are one month', () => {
    const invoices = [
      inv('v', '2026-08-31', 2000),
      inv('v', '2026-08-31', 400),
      inv('v', '2026-09-30', 1500),
      inv('v', '2026-09-30', 300),
      inv('v', '2026-10-31', 2100),
      inv('v', '2026-10-31', 600),
    ];
    // Three statements (24 + 18 + 27 = 69 €) over three months → × 12.
    expect(contractForecast('other', invoices, '2025-11', true)).toBe(
      Math.round((6900 / 3 / (365 / 12)) * 365),
    );
  });

  it('returns null without invoices', () => {
    expect(contractForecast('gas', [], '2025-11')).toBeNull();
  });
});

describe('expensesYear', () => {
  const expense = (overrides: Partial<RecurringExpense>): RecurringExpense => ({
    id: 'e1',
    updatedAt: '2026-01-01T00:00:00.000Z',
    name: 'Renda',
    amountCents: 65000,
    everyMonths: 1,
    dueDay: 8,
    startMonth: '2026-03',
    createdAt: '2026-01-01T00:00:00.000Z',
    ...overrides,
  });

  it('the same 12 months, from the first month, and the next 12 with the planned changes', () => {
    const rent = expense({ amountChanges: [{ fromMonth: '2027-03', amountCents: 67000 }] });
    const condominium = expense({
      id: 'e2',
      amountCents: 4500,
      everyMonths: 3,
      startMonth: '2026-01',
      endMonth: '2026-12',
    });
    const year = expensesYear([rent, condominium], '2026-10-18');
    expect(year.months.map((entry) => entry.month)).toEqual(
      Array.from({ length: 12 }, (_, i) => addMonths('2025-11', i)),
    );
    expect(year.months.find((entry) => entry.month === '2026-02')?.totalCents).toBe(0);
    expect(year.months.find((entry) => entry.month === '2026-04')?.totalCents).toBe(69500);
    // Rent March–October 2026 (8 months) + condominium Jan, Apr, Jul, Oct.
    expect(year.totalCents).toBe(8 * 65000 + 4 * 4500);
    // November 2026 to October 2027: 4 × 650 + 8 × 670; the condominium ended.
    expect(year.forecastCents).toBe(4 * 65000 + 8 * 67000);
  });
});

describe('oneOffYear', () => {
  it('counts each one-off expense in the month of its day, and the next 12 months typed', () => {
    const year = oneOffYear(
      [
        { date: '2026-11-03', amountCents: 5000 },
        { date: '2026-11-20', amountCents: 2500 },
        { date: '2025-12-01', amountCents: 1000 },
        { date: '2025-11-30', amountCents: 9999 },
        { date: '2027-02-10', amountCents: 80000 },
      ],
      '2026-11-25',
    );
    expect(year.months[0]).toEqual({ month: '2025-12', totalCents: 1000 });
    expect(year.months[11]).toEqual({ month: '2026-11', totalCents: 7500 });
    expect(year.totalCents).toBe(8500);
    expect(year.forecastCents).toBe(80000);
  });
});
