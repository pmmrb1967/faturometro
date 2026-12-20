import { incomeMonth } from '../../domain/income';
import { monthOf } from '../../domain/month';
import { monthProgress, spendingMonth, type SpendingItem } from '../../domain/spending';
import type {
  CategoryId,
  Contract,
  CustomCategory,
  Income,
  Invoice,
  Provider,
  RecurringExpense,
  SpendingTransaction,
} from '../../domain/types';
import type { Cents } from '../../lib/money';
import { t } from '../../i18n/pt-PT';
import { today } from '../alerts/refresh';
import { categoryName } from '../categories/use-categories';
import { SectionHelp } from '../month/SectionHelp';
import { CategoryChart } from './SpendingCharts';
import { SpendingTimeline } from './SpendingTimeline';
import './spending.css';

const copy = t.spending;

/** What the charts read, already loaded by the page. */
export interface ChartsData {
  invoices: readonly Invoice[];
  contracts: readonly Contract[];
  expenses: readonly RecurringExpense[];
  transactions: readonly SpendingTransaction[];
  incomes: readonly Income[];
  providers: readonly Provider[];
  categories: readonly CustomCategory[];
}

/**
 * The charts of "Este mês": where the money of the month went, along the
 * month and the year and by category. They count only real amounts, no
 * forecasts (the help says so).
 */
export function SummaryView({
  month,
  onMonth,
  data,
  monthTotalCents,
}: {
  month: string;
  onMonth?: (month: string) => void;
  data: ChartsData;
  /** The month's total with what is still to come, as in the gauge above. */
  monthTotalCents: Cents;
}) {
  const summary = spendingMonth(month, data);
  const progress = monthProgress(month, data, today());
  const income = incomeMonth(month, data.incomes);
  const label = (category: CategoryId) => categoryName(category, data.categories);
  const itemName = (item: SpendingItem): string => {
    if (item.kind === 'expense') {
      return data.expenses.find((expense) => expense.id === item.expenseId)?.name ?? '';
    }
    if (item.kind === 'transaction') {
      const transaction = data.transactions.find((entry) => entry.id === item.transactionId);
      return transaction?.description || label(item.category);
    }
    const invoice = data.invoices.find((entry) => entry.id === item.invoiceId);
    const contract = data.contracts.find((entry) => entry.id === invoice?.contractId);
    const provider = data.providers.find((entry) => entry.id === invoice?.providerId)?.name;
    return [provider, contract?.label].filter(Boolean).join(' — ');
  };

  return (
    <>
      <SectionHelp>
        <p className="muted">{copy.chartsHint}</p>
        {income.items.length > 0 && month === monthOf(today()) && (
          <p className="muted">{copy.income.balanceHint}</p>
        )}
      </SectionHelp>
      {summary.items.length === 0 && <p className="muted">{copy.empty}</p>}
      <div className="spending-charts">
        <SpendingTimeline
          month={month}
          // An empty month draws nothing of its own, but its year still has a story.
          progress={summary.items.length === 0 ? null : progress}
          data={data}
          incomes={data.incomes}
          incomeCents={income.totalCents}
          monthTotalCents={monthTotalCents}
          {...(onMonth ? { onMonth } : {})}
        />
        {summary.items.length > 0 && (
          <CategoryChart summary={summary} categoryLabel={label} itemName={itemName} />
        )}
      </div>
    </>
  );
}
