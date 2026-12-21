import { gaugeShare, type MonthGauge as Gauge } from '../../domain/month-gauge';
import { t } from '../../i18n/pt-PT';
import { formatCents } from '../../lib/money';
import { SectionHelp } from './SectionHelp';

const copy = t.month.gauge;

/**
 * The "termómetro" at the top of "Este mês": one bar with the month's income
 * as its width and, inside, what is paid, still to pay and forecast; the
 * balance is what is left. The numbers are in the legend under it, so the bar
 * itself is hidden from screen readers.
 */
export function MonthGauge({ gauge }: { gauge: Gauge }) {
  const {
    paidCents,
    dueCents,
    forecastCents,
    totalCents,
    incomeCents,
    scaleCents,
    balanceCents,
    paceCents,
    day,
  } = gauge;
  if (scaleCents === 0) {
    return (
      <section className="month-gauge" aria-label={copy.label}>
        <p className="muted">{copy.empty}</p>
      </section>
    );
  }
  const share = (cents: number) => `${gaugeShare(cents, scaleCents)}%`;
  const hasIncome = incomeCents > 0;
  // Above the income: a red line where it ends and a red mark under the part past it.
  // The bar itself stays as it is, so the only stripes in it are the forecast's.
  const overCents = hasIncome && totalCents > incomeCents ? totalCents - incomeCents : 0;

  return (
    <section className="month-gauge" aria-label={copy.label}>
      <div className="month-gauge-head">
        <strong className="month-gauge-big">
          {hasIncome
            ? copy.spentOf(formatCents(totalCents), formatCents(incomeCents))
            : copy.spent(formatCents(totalCents))}
        </strong>
        {/* A loss on the stock market can leave the income below zero: the balance still shows. */}
        {incomeCents !== 0 && (
          <span className={balanceCents < 0 ? 'month-gauge-over' : 'month-gauge-balance'}>
            {balanceCents < 0
              ? copy.over(formatCents(-balanceCents))
              : `${copy.balance} ${formatCents(balanceCents)}`}
          </span>
        )}
      </div>

      <div className="month-gauge-track" aria-hidden="true">
        <span className="month-gauge-paid" style={{ width: share(paidCents) }} />
        <span className="month-gauge-due" style={{ width: share(dueCents) }} />
        <span className="month-gauge-forecast" style={{ width: share(forecastCents) }} />
        {overCents > 0 && (
          <span
            className="month-gauge-excess"
            style={{ left: share(incomeCents), width: share(overCents) }}
          />
        )}
        {overCents > 0 && (
          <span className="month-gauge-income" style={{ left: share(incomeCents) }} />
        )}
        {paceCents !== null && day !== null && (
          <span className="month-gauge-pace" style={{ left: share(paceCents) }}>
            <span className="month-gauge-pace-label">{copy.today(day)}</span>
          </span>
        )}
      </div>

      <ul className="month-gauge-legend">
        <li>
          <span className="month-gauge-key month-gauge-paid" aria-hidden="true" />
          {copy.paid} <strong>{formatCents(paidCents)}</strong>
        </li>
        <li>
          <span className="month-gauge-key month-gauge-due" aria-hidden="true" />
          {copy.due} <strong>{formatCents(dueCents)}</strong>
        </li>
        {forecastCents > 0 && (
          <li>
            <span className="month-gauge-key month-gauge-forecast" aria-hidden="true" />
            {copy.forecast} <strong>≈ {formatCents(forecastCents)}</strong>
          </li>
        )}
        {overCents > 0 && (
          <li>
            <span className="month-gauge-key month-gauge-excess" aria-hidden="true" />
            {copy.overKey} <strong>{formatCents(overCents)}</strong>
          </li>
        )}
      </ul>

      <SectionHelp>
        {copy.help.map((text) => (
          <p key={text} className="muted">
            {text}
          </p>
        ))}
        {forecastCents > 0 && (
          <p className="muted">{t.month.forecastIncluded(formatCents(forecastCents))}</p>
        )}
      </SectionHelp>
    </section>
  );
}
