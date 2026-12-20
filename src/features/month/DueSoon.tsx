import type { MonthItem } from '../../domain/month';
import { t } from '../../i18n/pt-PT';
import { formatIsoDate } from '../../lib/dates';
import { formatCents } from '../../lib/money';
import { useReadOnly } from '../share/read-only';

const copy = t.month;

export interface DueSoonRow {
  item: MonthItem;
  name: string;
  overdue: boolean;
}

/**
 * "Próximos pagamentos": the current month's lines still to pay in the next
 * 7 days, and the overdue ones, ticked as paid right here. A forecast has no
 * box: it is paid once its invoice arrives.
 */
export function DueSoon({
  rows,
  onPaid,
}: {
  rows: readonly DueSoonRow[];
  onPaid: (item: MonthItem, paid: boolean) => void;
}) {
  const readOnly = useReadOnly();
  return (
    <section className="month-soon" aria-labelledby="month-soon-title">
      <div className="month-soon-head">
        <h2 id="month-soon-title">{copy.soon.title}</h2>
        <span className="muted">{copy.soon.hint}</span>
      </div>
      {rows.length === 0 ? (
        <p className="muted">{copy.soon.none}</p>
      ) : (
        <ul className="month-soon-list">
          {rows.map(({ item, name, overdue }) => (
            <li key={item.paymentId} className={overdue ? 'is-overdue' : undefined}>
              {item.kind === 'forecast' ? (
                <span className="month-soon-check" aria-hidden="true" />
              ) : (
                <label className="month-soon-check month-check">
                  <input
                    type="checkbox"
                    disabled={readOnly}
                    checked={item.paidOn !== undefined}
                    aria-label={copy.paidLabel(name)}
                    onChange={(event) => onPaid(item, event.target.checked)}
                  />
                </label>
              )}
              <span className="month-soon-name">{name}</span>
              <span className="month-soon-date">
                {overdue ? `${copy.soon.overdue} · ` : ''}
                {formatIsoDate(item.date)}
              </span>
              <strong className="month-soon-amount">
                {item.kind === 'forecast'
                  ? copy.forecastAmount(formatCents(item.amountCents))
                  : formatCents(item.amountCents)}
              </strong>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
