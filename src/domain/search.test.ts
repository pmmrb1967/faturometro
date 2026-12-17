import { describe, expect, it } from 'vitest';
import {
  filterEntries,
  matchesText,
  searchEntries,
  searchYears,
  type SearchData,
  type SearchFilters,
} from './search';
import type {
  Contract,
  Income,
  Invoice,
  Provider,
  RecurringExpense,
  SpendingTransaction,
} from './types';

// Synthetic data only.
const META = { updatedAt: '2026-01-01T00:00:00.000Z', createdAt: '2026-01-01T00:00:00.000Z' };

const provider: Pick<Provider, 'id' | 'name'> = { id: 'p1', name: 'Águas do Douro' };
const contract = {
  ...META,
  id: 'c1',
  providerId: 'p1',
  sector: 'water',
  label: 'Água',
} as Contract;
const invoice = (id: string, dueDate: string, totalCents: number) =>
  ({
    ...META,
    id,
    contractId: 'c1',
    providerId: 'p1',
    issueDate: dueDate,
    dueDate,
    totalCents,
  }) as Invoice;
const expense = {
  ...META,
  id: 'e1',
  name: 'Ginásio',
  amountCents: 3000,
  everyMonths: 1,
  dueDay: 5,
  startMonth: '2026-10',
  category: 'leisure',
} as RecurringExpense;
const transaction = (id: string, date: string, description: string, amountCents: number) =>
  ({
    ...META,
    id,
    date,
    description,
    amountCents,
    category: 'food',
    source: 'manual',
  }) as SpendingTransaction;
const income = {
  ...META,
  id: 'i1',
  kind: 'salary',
  name: '',
  amountCents: 150000,
  everyMonths: 1,
  dueDay: 25,
  startMonth: '2026-11',
} as Income;

const NAMES: Record<string, string> = { food: 'Supermercado', leisure: 'Lazer', bills: 'Contas' };
const DATA: SearchData = {
  invoices: [invoice('inv1', '2025-03-10', 2450), invoice('inv2', '2026-11-10', 2610)],
  contracts: [contract],
  providers: [provider],
  expenses: [expense],
  transactions: [
    transaction('t1', '2026-11-02', 'Continente', 4580),
    transaction('t2', '2024-07-15', 'Continente Bom Dia', 1250),
    transaction('t3', '2026-12-01', '', 990),
  ],
  incomes: [income],
  categories: [],
  categoryName: (id) => NAMES[id] ?? id,
  incomeKindName: (kind) => (kind === 'salary' ? 'Salário' : kind),
};
const TODAY = '2026-12-17';
const ENTRIES = searchEntries(DATA, TODAY);
const ALL: SearchFilters = { text: '', category: 'all', type: 'all', period: 'all' };

describe('matchesText', () => {
  it('ignores case and accents, and needs every word', () => {
    expect(matchesText('Águas do Douro — Água', 'agua douro')).toBe(true);
    expect(matchesText('Águas do Douro — Água', 'agua porto')).toBe(false);
  });
});

describe('searchEntries', () => {
  it('lists invoices, purchases, and each month of recurring expenses and incomes', () => {
    const keys = ENTRIES.map((entry) => entry.key);
    expect(keys).toContain('invoice-inv1');
    expect(keys).toContain('transaction-t2');
    // The gym from October to the current month, never after it.
    expect(ENTRIES.filter((entry) => entry.kind === 'expense').map((entry) => entry.month)).toEqual(
      ['2026-12', '2026-11', '2026-10'],
    );
    expect(ENTRIES.filter((entry) => entry.kind === 'income')).toHaveLength(2);
  });

  it('names each line like the month page and sorts the newest first', () => {
    expect(ENTRIES.find((entry) => entry.key === 'invoice-inv1')?.name).toBe(
      'Águas do Douro — Água',
    );
    expect(ENTRIES.find((entry) => entry.key === 'transaction-t3')?.name).toBe('Supermercado');
    expect(ENTRIES.find((entry) => entry.kind === 'income')?.name).toBe('Salário');
    const dates = ENTRIES.map((entry) => entry.date);
    expect(dates).toEqual([...dates].sort().reverse());
  });
});

describe('filterEntries', () => {
  it('finds by text across the whole history, grouped by month, with the totals', () => {
    const result = filterEntries(ENTRIES, { ...ALL, text: 'continente' }, TODAY);
    expect(result.count).toBe(2);
    expect(result.groups.map((group) => group.month)).toEqual(['2026-11', '2024-07']);
    expect(result.expenseCents).toBe(4580 + 1250);
    expect(result.incomeCents).toBe(0);
    expect([result.expenses, result.incomes]).toEqual([2, 0]);
  });

  it('finds by category name and by amount', () => {
    expect(filterEntries(ENTRIES, { ...ALL, text: 'supermercado' }, TODAY).count).toBe(3);
    expect(
      filterEntries(ENTRIES, { ...ALL, text: '24,50' }, TODAY).groups[0]?.entries[0]?.key,
    ).toBe('invoice-inv1');
  });

  it('filters by category (leaving incomes out), type and period', () => {
    const food = filterEntries(ENTRIES, { ...ALL, category: 'food' }, TODAY);
    expect(food.count).toBe(3);
    expect(food.incomeCents).toBe(0);
    const incomes = filterEntries(ENTRIES, { ...ALL, type: 'income' }, TODAY);
    expect(incomes.incomeCents).toBe(300000);
    expect(incomes.expenseCents).toBe(0);
    expect(filterEntries(ENTRIES, { ...ALL, period: '2025' }, TODAY).count).toBe(1);
    // Last 12 months: January 2026 to December 2026.
    const last12 = filterEntries(ENTRIES, { ...ALL, period: 'last12' }, TODAY);
    expect(last12.groups.every((group) => group.month >= '2026-01')).toBe(true);
    expect(last12.count).toBe(ENTRIES.filter((entry) => entry.month >= '2026-01').length);
  });

  it('with neither text nor filter, finds nothing', () => {
    expect(filterEntries(ENTRIES, ALL, TODAY).count).toBe(0);
  });
});

describe('searchYears', () => {
  it('lists the years with data, newest first', () => {
    expect(searchYears(ENTRIES)).toEqual(['2026', '2025', '2024']);
  });
});
