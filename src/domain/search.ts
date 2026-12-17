/**
 * Search of "Este mês" across the whole history: every invoice, purchase and
 * one-off expense, and each month of the recurring expenses and incomes up to
 * the current month, found by text (names, categories, amount) and filtered by
 * category, type and period. Dates and amounts as on the month page. Pure.
 */
import { contractCategory, knownCategory } from './categories';
import { addMonthsTo, debitDateOf, expenseAmount, expenseDueDate, monthOf } from './month';
import { parsePtAmount, sumCents, type Cents } from '../lib/money';
import type {
  CategoryId,
  Contract,
  CustomCategory,
  Income,
  IncomeKind,
  Invoice,
  Provider,
  RecurringExpense,
  SpendingTransaction,
} from './types';

export interface SearchData {
  invoices: readonly Invoice[];
  contracts: readonly Contract[];
  providers: readonly Pick<Provider, 'id' | 'name'>[];
  /** Recurring expenses (the old one-off ones are left out). */
  expenses: readonly RecurringExpense[];
  /** Already without those that are also invoices (`countedTransactions`). */
  transactions: readonly SpendingTransaction[];
  incomes: readonly Income[];
  categories: readonly CustomCategory[];
  categoryName: (id: CategoryId) => string;
  incomeKindName: (kind: IncomeKind) => string;
}

export interface SearchEntry {
  key: string;
  kind: 'invoice' | 'expense' | 'transaction' | 'income';
  /** YYYY-MM it counts in, and its day (as on the month page). */
  month: string;
  date: string;
  name: string;
  /** Category name, or the income's kind. */
  detail: string;
  /** Expenses only. */
  category?: CategoryId;
  amountCents: Cents;
  /** What the text is searched in. */
  text: string;
}

export type SearchType = 'all' | 'expense' | 'income';
/** 'all', 'last12' or a year (YYYY). */
export type SearchPeriod = string;

export interface SearchFilters {
  text: string;
  category: CategoryId | 'all';
  type: SearchType;
  period: SearchPeriod;
}

export const NO_SEARCH: SearchFilters = { text: '', category: 'all', type: 'all', period: 'all' };

export interface SearchResult {
  /** Newest month first. */
  groups: { month: string; entries: SearchEntry[] }[];
  count: number;
  /** How many of them are expenses and incomes, and their totals. */
  expenses: number;
  incomes: number;
  expenseCents: Cents;
  incomeCents: Cents;
}

const fold = (text: string) =>
  text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase();

/** Every word of the query is in the text, case and accents ignored. */
export function matchesText(text: string, query: string): boolean {
  const haystack = fold(text);
  return fold(query)
    .split(/\s+/)
    .filter(Boolean)
    .every((word) => haystack.includes(word));
}

const isExpense = (entry: SearchEntry) => entry.kind !== 'income';

export function searchEntries(data: SearchData, today: string): SearchEntry[] {
  const current = monthOf(today);
  const contracts = new Map(data.contracts.map((contract) => [contract.id, contract]));
  const providers = new Map(data.providers.map((provider) => [provider.id, provider.name]));
  const known = (id: CategoryId | undefined) => knownCategory(id, data.categories);
  const entries: SearchEntry[] = [];
  const expenseEntry = (entry: Omit<SearchEntry, 'detail' | 'text'>, category: CategoryId) => {
    const detail = data.categoryName(category);
    entries.push({ ...entry, category, detail, text: `${entry.name} ${detail}` });
  };

  for (const invoice of data.invoices) {
    const contract = contracts.get(invoice.contractId);
    const date = debitDateOf(invoice, contract) ?? invoice.dueDate ?? invoice.issueDate;
    const provider = providers.get(invoice.providerId ?? contract?.providerId ?? '');
    expenseEntry(
      {
        key: `invoice-${invoice.id}`,
        kind: 'invoice',
        month: monthOf(date),
        date,
        name: [provider, contract?.label].filter(Boolean).join(' — '),
        amountCents: invoice.totalCents,
      },
      contract ? known(contractCategory(contract)) : 'other',
    );
  }
  for (const transaction of data.transactions) {
    const category = known(transaction.category);
    expenseEntry(
      {
        key: `transaction-${transaction.id}`,
        kind: 'transaction',
        month: monthOf(transaction.date),
        date: transaction.date,
        name: transaction.description || data.categoryName(category),
        amountCents: transaction.amountCents,
      },
      category,
    );
  }

  // Recurring expenses and incomes: each month they are due, up to the current one.
  const starts = [...data.expenses, ...data.incomes].map((item) => item.startMonth);
  const first = starts.reduce((min, month) => (month < min ? month : min), current);
  for (let month = first; month <= current; month = addMonthsTo(month, 1)) {
    for (const expense of data.expenses) {
      if (expense.oneOff) continue;
      const date = expenseDueDate(expense, month);
      if (!date) continue;
      expenseEntry(
        {
          key: `expense-${expense.id}-${month}`,
          kind: 'expense',
          month,
          date,
          name: expense.name,
          amountCents: expenseAmount(expense, month),
        },
        known(expense.category),
      );
    }
    for (const income of data.incomes) {
      const date = expenseDueDate(income, month);
      if (!date) continue;
      const kind = data.incomeKindName(income.kind);
      const name = income.name || kind;
      entries.push({
        key: `income-${income.id}-${month}`,
        kind: 'income',
        month,
        date,
        name,
        detail: kind,
        amountCents: expenseAmount(income, month),
        text: `${name} ${kind}`,
      });
    }
  }
  return entries.sort((a, b) => b.date.localeCompare(a.date) || a.key.localeCompare(b.key));
}

/** Years with data, newest first, for the period filter. */
export function searchYears(entries: readonly SearchEntry[]): string[] {
  return [...new Set(entries.map((entry) => entry.month.slice(0, 4)))].sort().reverse();
}

/** The filters are all at their default and there is no text: nothing is searched. */
export function searchIdle(filters: SearchFilters): boolean {
  return (
    filters.text.trim() === '' &&
    filters.category === 'all' &&
    filters.type === 'all' &&
    filters.period === 'all'
  );
}

export function filterEntries(
  entries: readonly SearchEntry[],
  filters: SearchFilters,
  today: string,
): SearchResult {
  const empty: SearchResult = {
    groups: [],
    count: 0,
    expenses: 0,
    incomes: 0,
    expenseCents: 0,
    incomeCents: 0,
  };
  if (searchIdle(filters)) return empty;
  const query = filters.text.trim();
  // An amount ("24,50") also finds the lines of that value.
  const cents = /\d/.test(query) ? parsePtAmount(query) : null;
  const current = monthOf(today);
  const since = addMonthsTo(current, -11);
  const found = entries.filter((entry) => {
    if (filters.type === 'expense' && !isExpense(entry)) return false;
    if (filters.type === 'income' && isExpense(entry)) return false;
    if (filters.category !== 'all' && entry.category !== filters.category) return false;
    if (filters.period === 'last12' && (entry.month < since || entry.month > current)) return false;
    if (/^\d{4}$/.test(filters.period) && !entry.month.startsWith(filters.period)) return false;
    if (!query) return true;
    return (
      matchesText(entry.text, query) || (cents !== null && Math.abs(entry.amountCents) === cents)
    );
  });
  const groups: SearchResult['groups'] = [];
  for (const entry of found) {
    const last = groups.at(-1);
    if (last?.month === entry.month) last.entries.push(entry);
    else groups.push({ month: entry.month, entries: [entry] });
  }
  const expenses = found.filter(isExpense);
  const incomes = found.filter((entry) => !isExpense(entry));
  return {
    groups,
    count: found.length,
    expenses: expenses.length,
    incomes: incomes.length,
    expenseCents: sumCents(expenses.map((entry) => entry.amountCents)),
    incomeCents: sumCents(incomes.map((entry) => entry.amountCents)),
  };
}
