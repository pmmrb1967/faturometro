import { useLiveQuery } from 'dexie-react-hooks';
import { forecastInvoices } from '../../domain/forecast';
import { incomeMonth } from '../../domain/income';
import { countedTransactions, monthSummary } from '../../domain/month';
import { yearTotals } from '../../domain/year';
import { today } from '../alerts/refresh';
import { useSession } from '../auth/session-context';

function useTotalsData() {
  const { session } = useSession();
  return useLiveQuery(async () => {
    if (!session) return null;
    const repos = session.repos;
    const [invoices, contracts, expenses, payments, transactions, incomes] = await Promise.all([
      repos.invoices.list(),
      repos.contracts.list(),
      repos.expenses.list(),
      repos.payments.list(),
      repos.transactions.list(),
      repos.incomes.list(),
    ]);
    return { invoices, contracts, expenses, payments, transactions, incomes };
  }, [session]);
}

export type TotalsData = NonNullable<ReturnType<typeof useTotalsData>>;

/** A month as "Este mês" counts it: forecasts and what is still to pay included. */
export function summaryOf(data: TotalsData, date: string) {
  const recurring = data.expenses.filter((expense) => !expense.oneOff);
  const forecasts = forecastInvoices(data.contracts, data.invoices, date);
  const transactions = countedTransactions(data.transactions, data.invoices);
  return (month: string) =>
    monthSummary(month, data.invoices, recurring, data.payments, {
      today: date,
      contracts: data.contracts,
      forecasts,
      transactions,
    });
}

/**
 * The month's totals (forecasts and what is still to pay included) and its
 * income: the same numbers above the tabs and in the chart's sentence.
 */
export function useMonthTotals(month: string) {
  const data = useTotalsData();
  if (!data) return null;
  const summary = summaryOf(data, today())(month);
  return { summary, income: incomeMonth(month, data.incomes) };
}

/** The year's totals, counted month by month the same way as {@link useMonthTotals}. */
export function useYearTotals(year: string) {
  const data = useTotalsData();
  if (!data) return null;
  const date = today();
  return yearTotals(year, summaryOf(data, date), (month) => incomeMonth(month, data.incomes), date);
}
