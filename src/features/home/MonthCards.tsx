import { useMemo } from 'react';
import { Link } from 'react-router';
import { countedTransactions, monthOf } from '../../domain/month';
import { upcomingPayments } from '../../domain/upcoming';
import { t } from '../../i18n/pt-PT';
import { formatMonth } from '../../lib/dates';
import { formatCents } from '../../lib/money';
import { today } from '../alerts/refresh';
import { incomeMonth } from '../../domain/income';
import { useHomeLists } from './home-lists';
import { itemName, type ItemNameData } from '../month/item-name';
import { summaryOf } from '../month/use-month-totals';

const copy = t.home.cards;
const UPCOMING = 6;

/** "21-12" from "2026-12-21". */
const dayMonth = (date: string) => `${date.slice(8, 10)}-${date.slice(5, 7)}`;

/** This month as "Este mês" counts it, and what is still to pay from today on. */
function useMonthCardData() {
  const lists = useHomeLists();
  return useMemo(() => {
    if (!lists) return null;
    const date = today();
    const month = monthOf(date);
    const summary = summaryOf(lists, date)(month);
    const names: ItemNameData = {
      invoices: new Map(lists.invoices.map((invoice) => [invoice.id, invoice])),
      contracts: new Map(lists.contracts.map((contract) => [contract.id, contract])),
      providers: new Map(lists.providers.map((provider) => [provider.id, provider])),
      expenses: lists.expenses,
      transactions: countedTransactions(lists.transactions, lists.invoices),
      categories: lists.categories,
    };
    const upcoming = upcomingPayments(summary, date, UPCOMING).map((item) => ({
      key: item.paymentId,
      name: itemName(item, names),
      date: dayMonth(item.date),
      amount: `${item.kind === 'forecast' ? '≈ ' : ''}${formatCents(item.amountCents)}`,
    }));
    return { month, summary, income: incomeMonth(month, lists.incomes), upcoming };
  }, [lists]);
}

/** The month card and the upcoming payments card of Início. */
export function MonthCards() {
  const data = useMonthCardData();
  if (!data) return null;
  const { month, summary, income, upcoming } = data;
  const hasIncome = income.items.length > 0;
  const paidShare = summary.totalCents > 0 ? (summary.paidCents / summary.totalCents) * 100 : 0;
  const next = upcoming[0];
  const balanceCents = income.totalCents - summary.totalCents;

  return (
    <>
      <section className="home-card home-month" aria-labelledby="home-month-title">
        <div className="home-card-head">
          <h2 id="home-month-title">{formatMonth(month)}</h2>
          <Link to="/app/mes">{copy.open}</Link>
        </div>
        <p className="home-label">{copy.toPay}</p>
        <p className="home-big">{formatCents(summary.toPayCents)}</p>
        <div className="home-meter" aria-hidden="true">
          <span style={{ width: `${paidShare}%` }} />
        </div>
        <p className="home-small">
          {copy.paidOf(formatCents(summary.paidCents), formatCents(summary.totalCents))}
        </p>
        {next && <p className="home-small home-month-next">{copy.next(next.name, next.date)}</p>}
        {hasIncome && (
          <p className="home-month-foot">
            <span>{copy.income(formatCents(income.totalCents))}</span>
            {balanceCents < 0 ? (
              // Red with a minus sign, as Este mês marks expenses above the income; the sign says it without the colour.
              <span className="home-balance-negative">
                <span aria-hidden="true">
                  {copy.balance} <strong>−{formatCents(-balanceCents)}</strong>
                </span>
                <span className="visually-hidden">
                  {copy.negativeBalance(formatCents(-balanceCents))}
                </span>
              </span>
            ) : (
              <span>
                {copy.balance} <strong>{formatCents(balanceCents)}</strong>
              </span>
            )}
          </p>
        )}
      </section>

      <section className="home-card home-upcoming" aria-labelledby="home-upcoming-title">
        <div className="home-card-head">
          <h2 id="home-upcoming-title">{copy.upcoming}</h2>
          <Link to="/app/mes?separador=despesas">{copy.seeAll}</Link>
        </div>
        {upcoming.length === 0 ? (
          <p className="muted">{copy.upcomingNone}</p>
        ) : (
          <ul className="home-upcoming-list">
            {upcoming.map((row) => (
              <li key={row.key}>
                <span className="home-upcoming-date">{row.date}</span>
                <span className="home-upcoming-name">{row.name}</span>
                <strong>{row.amount}</strong>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
