import { useLiveQuery } from 'dexie-react-hooks';
import {
  expensesYear,
  householdSummary,
  oneOffYear,
  type ExpensesYear,
  type HouseholdPeriod,
  type HouseholdSummary,
} from '../../domain/household';
import { countedTransactions } from '../../domain/month';
import type { Sector } from '../../domain/types';
import { today } from '../alerts/refresh';
import { useSession } from '../auth/session-context';
import { totalSwitchSavings } from '../contracts/switch-view';
import { useHouseholdIncludes, type Includes } from './includes-store';

/** A sector, or the expenses without an invoice, or the one-off expenses. */
export type HouseholdType = Sector | 'expenses' | 'oneOff';

const hasAny = (year: ExpensesYear | null): year is ExpensesYear =>
  year !== null && (year.totalCents !== 0 || year.forecastCents !== 0);

/**
 * The household over a period: the invoices, and the expenses without an
 * invoice and one-off expenses the include choices let in. `null` without
 * invoices, `undefined` while loading. Shared by Início's cards and the detail.
 */
export function useHouseholdData(period: HouseholdPeriod) {
  const { session } = useSession();
  const [includes] = useHouseholdIncludes();
  const raw = useLiveQuery(async () => {
    if (!session) return null;
    const [contracts, invoices, expenses, transactions] = await Promise.all([
      session.repos.contracts.list(),
      session.repos.invoices.list(),
      session.repos.expenses.list(),
      session.repos.transactions.list(),
    ]);
    if (invoices.length === 0) return null;
    const date = today();
    // One-off expenses typed before they were moved to the purchases are moved at sign-in.
    const recurring = expenses.filter((expense) => !expense.oneOff);
    const oneOff = countedTransactions(transactions, invoices);
    return {
      ...householdSummary({ contracts, invoices, today: date, period }),
      allExpenses: recurring.length > 0 ? expensesYear(recurring, date, period) : null,
      allOneOff: oneOff.length > 0 ? oneOffYear(oneOff, date, period) : null,
      switchSavingCents: await totalSwitchSavings(session.repos),
    };
  }, [session, period]);
  if (!raw) return raw;
  return withIncludes(raw, includes);
}

type RawHousehold = HouseholdSummary & {
  allExpenses: ExpensesYear | null;
  allOneOff: ExpensesYear | null;
  switchSavingCents: number | null;
};

function withIncludes(raw: RawHousehold, includes: Includes) {
  const hasExpenses = hasAny(raw.allExpenses);
  const hasOneOff = hasAny(raw.allOneOff);
  const expenses = hasExpenses && includes.withExpenses ? raw.allExpenses : null;
  const oneOff = hasOneOff && includes.withOneOff ? raw.allOneOff : null;
  const byType: { key: HouseholdType; totalCents: number }[] = [
    ...raw.bySector.map(({ sector, totalCents }) => ({ key: sector, totalCents })),
    ...(expenses && expenses.totalCents !== 0
      ? [{ key: 'expenses' as const, totalCents: expenses.totalCents }]
      : []),
    ...(oneOff && oneOff.totalCents !== 0
      ? [{ key: 'oneOff' as const, totalCents: oneOff.totalCents }]
      : []),
  ].sort((a, b) => b.totalCents - a.totalCents);
  return {
    ...raw,
    includes,
    byType,
    /** Each month's total with what the includes let in. */
    monthTotals: raw.months.map(({ month, totalCents }, index) => ({
      month,
      totalCents:
        totalCents +
        (expenses?.months[index]?.totalCents ?? 0) +
        (oneOff?.months[index]?.totalCents ?? 0),
    })),
    hasExpenses,
    hasOneOff,
    expenses,
    oneOff,
    grandTotalCents: raw.totalCents + (expenses?.totalCents ?? 0) + (oneOff?.totalCents ?? 0),
    grandForecastCents:
      (raw.forecastCents ?? 0) + (expenses?.forecastCents ?? 0) + (oneOff?.forecastCents ?? 0),
  };
}

export type HouseholdData = ReturnType<typeof withIncludes>;
