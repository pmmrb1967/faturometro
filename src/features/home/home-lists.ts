import { createContext, useContext } from 'react';
import type {
  Contract,
  CustomCategory,
  Income,
  Invoice,
  Payment,
  Provider,
  RecurringExpense,
  SpendingTransaction,
} from '../../domain/types';

/** Everything Início's cards and detail read, loaded once for the page. */
export interface HomeLists {
  invoices: Invoice[];
  contracts: Contract[];
  providers: Provider[];
  expenses: RecurringExpense[];
  payments: Payment[];
  transactions: SpendingTransaction[];
  incomes: Income[];
  categories: CustomCategory[];
}

/** `undefined` while loading (or outside {@link HomeListsProvider}). */
export const HomeListsContext = createContext<HomeLists | undefined>(undefined);

export function useHomeLists(): HomeLists | undefined {
  return useContext(HomeListsContext);
}
