import { useLiveQuery } from 'dexie-react-hooks';
import type { ReactNode } from 'react';
import { useSession } from '../auth/session-context';
import { HomeListsContext, type HomeLists } from './home-lists';

/** Reads the lists Início needs once, for the cards and the detail together. */
export function HomeListsProvider({ children }: { children: ReactNode }) {
  const { session } = useSession();
  const lists = useLiveQuery(async (): Promise<HomeLists | undefined> => {
    if (!session) return undefined;
    const repos = session.repos;
    const [invoices, contracts, providers, expenses, payments, transactions, incomes, categories] =
      await Promise.all([
        repos.invoices.list(),
        repos.contracts.list(),
        repos.providers.list(),
        repos.expenses.list(),
        repos.payments.list(),
        repos.transactions.list(),
        repos.incomes.list(),
        repos.categories.list(),
      ]);
    return {
      invoices,
      contracts,
      providers,
      expenses,
      payments,
      transactions,
      incomes,
      categories,
    };
  }, [session]);
  return <HomeListsContext.Provider value={lists}>{children}</HomeListsContext.Provider>;
}
