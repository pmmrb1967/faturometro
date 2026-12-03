/**
 * The household's year (PLAN.md §13, next actions): what a period (the last
 * 12 months, this year up to today or the year before) cost, month by month and
 * by sector, against the same period a year before, and an estimate
 * of the next 12. Each invoice counts in the month it was issued (what was
 * paid that month). Pure, no React.
 */
import type { Cents } from '../lib/money';
import { expenseAmount, expenseDueDate } from './month';
import { statementBills } from './statements';
import type { Contract, Invoice, RecurringExpense, Sector, SpendingTransaction } from './types';

/** The months shown: the last 12, this year up to today, or the whole year before. */
export const HOUSEHOLD_PERIODS = ['last12', 'thisYear', 'lastYear'] as const;
export type HouseholdPeriod = (typeof HOUSEHOLD_PERIODS)[number];

export interface PeriodWindow {
  /** Oldest first ("YYYY-MM"). */
  months: string[];
  /** What it is compared with: the same number of months, a year (or 12 months) before. */
  previous: {
    first: string;
    last: string;
    /** This year up to today: the year before only up to the same day. */
    until?: string;
  };
}

/** The months of a period, and those it is compared with. */
export function periodWindow(period: HouseholdPeriod, today: string): PeriodWindow {
  const current = monthOf(today);
  const year = Number(today.slice(0, 4));
  const run = (first: string, count: number) =>
    Array.from({ length: count }, (_, i) => addMonths(first, i));
  if (period === 'thisYear') {
    const count = Number(today.slice(5, 7));
    return {
      months: run(`${year}-01`, count),
      previous: {
        first: `${year - 1}-01`,
        last: addMonths(current, -12),
        until: `${year - 1}${today.slice(4)}`,
      },
    };
  }
  if (period === 'lastYear') {
    return {
      months: run(`${year - 1}-01`, 12),
      previous: { first: `${year - 2}-01`, last: `${year - 2}-12` },
    };
  }
  return {
    months: run(addMonths(current, -11), 12),
    previous: { first: addMonths(current, -23), last: addMonths(current, -12) },
  };
}

export interface HouseholdInput {
  contracts: Pick<Contract, 'id' | 'sector' | 'active' | 'usageBased'>[];
  invoices: Pick<
    Invoice,
    'contractId' | 'issueDate' | 'periodStart' | 'periodEnd' | 'totalCents'
  >[];
  /** ISO date. */
  today: string;
  /** The last 12 months when left out. */
  period?: HouseholdPeriod;
}

export interface HouseholdSummary {
  /** The months of the period, oldest first ("YYYY-MM"), the current one included, by sector too. */
  months: { month: string; totalCents: Cents; bySector: Partial<Record<Sector, Cents>> }[];
  totalCents: Cents;
  /** The period it is compared with, only when the history covers all of it. */
  previousTotalCents?: Cents;
  /** Sectors with spending in the period, largest first. */
  bySector: { sector: Sector; totalCents: Cents }[];
  /** Next 12 months for the active contracts with invoices; null without any. */
  forecastCents: Cents | null;
}

const YEARLY_SECTORS: readonly Sector[] = ['electricity', 'gas', 'water'];
/** Invoices used for the daily average. */
const RECENT = 3;
const DAYS_IN_YEAR = 365;
const DAYS_IN_MONTH = DAYS_IN_YEAR / 12;

/** "2026-10" plus `delta` months. */
export function addMonths(month: string, delta: number): string {
  const [year = 0, mon = 1] = month.split('-').map(Number);
  const index = year * 12 + (mon - 1) + delta;
  return `${Math.floor(index / 12)}-${String((index % 12) + 1).padStart(2, '0')}`;
}

const monthOf = (iso: string) => iso.slice(0, 7);

function days(from: string, to: string): number {
  return (
    Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000) + 1
  );
}

type ForecastInvoice = HouseholdInput['invoices'][number];

/**
 * A contract's next 12 months. Metered services with a whole year of history
 * repeat that year (winter and summer included); otherwise the cost per day of
 * the latest invoices (monthly when an invoice has no billing period) × 365.
 * Usage-based statements (tolls) count the invoices of one day as one bill.
 */
export function contractForecast(
  sector: Sector,
  invoices: readonly ForecastInvoice[],
  firstMonth: string,
  usageBased = false,
): Cents | null {
  const sorted = usageBased
    ? statementBills(invoices)
    : [...invoices].sort((a, b) => a.issueDate.localeCompare(b.issueDate));
  if (sorted.length === 0) return null;
  const first = sorted[0]!;
  if (YEARLY_SECTORS.includes(sector) && monthOf(first.issueDate) < firstMonth) {
    return sorted
      .filter((invoice) => monthOf(invoice.issueDate) >= firstMonth)
      .reduce((sum, invoice) => sum + invoice.totalCents, 0);
  }
  const recent = sorted.slice(-RECENT);
  const covered = recent.reduce(
    (sum, invoice) =>
      sum +
      (invoice.periodStart && invoice.periodEnd && invoice.periodEnd >= invoice.periodStart
        ? days(invoice.periodStart, invoice.periodEnd)
        : DAYS_IN_MONTH),
    0,
  );
  const paid = recent.reduce((sum, invoice) => sum + invoice.totalCents, 0);
  return Math.round((paid / covered) * DAYS_IN_YEAR);
}

export interface ExpensesYear {
  /** The same 12 months as {@link HouseholdSummary.months}, oldest first. */
  months: { month: string; totalCents: Cents }[];
  totalCents: Cents;
  /** The next 12 months, with the amounts and last months the user typed. */
  forecastCents: Cents;
}

/**
 * Recurring expenses without an invoice over the same 12 months, and the next
 * 12. Kept apart from the invoices: they are optional on the chart and left
 * out of the comparison with the year before (typed later, they would look
 * like an increase).
 */
export function expensesYear(
  expenses: readonly RecurringExpense[],
  today: string,
  period: HouseholdPeriod = 'last12',
): ExpensesYear {
  const current = monthOf(today);
  const inMonth = (month: string) =>
    expenses.reduce(
      (sum, expense) => sum + (expenseDueDate(expense, month) ? expenseAmount(expense, month) : 0),
      0,
    );
  const months = periodWindow(period, today).months.map((month) => ({
    month,
    totalCents: inMonth(month),
  }));
  const forecastCents = Array.from({ length: 12 }, (_, i) =>
    inMonth(addMonths(current, i + 1)),
  ).reduce((sum, value) => sum + value, 0);
  return {
    months,
    totalCents: months.reduce((sum, entry) => sum + entry.totalCents, 0),
    forecastCents,
  };
}

/**
 * One-off expenses and purchases over the same 12 months, each in the month
 * of its day; the next 12 are only those already typed (works still to pay).
 * Pass them without those that are also invoices (`countedTransactions`).
 */
export function oneOffYear(
  transactions: readonly Pick<SpendingTransaction, 'date' | 'amountCents'>[],
  today: string,
  period: HouseholdPeriod = 'last12',
): ExpensesYear {
  const current = monthOf(today);
  const inMonth = (month: string) =>
    transactions.reduce(
      (sum, transaction) =>
        sum + (monthOf(transaction.date) === month ? transaction.amountCents : 0),
      0,
    );
  const months = periodWindow(period, today).months.map((month) => ({
    month,
    totalCents: inMonth(month),
  }));
  const forecastCents = Array.from({ length: 12 }, (_, i) =>
    inMonth(addMonths(current, i + 1)),
  ).reduce((sum, value) => sum + value, 0);
  return {
    months,
    totalCents: months.reduce((sum, entry) => sum + entry.totalCents, 0),
    forecastCents,
  };
}

export function householdSummary(input: HouseholdInput): HouseholdSummary {
  const current = monthOf(input.today);
  // The forecast always looks at the last 12 months, whatever the period shown.
  const firstMonth = addMonths(current, -11);
  const window = periodWindow(input.period ?? 'last12', input.today);
  const { previous } = window;
  const sectorOf = new Map(input.contracts.map((contract) => [contract.id, contract.sector]));

  const months = window.months.map((month) => ({
    month,
    totalCents: 0,
    bySector: {} as Partial<Record<Sector, Cents>>,
  }));
  const monthIndex = new Map(months.map((entry, i) => [entry.month, i]));
  const sectors = new Map<Sector, Cents>();
  let previousTotal = 0;
  let earliest: string | undefined;

  for (const invoice of input.invoices) {
    const month = monthOf(invoice.issueDate);
    if (!earliest || month < earliest) earliest = month;
    const index = monthIndex.get(month);
    if (index !== undefined) {
      const entry = months[index]!;
      entry.totalCents += invoice.totalCents;
      const sector = sectorOf.get(invoice.contractId) ?? 'other';
      entry.bySector[sector] = (entry.bySector[sector] ?? 0) + invoice.totalCents;
      sectors.set(sector, (sectors.get(sector) ?? 0) + invoice.totalCents);
    } else if (
      month >= previous.first &&
      month <= previous.last &&
      (!previous.until || invoice.issueDate <= previous.until)
    ) {
      previousTotal += invoice.totalCents;
    }
  }

  const byContract = new Map<string, ForecastInvoice[]>();
  for (const invoice of input.invoices) {
    const list = byContract.get(invoice.contractId);
    if (list) list.push(invoice);
    else byContract.set(invoice.contractId, [invoice]);
  }
  const forecasts = input.contracts
    .filter((contract) => contract.active)
    .map((contract) =>
      contractForecast(
        contract.sector,
        byContract.get(contract.id) ?? [],
        firstMonth,
        contract.usageBased,
      ),
    )
    .filter((value): value is Cents => value !== null);

  return {
    months,
    totalCents: months.reduce((sum, entry) => sum + entry.totalCents, 0),
    ...(earliest !== undefined && earliest <= previous.first
      ? { previousTotalCents: previousTotal }
      : {}),
    bySector: [...sectors]
      .filter(([, total]) => total !== 0)
      .map(([sector, totalCents]) => ({ sector, totalCents }))
      .sort((a, b) => b.totalCents - a.totalCents),
    forecastCents: forecasts.length > 0 ? forecasts.reduce((sum, value) => sum + value, 0) : null,
  };
}
