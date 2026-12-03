import { savedShare } from '../../domain/year';
import { t } from '../../i18n/pt-PT';
import { formatMonth } from '../../lib/dates';
import { formatCents } from '../../lib/money';
// The totals (`.facts`) are styled there.
import '../alerts/alerts.css';
import { today } from '../alerts/refresh';
import { useYearTotals } from '../month/use-month-totals';

const copy = t.spending.year.totals;
const percent = new Intl.NumberFormat('pt-PT', { maximumFractionDigits: 0 });

/** The year's income, expenses and balance, above its chart. */
export function SpendingYearTotals({ year }: { year: string }) {
  const totals = useYearTotals(year);
  if (!totals || (totals.totalCents === 0 && totals.incomeCents === 0)) return null;
  const { balance, unpaid } = totals;
  const share = balance ? savedShare(balance) : null;
  const lastMonth = `${year}-${String(totals.months).padStart(2, '0')}`;

  return (
    <div className="spending-year-totals" role="group" aria-label={copy.label(year)}>
      <dl className="facts">
        {totals.incomeCents !== 0 && (
          <div>
            <dt>{copy.income}</dt>
            <dd>{formatCents(totals.incomeCents)}</dd>
          </div>
        )}
        <div>
          <dt>{copy.total}</dt>
          <dd>{formatCents(totals.totalCents)}</dd>
        </div>
        {balance && (
          <div>
            <dt>{copy.balance}</dt>
            <dd>
              <strong>{formatCents(balance.balanceCents)}</strong>
            </dd>
          </div>
        )}
        {share !== null && (
          <div>
            <dt>{copy.saved}</dt>
            <dd>{copy.savedShare(percent.format(share))}</dd>
          </div>
        )}
      </dl>
      <p className="muted">
        {year === today().slice(0, 4) ? copy.current(formatMonth(lastMonth)) : copy.past(year)}
        {totals.forecastCents !== 0 && ` ${copy.forecast(formatCents(totals.forecastCents))}`}
        {balance && balance.months < totals.months && ` ${copy.balanceMonths(balance.months)}`}
      </p>
      {unpaid.count > 0 && (
        <p>
          <strong>{copy.unpaid(unpaid.count, formatCents(unpaid.totalCents))}</strong>
        </p>
      )}
    </div>
  );
}
