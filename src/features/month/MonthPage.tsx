import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useReadOnly } from '../share/read-only';
import { Link } from 'react-router';
import { Field, SelectField } from '../../components/Field';
import { GroupBlock, GroupControls } from '../../components/GroupBlock';
import { useOpenGroups } from '../../components/group-state';
import { forecastInvoices } from '../../domain/forecast';
import { monthGauge } from '../../domain/month-gauge';
import { dueSoon } from '../../domain/upcoming';
import { NO_SEARCH, searchIdle, type SearchFilters } from '../../domain/search';
import { incomeMonth } from '../../domain/income';
import {
  addMonthsTo,
  countedTransactions,
  expenseActive,
  expenseAmount,
  expenseDueDate,
  groupStatements,
  MONTH_ORDERS,
  nextExpenseMonth,
  monthOf,
  monthSummary,
  sortMonthItems,
  uncheckAction,
  withAmountFrom,
  withTransactionPaid,
  type MonthItem,
  type MonthOrder,
} from '../../domain/month';
import type {
  Payment,
  RecurringExpense,
  CategoryId,
  SpendingTransaction,
  Warranty,
} from '../../domain/types';
import { t } from '../../i18n/pt-PT';
import { formatIsoDate, formatMonth } from '../../lib/dates';
import { centsToPtInput, formatCents, parsePtAmount, sumCents } from '../../lib/money';
import { refreshAlerts, today } from '../alerts/refresh';
import { useSession } from '../auth/session-context';
import { CategorySelect } from '../categories/CategorySelect';
import { categoryName, useCustomCategories } from '../categories/use-categories';
import { IncomeSection } from '../spending/IncomeSection';
import { SummaryView } from '../spending/SummaryView';
import { TransactionForm } from '../spending/TransactionForm';
import '../compare/compare.css';
import '../insurance/insurance.css';
import '../invoices/invoices.css';
import '../spending/spending.css';
import { EVERY, frequencyOf, MONTH } from './frequency';
import { moveOneOffExpenses } from './one-off-migration';
import { saveOneOff } from './one-off-save';
import { useOneOffEntry } from './one-off-entry';
import { SectionHelp } from './SectionHelp';
import './month.css';
import { itemName } from './item-name';
import { KindTag } from './KindTag';
import { lineKind } from './line-kind';
import { MonthSearchBar, MonthSearchResults } from './MonthSearch';
import { useSearchEntries } from './use-search-entries';
import { DueSoon } from './DueSoon';
import { KindCards, type KindCard } from './KindCards';
import { MonthGauge } from './MonthGauge';
import { useRememberedOrder } from './use-remembered-order';

/** Per-device choice: which blocks of "Este mês" are open (only the list, at first). */
const OPEN_GROUPS_KEY = 'faturometro.month.openGroups';
const LIST = 'list';
const copy = t.month;

/** Where the blocks of the page are, for the cards above and for links. */
const ANCHORS = {
  list: 'mes-despesas',
  charts: 'mes-graficos',
  income: 'mes-receitas',
  invoice: 'mes-faturas',
  expenses: 'mes-periodicas',
  oneOff: 'mes-pontuais',
} as const;

type SavedExpense = Omit<RecurringExpense, 'updatedAt'>;

/**
 * Where a link asks the page to open: `?separador=` from the time of the tabs
 * (alerts and Início open "despesas"; the old "Gastos" page opens "resumo").
 */
function askedAnchor(): string | undefined {
  const asked = new URLSearchParams(window.location.search).get('separador');
  if (asked === 'resumo' || asked === 'gastos') return ANCHORS.charts;
  if (asked === 'despesas' || asked === 'pagamentos') return ANCHORS.list;
  return undefined;
}

/**
 * "Este mês": everything the household pays in a month (invoices, recurring
 * expenses without one, purchases and one-off expenses), marked as paid or
 * not, and, with purchases turned on, a summary of where the money went.
 */
export function MonthPage() {
  const { session } = useSession();
  const [month, setMonth] = useState(monthOf(today()));
  const [anchor] = useState(askedAnchor);
  const [search, setSearchFilters] = useState<SearchFilters>(NO_SEARCH);
  /** Line chosen in the search results, highlighted while its month is shown. */
  const [found, setFound] = useState<{ month: string; key: string } | null>(null);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const searching = !searchIdle(search);
  const entries = useSearchEntries(searching || filtersOpen);
  if (!session) return null;

  function setSearch(next: SearchFilters) {
    setSearchFilters(next);
    setFound(null);
  }

  /** A month of the results (or one of its lines): shown on the page, the search cleared. */
  function openMonth(next: string, key?: string) {
    setMonth(next);
    setSearch(NO_SEARCH);
    setFiltersOpen(false);
    if (key) {
      setFound({ month: next, key });
    } else {
      window.scrollTo({ top: 0 });
    }
  }

  return (
    <>
      <h1>{t.nav.month}</h1>
      <SectionHelp>
        <p className="muted">{copy.intro}</p>
        <p className="muted">{t.spending.intro}</p>
      </SectionHelp>

      <div className="month-nav">
        <button
          type="button"
          className="action-secondary"
          aria-label={copy.previous}
          title={copy.previous}
          onClick={() => setMonth(addMonthsTo(month, -1))}
        >
          ←
        </button>
        <h2 className="month-title" aria-live="polite">
          {formatMonth(month)}
        </h2>
        <button
          type="button"
          className="action-secondary"
          aria-label={copy.next}
          title={copy.next}
          onClick={() => setMonth(addMonthsTo(month, 1))}
        >
          →
        </button>
      </div>

      <MonthSearchBar
        filters={search}
        onChange={setSearch}
        filtersOpen={filtersOpen}
        onFiltersOpen={setFiltersOpen}
        entries={entries}
      />

      {searching ? (
        <MonthSearchResults filters={search} entries={entries} onOpen={openMonth} />
      ) : (
        <MonthView
          month={month}
          onMonth={setMonth}
          {...(anchor ? { anchor } : {})}
          {...(found?.month === month ? { found: found.key } : {})}
        />
      )}
    </>
  );
}

/** An invoice of the month, or one forecast. */
function isInvoice(item: MonthItem): boolean {
  return item.kind === 'invoice' || item.kind === 'forecast';
}

/**
 * The month on one page: the gauge, what to pay in the next days, the cards by
 * kind (with the buttons to add), every expense of the month (open at first),
 * the charts, then the blocks of income, invoices, recurring expenses without
 * an invoice and one-off expenses.
 */
function MonthView({
  month,
  onMonth,
  anchor,
  found,
}: {
  month: string;
  onMonth: (month: string) => void;
  /** Block a link asked for (`?separador=`): scrolled to once, when loaded. */
  anchor?: string;
  /** Line chosen in the search results (its key): highlighted and scrolled to. */
  found?: string;
}) {
  const { session } = useSession();
  const readOnly = useReadOnly();
  // Expense being changed, in its line of the month or in the expenses block.
  const [editing, setEditing] = useState<{ id: string; place: 'line' | 'section' } | null>(null);
  const groups = useOpenGroups(OPEN_GROUPS_KEY, (group) => group === LIST);
  const [order, setOrder] = useRememberedOrder('faturometro.month.order', MONTH_ORDERS);
  /** Statements (Via Verde) showing their invoices. */
  const [opened, setOpened] = useState<ReadonlySet<string>>(new Set());
  /** The new income's form, opened from its card or in its block. */
  const [addingIncome, setAddingIncome] = useState(false);
  /** Block to bring into view once it is open (after the next render). */
  const [scrollTo, setScrollRequest] = useState<{ target: string; count: number } | null>(
    anchor ? { target: anchor, count: 0 } : null,
  );
  const scrollDone = useRef(-1);
  const setScrollTo = (target: string) =>
    setScrollRequest((previous) => ({ target, count: (previous?.count ?? 0) + 1 }));
  const [shownMonth, setShownMonth] = useState(month);
  if (month !== shownMonth) {
    setShownMonth(month);
    setEditing(null);
    setAddingIncome(false);
  }
  const oneOff = useOneOffEntry({
    month,
    onMonth,
    onStart: () => openBlock('oneOff'),
  });
  const data = useLiveQuery(async () => {
    if (!session) return null;
    const repos = session.repos;
    const [
      invoices,
      contracts,
      providers,
      expenses,
      payments,
      transactions,
      incomes,
      warranties,
      categories,
    ] = await Promise.all([
      repos.invoices.list(),
      repos.contracts.list(),
      repos.providers.list(),
      repos.expenses.list(),
      repos.payments.list(),
      repos.transactions.list(),
      repos.incomes.list(),
      repos.warranties.list(),
      repos.categories.list(),
    ]);
    const counted = countedTransactions(transactions, invoices);
    return {
      charts: {
        invoices,
        contracts,
        expenses,
        transactions: counted,
        incomes,
        providers,
        categories,
      },
      invoices: new Map(invoices.map((invoice) => [invoice.id, invoice])),
      contracts: new Map(contracts.map((contract) => [contract.id, contract])),
      providers: new Map(providers.map((provider) => [provider.id, provider])),
      expenses,
      payments,
      transactions: counted,
      incomes,
      categories,
      warrantyByTransaction: new Map(
        warranties.flatMap((warranty) =>
          warranty.transactionId ? [[warranty.transactionId, warranty] as const] : [],
        ),
      ),
    };
  }, [session]);

  // One-off expenses synced from a device with an older version: moved to the purchases here too.
  const legacyOneOff = data?.expenses.some((expense) => expense.oneOff) ?? false;
  useEffect(() => {
    if (session && legacyOneOff) void moveOneOffExpenses(session.repos).catch(() => undefined);
  }, [session, legacyOneOff]);

  // A line chosen in the search: its block opened, then scrolled to (once).
  const loaded = data !== undefined && data !== null;
  const foundGroup = found?.startsWith('income-') ? 'income' : LIST;
  const groupOpen = groups.isOpen(foundGroup);
  const openGroup = groups.setOpen;
  const scrolledTo = useRef<string | undefined>(undefined);
  useEffect(() => {
    if (!found || !loaded || scrolledTo.current === found) return;
    if (!groupOpen) {
      openGroup(foundGroup, true);
      return;
    }
    scrolledTo.current = found;
    document.querySelector('.is-found')?.scrollIntoView({ block: 'center' });
  }, [found, loaded, groupOpen, foundGroup, openGroup]);

  // A block opened from a card (or asked by a link), brought into view once rendered.
  useEffect(() => {
    if (!scrollTo || !loaded || scrollDone.current === scrollTo.count) return;
    scrollDone.current = scrollTo.count;
    document
      .getElementById(scrollTo.target)
      ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, [scrollTo, loaded]);

  /** Opens a block of the page (by its group) and brings it into view. */
  function openBlock(group: 'income' | 'invoice' | 'expenses' | 'oneOff' | typeof LIST) {
    if (group !== LIST) groups.setOpen(group, true);
    setScrollTo(group === LIST ? ANCHORS.list : ANCHORS[group]);
  }

  /** A card's name and total: the block of that kind (or the charts). */
  function openTarget(target: string) {
    const group = (Object.keys(ANCHORS) as (keyof typeof ANCHORS)[]).find(
      (key) => ANCHORS[key] === target,
    );
    if (group && group !== 'charts') openBlock(group);
    else setScrollTo(target);
  }

  if (!session || !data) return null;
  const repos = session.repos;
  const date = today();
  const invoices = [...data.invoices.values()];
  const contracts = [...data.contracts.values()];
  const recurring = data.expenses.filter((expense) => !expense.oneOff);
  const summary = monthSummary(month, invoices, recurring, data.payments, {
    today: date,
    contracts,
    forecasts: forecastInvoices(contracts, invoices, date),
    transactions: data.transactions,
  });
  const income = incomeMonth(month, data.incomes);
  // Every recurring expense, in three groups: due this month, due in other
  // months (between their first and last month), and ended or not started yet.
  const byName = [...recurring].sort((a, b) => a.name.localeCompare(b.name, 'pt'));
  const dueExpenses = byName
    .filter((expense) => expenseDueDate(expense, month) !== null)
    .sort((a, b) => a.dueDay - b.dueDay || a.name.localeCompare(b.name, 'pt'));
  const otherExpenses = byName.filter(
    (expense) => expenseActive(expense, month) && expenseDueDate(expense, month) === null,
  );
  const inactiveExpenses = byName.filter((expense) => !expenseActive(expense, month));
  const oneOffs = data.transactions.filter((transaction) => monthOf(transaction.date) === month);
  const lines = sortMonthItems(groupStatements(summary.items, invoices, contracts), order);
  // The month's purchases and one-off expenses, also listed in their own section.
  const oneOffLines = lines.flatMap((item) => {
    const transaction =
      item.kind === 'transaction'
        ? data.transactions.find((entry) => entry.id === item.transactionId)
        : undefined;
    return transaction ? [{ item, transaction }] : [];
  });

  // The month's invoices (and the ones forecast), also listed in their own section.
  const invoiceLines = lines.filter(isInvoice);

  const nameOf = (item: MonthItem): string => itemName(item, data);

  /** Issuer of one invoice of a statement (Brisa, Infraestruturas de Portugal…). */
  const issuerOf = (item: MonthItem): string =>
    data.providers.get(data.invoices.get(item.invoiceId ?? '')?.providerId ?? '')?.name ?? '';

  async function markPaid(item: MonthItem, paid: boolean) {
    if (item.kind === 'transaction') {
      const transaction = data?.transactions.find((entry) => entry.id === item.transactionId);
      if (transaction) await repos.transactions.put(withTransactionPaid(transaction, paid, date));
      return;
    }
    const target = {
      id: item.paymentId,
      ...(item.invoiceId ? { invoiceId: item.invoiceId } : {}),
      ...(item.expenseId ? { expenseId: item.expenseId, month } : {}),
    };
    if (paid) {
      // A receipt (Via Verde) unticked and ticked again: paid when issued, not today.
      const invoice = data?.invoices.get(item.invoiceId ?? '');
      const receipt =
        invoice && data?.contracts.get(invoice.contractId)?.usageBased
          ? invoice.issueDate
          : undefined;
      const payment: Omit<Payment, 'updatedAt'> = { ...target, paidOn: receipt ?? date };
      await repos.payments.put(payment);
    } else if (uncheckAction(item) === 'unpaid') {
      // The direct debit failed (or the receipt was not paid): say so, or the app marks it again.
      const payment: Omit<Payment, 'updatedAt'> = { ...target, unpaid: true };
      await repos.payments.put(payment);
    } else {
      await repos.payments.remove(item.paymentId);
    }
  }

  /** A statement marks each of its invoices. */
  async function setPaid(item: MonthItem, paid: boolean) {
    for (const part of item.parts ?? [item]) {
      // Ticking a statement leaves alone the invoices already paid.
      if (paid && part.paidOn) continue;
      if (!paid && !part.paidOn) continue;
      await markPaid(part, paid);
    }
    // The prescription and payment alerts depend on it.
    await refreshAlerts(repos);
  }

  function toggleOpen(key: string) {
    setOpened((previous) => {
      const next = new Set(previous);
      if (!next.delete(key)) next.add(key);
      return next;
    });
  }

  async function saveExpense(expense: SavedExpense | null) {
    if (expense) await repos.expenses.put(expense);
    setEditing(null);
  }

  /**
   * A recurring expense in its block: when it is due, its terms and its actions;
   * with its line of the month (due this month), ticked as paid like the others.
   */
  const renderExpense = (
    expense: RecurringExpense,
    when: string,
    canStop: boolean,
    item?: MonthItem,
  ) =>
    editing?.id === expense.id && editing.place === 'section' ? (
      <li key={expense.id}>
        <ExpenseForm initial={expense} month={month} onDone={saveExpense} />
      </li>
    ) : (
      <li
        key={expense.id}
        className={
          item
            ? `list-item month-item kind-expense${item.paidOn ? ' is-paid' : ''}`
            : 'list-item month-expense'
        }
      >
        {item && (
          <PaidCheck item={item} name={expense.name} onPaid={(paid) => void setPaid(item, paid)} />
        )}
        <strong>{expense.name}</strong>
        {item && <span className="amount">{formatCents(item.amountCents)}</span>}
        <span className="meta">
          {item ? whenPaid(item) : when}
          {' · '}
          {item
            ? copy.expenses.terms(frequencyOf(expense), expense.dueDay)
            : copy.expenses.summary(
                formatCents(expenseAmount(expense, month)),
                frequencyOf(expense),
                expense.dueDay,
              )}
          {' · '}
          {expense.endMonth
            ? copy.expenses.between(formatMonth(expense.startMonth), formatMonth(expense.endMonth))
            : copy.expenses.since(formatMonth(expense.startMonth))}
          {!item && expense.directDebit && ` · ${copy.expenses.directDebitTag}`}
        </span>
        <ExpenseActions
          expense={expense}
          {...(canStop ? { stopFrom: month } : {})}
          onEdit={() => setEditing({ id: expense.id, place: 'section' })}
        />
      </li>
    );

  const isFound = (item: MonthItem) =>
    found !== undefined &&
    (item.paymentId === found || (item.parts ?? []).some((part) => part.paymentId === found));

  /** One line of the month: an invoice (or a statement), a forecast, an expense or a purchase. */
  const renderLine = (item: MonthItem) => {
    const name = nameOf(item);
    if (item.kind === 'forecast') {
      return (
        <li key={item.paymentId} className="list-item month-item is-forecast kind-forecast">
          <span className="month-check" aria-hidden="true" />
          <strong>{name}</strong>
          <span className="amount">{copy.forecastAmount(formatCents(item.amountCents))}</span>
          <span className="meta">
            {item.debitDate
              ? copy.forecastDebit(formatIsoDate(item.date))
              : item.hasDueDate
                ? copy.forecastDue(formatIsoDate(item.date))
                : copy.forecastIssued(formatIsoDate(item.date))}
            {item.late && ` · ${copy.forecastLate}`}
          </span>
          <KindTag kind="forecast" />
        </li>
      );
    }
    const transaction =
      item.kind === 'transaction'
        ? data.transactions.find((entry) => entry.id === item.transactionId)
        : undefined;
    if (transaction) {
      return (
        <TransactionLine
          key={item.paymentId}
          item={item}
          name={name}
          transaction={transaction}
          warranty={data.warrantyByTransaction.get(transaction.id)}
          onPaid={(paid) => void setPaid(item, paid)}
          onMonth={onMonth}
          found={isFound(item)}
        />
      );
    }
    const expense = data.expenses.find((candidate) => candidate.id === item.expenseId);
    if (expense && editing?.id === expense.id && editing.place === 'line') {
      return (
        <li key={item.paymentId}>
          <ExpenseForm initial={expense} month={month} onDone={saveExpense} />
        </li>
      );
    }
    return (
      <li
        key={item.paymentId}
        className={`list-item month-item kind-${lineKind(item)}${item.paidOn ? ' is-paid' : ''}${isFound(item) ? ' is-found' : ''}`}
      >
        <PaidCheck item={item} name={name} onPaid={(paid) => void setPaid(item, paid)} />
        <strong>{name}</strong>
        <span className="amount">{formatCents(item.amountCents)}</span>
        <span className="meta">{whenPaid(item)}</span>
        <KindTag kind={lineKind(item)} />
        {item.parts && (
          <div className="month-parts">
            <button
              type="button"
              className="action-secondary action-compact"
              aria-expanded={opened.has(item.paymentId)}
              onClick={() => toggleOpen(item.paymentId)}
            >
              {opened.has(item.paymentId)
                ? copy.statementHide
                : copy.statementShow(item.parts.length)}
            </button>
            {opened.has(item.paymentId) && (
              <ul>
                {item.parts.map((part) => (
                  <li key={part.paymentId}>
                    <span>{issuerOf(part)}</span>
                    <span className="amount">{formatCents(part.amountCents)}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
        {expense && (
          <ExpenseActions
            expense={expense}
            onEdit={() => setEditing({ id: expense.id, place: 'line' })}
          />
        )}
      </li>
    );
  };

  const gauge = monthGauge(month, summary.items, income.totalCents, date);
  const soonRows =
    month === monthOf(date)
      ? dueSoon(lines, date).map(({ item, overdue }) => ({ item, overdue, name: nameOf(item) }))
      : null;
  const dueExpensesCents = sumCents(dueExpenses.map((expense) => expenseAmount(expense, month)));
  const invoiceCents = sumCents(invoiceLines.map((item) => item.amountCents));
  const oneOffCents = sumCents(oneOffs.map((transaction) => transaction.amountCents));
  const cards: KindCard[] = [
    {
      kind: 'income',
      title: copy.cards.income,
      totalCents: income.totalCents,
      count: copy.cards.incomeCount(income.items.length),
      target: ANCHORS.income,
      actions: readOnly ? null : (
        <button
          type="button"
          className="action-secondary action-compact"
          onClick={() => {
            setAddingIncome(true);
            openBlock('income');
          }}
        >
          {copy.cards.addIncome}
        </button>
      ),
    },
    {
      kind: 'invoice',
      title: copy.cards.invoices,
      totalCents: invoiceCents,
      count: copy.cards.count(invoiceLines.length),
      target: ANCHORS.invoice,
      actions: readOnly ? null : (
        <Link to="/app/faturas" className="action-secondary action-compact">
          {copy.cards.addInvoice}
        </Link>
      ),
    },
    {
      kind: 'expenses',
      title: copy.cards.expenses,
      totalCents: dueExpensesCents,
      count: copy.cards.count(dueExpenses.length),
      target: ANCHORS.expenses,
      actions: readOnly ? null : (
        <button
          type="button"
          className="action-secondary action-compact"
          onClick={() => {
            setEditing({ id: 'new', place: 'section' });
            openBlock('expenses');
          }}
        >
          {copy.cards.addExpense}
        </button>
      ),
    },
    {
      kind: 'oneOff',
      title: copy.cards.oneOff,
      totalCents: oneOffCents,
      count: copy.cards.count(oneOffs.length),
      target: ANCHORS.oneOff,
      actions: oneOff.actions('card'),
    },
  ];

  return (
    <>
      <MonthGauge gauge={gauge} />
      {soonRows && <DueSoon rows={soonRows} onPaid={(item, paid) => void setPaid(item, paid)} />}
      <KindCards cards={cards} onOpen={openTarget} />
      {oneOff.inputs}

      <GroupBlock
        id={ANCHORS.list}
        title={copy.list.title}
        summary={copy.list.summary(lines.length, formatCents(summary.totalCents))}
        open={groups.isOpen(LIST)}
        onToggle={(open) => groups.setOpen(LIST, open)}
      >
        {summary.items.length === 0 ? (
          <p className="muted">{copy.empty}</p>
        ) : (
          <>
            {summary.items.length > 1 && (
              <div className="spending-controls">
                <SelectField
                  id="month-order"
                  label={copy.order.label}
                  value={order}
                  onChange={(event) => setOrder(event.target.value as MonthOrder)}
                >
                  {MONTH_ORDERS.map((item) => (
                    <option key={item} value={item}>
                      {copy.order[item]}
                    </option>
                  ))}
                </SelectField>
              </div>
            )}
            <ul className="list">{lines.map(renderLine)}</ul>
          </>
        )}
      </GroupBlock>

      <section id={ANCHORS.charts} className="month-charts" aria-label={copy.chartsTitle}>
        <SummaryView
          month={month}
          onMonth={onMonth}
          data={data.charts}
          monthTotalCents={summary.totalCents}
        />
      </section>

      <GroupControls
        onAll={(open) => groups.setAll(['income', 'invoice', 'expenses', 'oneOff'], open)}
      />
      <GroupBlock
        id={ANCHORS.income}
        title={t.spending.income.title}
        summary={
          income.items.length === 0
            ? t.spending.income.emptyMonth
            : t.spending.income.listSummary(income.items.length, formatCents(income.totalCents))
        }
        open={groups.isOpen('income')}
        onToggle={(open) => groups.setOpen('income', open)}
      >
        <IncomeSection
          month={month}
          incomes={data.incomes}
          onMonth={onMonth}
          flat
          adding={addingIncome}
          onAdding={setAddingIncome}
          {...(found ? { found } : {})}
        />
      </GroupBlock>

      <GroupBlock
        id={ANCHORS.invoice}
        title={copy.invoices.title}
        summary={
          invoiceLines.length === 0
            ? copy.invoices.emptyMonth
            : copy.invoices.summary(invoiceLines.length, formatCents(invoiceCents))
        }
        open={groups.isOpen('invoice')}
        onToggle={(open) => groups.setOpen('invoice', open)}
      >
        <p>
          <Link to="/app/faturas" className="action-primary">
            {copy.invoices.add}
          </Link>
        </p>
        <SectionHelp>
          <p className="muted">{copy.invoices.intro}</p>
        </SectionHelp>
        {invoiceLines.length === 0 ? (
          <p className="muted">{copy.invoices.emptyMonth}</p>
        ) : (
          <ul className="list">{invoiceLines.map(renderLine)}</ul>
        )}
        <p>
          <Link to="/app/faturas">{copy.invoices.all}</Link>
        </p>
      </GroupBlock>

      <GroupBlock
        id={ANCHORS.expenses}
        title={copy.expenses.title}
        summary={
          dueExpenses.length === 0
            ? copy.expenses.emptyMonth
            : copy.expenses.listSummary(dueExpenses.length, formatCents(dueExpensesCents))
        }
        open={groups.isOpen('expenses')}
        onToggle={(open) => groups.setOpen('expenses', open)}
      >
        {editing?.id === 'new' ? (
          <ExpenseForm month={month} onDone={saveExpense} />
        ) : readOnly ? null : (
          <p>
            <button
              type="button"
              className="action-primary"
              onClick={() => setEditing({ id: 'new', place: 'section' })}
            >
              {copy.expenses.add}
            </button>
          </p>
        )}
        <SectionHelp>
          <p className="muted">{copy.expenses.intro}</p>
        </SectionHelp>
        {recurring.length === 0 ? (
          <p className="muted">{copy.expenses.empty}</p>
        ) : (
          <>
            <h3 className="month-expenses-heading">{copy.expenses.groups.thisMonth}</h3>
            {dueExpenses.length === 0 ? (
              <p className="muted">{copy.expenses.emptyMonth}</p>
            ) : (
              <ul className="list">
                {dueExpenses.map((expense) =>
                  renderExpense(
                    expense,
                    copy.due(formatIsoDate(expenseDueDate(expense, month) ?? '')),
                    true,
                    summary.items.find((item) => item.expenseId === expense.id),
                  ),
                )}
              </ul>
            )}
            {otherExpenses.length > 0 && (
              <>
                <h3 className="month-expenses-heading">{copy.expenses.groups.otherMonths}</h3>
                <ul className="list month-expenses-other">
                  {otherExpenses.map((expense) => {
                    const next = nextExpenseMonth(expense, month);
                    return renderExpense(
                      expense,
                      next ? copy.expenses.next(formatMonth(next)) : copy.expenses.noNext,
                      true,
                    );
                  })}
                </ul>
              </>
            )}
            {inactiveExpenses.length > 0 && (
              <details className="month-expenses-inactive">
                <summary>{copy.expenses.groups.inactive(inactiveExpenses.length)}</summary>
                <ul className="list month-expenses-other">
                  {inactiveExpenses.map((expense) =>
                    renderExpense(
                      expense,
                      expense.startMonth > month
                        ? copy.expenses.next(formatMonth(expense.startMonth))
                        : copy.expenses.ended,
                      false,
                    ),
                  )}
                </ul>
              </details>
            )}
          </>
        )}
      </GroupBlock>

      <GroupBlock
        id={ANCHORS.oneOff}
        title={copy.oneOff.title}
        summary={copy.oneOff.summary(oneOffs.length, formatCents(oneOffCents))}
        open={groups.isOpen('oneOff')}
        onToggle={(open) => groups.setOpen('oneOff', open)}
      >
        {oneOff.panel(
          oneOffLines.length > 0 && (
            <ul className="list">
              {oneOffLines.map(({ item, transaction }) => (
                <TransactionLine
                  key={item.paymentId}
                  item={item}
                  name={nameOf(item)}
                  transaction={transaction}
                  warranty={data.warrantyByTransaction.get(transaction.id)}
                  onPaid={(paid) => void setPaid(item, paid)}
                  onMonth={onMonth}
                  found={isFound(item)}
                />
              ))}
            </ul>
          ),
        )}
      </GroupBlock>
    </>
  );
}

/** When a line of the month is due (or debited) and, if paid, when and how. */
function whenPaid(item: MonthItem): string {
  const when = item.debitDate
    ? copy.debit(formatIsoDate(item.debitDate))
    : item.hasDueDate
      ? copy.due(formatIsoDate(item.date))
      : item.autoPaid
        ? copy.issuedOn(formatIsoDate(item.date))
        : copy.issued(formatIsoDate(item.date));
  if (!item.paidOn) return when;
  const paid =
    item.autoPaid && item.debitDate
      ? copy.autoPaid
      : item.autoPaid
        ? copy.receiptPaid(formatIsoDate(item.paidOn))
        : copy.paidOn(formatIsoDate(item.paidOn));
  return `${when} · ${paid}`;
}

function PaidCheck({
  item,
  name,
  onPaid,
}: {
  item: MonthItem;
  name: string;
  onPaid: (paid: boolean) => void;
}) {
  const readOnly = useReadOnly();
  return (
    <label className="month-check">
      <input
        type="checkbox"
        disabled={readOnly}
        checked={item.paidOn !== undefined}
        aria-label={copy.paidLabel(name)}
        onChange={(event) => onPaid(event.target.checked)}
      />
      <span aria-hidden="true">{copy.paidCheck}</span>
    </label>
  );
}

/** A purchase or one-off expense in the month's list: ticked, changed or deleted there. */
function TransactionLine({
  item,
  name,
  transaction,
  warranty,
  onPaid,
  onMonth,
  found = false,
}: {
  item: MonthItem;
  name: string;
  transaction: SpendingTransaction;
  warranty?: Warranty;
  onPaid: (paid: boolean) => void;
  onMonth: (month: string) => void;
  /** Chosen in the search results. */
  found?: boolean;
}) {
  const { session } = useSession();
  const readOnly = useReadOnly();
  const custom = useCustomCategories() ?? [];
  const [editing, setEditing] = useState(false);
  const [confirming, setConfirming] = useState(false);
  if (!session) return null;
  const repos = session.repos;
  const oneOff = transaction.toPay === true || transaction.paidOn !== undefined;

  if (editing) {
    return (
      <li>
        <TransactionForm
          initial={transaction}
          warranty={warranty}
          onDone={async (draft, choice) => {
            if (draft) {
              await saveOneOff(repos, draft, choice, warranty);
              if (monthOf(draft.date) !== monthOf(transaction.date)) onMonth(monthOf(draft.date));
            }
            setEditing(false);
          }}
        />
      </li>
    );
  }

  return (
    <li
      className={`list-item month-item kind-oneOff${item.paidOn ? ' is-paid' : ''}${found ? ' is-found' : ''}`}
    >
      <PaidCheck item={item} name={name} onPaid={onPaid} />
      <strong>{name}</strong>
      <span className="amount">{formatCents(item.amountCents)}</span>
      <span className="meta">
        {[
          oneOff
            ? copy.due(formatIsoDate(transaction.date))
            : copy.oneOff.spentOn(formatIsoDate(transaction.date)),
          oneOff && item.paidOn ? copy.paidOn(formatIsoDate(item.paidOn)) : undefined,
          categoryName(transaction.category, custom),
          warranty ? copy.oneOff.warrantyTag : undefined,
        ]
          .filter(Boolean)
          .join(' · ')}
      </span>
      <KindTag kind="oneOff" label={oneOff ? copy.oneOff.oneOffTag : copy.oneOff.purchaseTag} />
      {readOnly ? null : confirming ? (
        <div className="month-confirm" role="alert">
          <p>{copy.oneOff.confirmRemove(name)}</p>
          <div className="month-actions">
            <button
              type="button"
              className="action-secondary danger"
              onClick={() => void repos.transactions.remove(transaction.id)}
            >
              {copy.expenses.confirm}
            </button>
            <button type="button" className="action-secondary" onClick={() => setConfirming(false)}>
              {copy.expenses.cancel}
            </button>
          </div>
        </div>
      ) : (
        <div className="month-actions">
          <button type="button" className="action-secondary" onClick={() => setEditing(true)}>
            {copy.expenses.edit}
          </button>
          <button
            type="button"
            className="action-secondary danger"
            aria-label={`${copy.expenses.remove}: ${name}`}
            onClick={() => setConfirming(true)}
          >
            {copy.expenses.remove}
          </button>
        </div>
      )}
    </li>
  );
}

/** Change, stop or delete a recurring expense; deleting asks first. */
function ExpenseActions({
  expense,
  stopFrom,
  onEdit,
}: {
  expense: RecurringExpense;
  /** Month from which "Já não pago" stops it (only in the expenses block). */
  stopFrom?: string;
  onEdit: () => void;
}) {
  const { session } = useSession();
  const readOnly = useReadOnly();
  const [confirming, setConfirming] = useState(false);
  if (!session || readOnly) return null;
  const repos = session.repos;

  async function remove() {
    const payments = await repos.payments.list();
    for (const payment of payments.filter((candidate) => candidate.expenseId === expense.id)) {
      await repos.payments.remove(payment.id);
    }
    await repos.expenses.remove(expense.id);
  }

  async function stop(month: string) {
    const endMonth = addMonthsTo(month, -1);
    if (endMonth < expense.startMonth) setConfirming(true);
    else await repos.expenses.put({ ...expense, endMonth });
  }

  if (confirming) {
    return (
      <div className="month-confirm" role="alert">
        <p>{copy.expenses.confirmRemove(expense.name)}</p>
        <div className="month-actions">
          <button type="button" className="action-secondary danger" onClick={() => void remove()}>
            {copy.expenses.confirm}
          </button>
          <button type="button" className="action-secondary" onClick={() => setConfirming(false)}>
            {copy.expenses.cancel}
          </button>
        </div>
      </div>
    );
  }
  return (
    <div className="month-actions">
      <button type="button" className="action-secondary" onClick={onEdit}>
        {copy.expenses.edit}
      </button>
      {stopFrom && (
        <button
          type="button"
          className="action-secondary"
          aria-label={copy.expenses.stopLabel(expense.name, formatMonth(stopFrom))}
          onClick={() => void stop(stopFrom)}
        >
          {copy.expenses.stop}
        </button>
      )}
      <button
        type="button"
        className="action-secondary danger"
        aria-label={`${copy.expenses.remove}: ${expense.name}`}
        onClick={() => setConfirming(true)}
      >
        {copy.expenses.remove}
      </button>
    </div>
  );
}

/** A recurring expense without an invoice (one-off ones are in "Gastos e despesas pontuais"). */
function ExpenseForm({
  initial,
  month,
  onDone,
}: {
  initial?: RecurringExpense;
  month: string;
  onDone: (expense: SavedExpense | null) => Promise<void>;
}) {
  const shownAmount = initial ? expenseAmount(initial, month) : undefined;
  const [name, setName] = useState(initial?.name ?? '');
  const [amount, setAmount] = useState(
    shownAmount !== undefined ? centsToPtInput(shownAmount) : '',
  );
  const [fromMonth, setFromMonth] = useState(month);
  const [every, setEvery] = useState<RecurringExpense['everyMonths']>(initial?.everyMonths ?? 1);
  const [dueDay, setDueDay] = useState(String(initial?.dueDay ?? 1));
  const [startMonth, setStartMonth] = useState(initial?.startMonth ?? month);
  const [endMonth, setEndMonth] = useState(initial?.endMonth ?? '');
  const [category, setCategory] = useState<CategoryId>(initial?.category ?? 'other');
  const [paidBefore, setPaidBefore] = useState(!initial);
  const [directDebit, setDirectDebit] = useState(initial?.directDebit ?? false);
  const [errors, setErrors] = useState<Partial<Record<keyof typeof copy.expenses.errors, string>>>(
    {},
  );
  const id = initial?.id ?? 'new';
  const amountCents = parsePtAmount(amount);
  const date = today();
  // Starts in the past: on a new expense, those months were most likely paid; on a
  // stored one, the user may tick them all at once, and nothing changes unless they do.
  const firstDue =
    MONTH.test(startMonth) && Number.isInteger(Number(dueDay))
      ? expenseDueDate({ startMonth, everyMonths: 1, dueDay: Number(dueDay) }, startMonth)
      : null;
  const startsInThePast = firstDue !== null && firstDue < date;
  // A new amount on an existing expense: from which month (earlier ones keep theirs).
  const amountChanged =
    shownAmount !== undefined && amountCents !== null && amountCents !== shownAmount;

  async function submit(event: FormEvent) {
    event.preventDefault();
    const day = Number(dueDay);
    const found: typeof errors = {};
    if (!name.trim()) found.name = copy.expenses.errors.name;
    if (amountCents === null || amountCents <= 0) found.amount = copy.expenses.errors.amount;
    if (!Number.isInteger(day) || day < 1 || day > 31) found.dueDay = copy.expenses.errors.dueDay;
    if (!MONTH.test(startMonth)) found.startMonth = copy.expenses.errors.startMonth;
    if (endMonth && (!MONTH.test(endMonth) || endMonth < startMonth)) {
      found.endMonth = copy.expenses.errors.endMonth;
    }
    if (amountChanged && (!MONTH.test(fromMonth) || fromMonth < startMonth)) {
      found.fromMonth = copy.expenses.errors.fromMonth;
    }
    setErrors(found);
    if (Object.keys(found).length > 0 || amountCents === null) return;
    const expense: SavedExpense = {
      id: initial?.id ?? crypto.randomUUID(),
      name: name.trim(),
      amountCents: initial ? initial.amountCents : amountCents,
      ...(initial?.amountChanges ? { amountChanges: initial.amountChanges } : {}),
      everyMonths: every,
      dueDay: day,
      startMonth,
      ...(endMonth ? { endMonth } : {}),
      category,
      ...(directDebit ? { directDebit: true } : {}),
      ...(initial?.paidUntil ? { paidUntil: initial.paidUntil } : {}),
      ...(startsInThePast && paidBefore ? { paidUntil: date } : {}),
      createdAt: initial?.createdAt ?? new Date().toISOString(),
    };
    await onDone(amountChanged ? withAmountFrom(expense, fromMonth, amountCents) : expense);
  }

  return (
    <form className="month-form" onSubmit={(event) => void submit(event)} noValidate>
      <Field
        id={`expense-name-${id}`}
        label={copy.expenses.name}
        placeholder={copy.expenses.namePlaceholder}
        value={name}
        error={errors.name}
        onChange={(event) => setName(event.target.value)}
      />
      <Field
        id={`expense-amount-${id}`}
        label={copy.expenses.amount}
        inputMode="decimal"
        value={amount}
        error={errors.amount}
        onChange={(event) => setAmount(event.target.value)}
      />
      {amountChanged && (
        <Field
          id={`expense-from-${id}`}
          label={copy.expenses.fromMonth}
          hint={copy.expenses.fromMonthHint}
          type="month"
          value={fromMonth}
          error={errors.fromMonth}
          onChange={(event) => setFromMonth(event.target.value)}
        />
      )}
      <SelectField
        id={`expense-every-${id}`}
        label={copy.expenses.every}
        value={every}
        onChange={(event) =>
          setEvery(Number(event.target.value) as RecurringExpense['everyMonths'])
        }
      >
        {EVERY.map(({ months, label }) => (
          <option key={months} value={months}>
            {label}
          </option>
        ))}
      </SelectField>
      <Field
        id={`expense-day-${id}`}
        label={copy.expenses.dueDay}
        hint={copy.expenses.dueDayHint}
        type="number"
        inputMode="numeric"
        min={1}
        max={31}
        value={dueDay}
        error={errors.dueDay}
        onChange={(event) => setDueDay(event.target.value)}
      />
      <Field
        id={`expense-start-${id}`}
        label={copy.expenses.startMonth}
        hint={copy.expenses.startMonthHint}
        type="month"
        value={startMonth}
        error={errors.startMonth}
        onChange={(event) => setStartMonth(event.target.value)}
      />
      <Field
        id={`expense-end-${id}`}
        label={copy.expenses.endMonth}
        hint={copy.expenses.endMonthHint}
        type="month"
        value={endMonth}
        error={errors.endMonth}
        onChange={(event) => setEndMonth(event.target.value)}
      />
      <CategorySelect
        id={`expense-category-${id}`}
        label={copy.expenses.category}
        value={category}
        onChange={(next) => setCategory(next ?? 'other')}
      />
      <label className="month-paid-before">
        <input
          type="checkbox"
          checked={directDebit}
          onChange={(event) => setDirectDebit(event.target.checked)}
        />
        <span>
          {copy.expenses.directDebit}
          <span className="muted month-check-hint">{copy.expenses.directDebitHint}</span>
        </span>
      </label>
      {startsInThePast && (
        <label className="month-paid-before">
          <input
            type="checkbox"
            checked={paidBefore}
            onChange={(event) => setPaidBefore(event.target.checked)}
          />
          {copy.expenses.alreadyPaidMonths}
        </label>
      )}
      <div className="month-actions">
        <button type="submit" className="action-primary">
          {copy.expenses.save}
        </button>
        <button type="button" className="action-secondary" onClick={() => void onDone(null)}>
          {copy.expenses.cancel}
        </button>
      </div>
    </form>
  );
}
