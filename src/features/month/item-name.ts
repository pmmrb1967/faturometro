import type { MonthItem } from '../../domain/month';
import type {
  Contract,
  CustomCategory,
  Invoice,
  Provider,
  RecurringExpense,
  SpendingTransaction,
} from '../../domain/types';
import { t } from '../../i18n/pt-PT';
import { categoryName } from '../categories/use-categories';

/** What `itemName` reads to name a line of "Este mês". */
export interface ItemNameData {
  invoices: ReadonlyMap<string, Pick<Invoice, 'contractId' | 'providerId'>>;
  contracts: ReadonlyMap<string, Pick<Contract, 'label' | 'providerId'>>;
  providers: ReadonlyMap<string, Pick<Provider, 'name'>>;
  expenses: readonly Pick<RecurringExpense, 'id' | 'name'>[];
  transactions: readonly Pick<SpendingTransaction, 'id' | 'description' | 'category'>[];
  categories: readonly CustomCategory[];
}

/** Name of a spending transaction: its description, else its category. */
export function transactionName(
  transaction: Pick<SpendingTransaction, 'description' | 'category'>,
  categories: readonly CustomCategory[],
): string {
  return transaction.description || categoryName(transaction.category, categories);
}

/** The name a line of "Este mês" shows: provider and contract, expense or purchase. */
export function itemName(item: MonthItem, data: ItemNameData): string {
  if (item.parts) {
    return t.month.statement(data.contracts.get(item.contractId ?? '')?.label ?? '');
  }
  if (item.kind === 'expense') {
    return data.expenses.find((expense) => expense.id === item.expenseId)?.name ?? '';
  }
  if (item.kind === 'transaction') {
    const transaction = data.transactions.find((entry) => entry.id === item.transactionId);
    return transaction ? transactionName(transaction, data.categories) : '';
  }
  const invoice = data.invoices.get(item.invoiceId ?? '');
  const contract = data.contracts.get(invoice?.contractId ?? item.contractId ?? '');
  const provider = data.providers.get(invoice?.providerId ?? contract?.providerId ?? '')?.name;
  return [provider, contract?.label].filter(Boolean).join(' — ');
}
