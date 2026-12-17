import { useLiveQuery } from 'dexie-react-hooks';
import { countedTransactions } from '../../domain/month';
import { searchEntries, type SearchEntry } from '../../domain/search';
import { t } from '../../i18n/pt-PT';
import { today } from '../alerts/refresh';
import { useSession } from '../auth/session-context';
import { categoryName } from '../categories/use-categories';

/** Every line of the history, loaded only while searching. */
export function useSearchEntries(enabled: boolean): SearchEntry[] | undefined {
  const { session } = useSession();
  return useLiveQuery(async () => {
    if (!session || !enabled) return undefined;
    const repos = session.repos;
    const [invoices, contracts, providers, expenses, transactions, incomes, categories] =
      await Promise.all([
        repos.invoices.list(),
        repos.contracts.list(),
        repos.providers.list(),
        repos.expenses.list(),
        repos.transactions.list(),
        repos.incomes.list(),
        repos.categories.list(),
      ]);
    return searchEntries(
      {
        invoices,
        contracts,
        providers,
        expenses: expenses.filter((expense) => !expense.oneOff),
        transactions: countedTransactions(transactions, invoices),
        incomes,
        categories,
        categoryName: (id) => categoryName(id, categories),
        incomeKindName: (kind) => t.spending.income.kinds[kind],
      },
      today(),
    );
  }, [session, enabled]);
}
