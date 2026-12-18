import { useState } from 'react';
import { Link } from 'react-router';
import { t } from '../../i18n/pt-PT';
import { formatMonth, formatMonthShort } from '../../lib/dates';
import { formatCents } from '../../lib/money';
import { useHouseholdData, type HouseholdType } from '../household/use-household-data';
import { chartMonth } from './chart-month';

const copy = t.home.cards;
const percent = new Intl.NumberFormat('pt-PT', { maximumFractionDigits: 0 });

function typeLabel(key: HouseholdType): string {
  if (key === 'expenses') return t.household.expensesSeries;
  if (key === 'oneOff') return t.household.oneOffSeries;
  return t.sectors[key];
}

/** The chart palette token of a type (`--series-one-off` for the one-off expenses). */
const typeColor = (key: HouseholdType) => `var(--series-${key === 'oneOff' ? 'one-off' : key})`;

/**
 * The last 12 months on Início: the total and estimate, by type, and each
 * month's bar. Counts what the "Incluir…" choices of the detail let in.
 */
export function YearCards() {
  const data = useHouseholdData('last12');
  // The bar chosen on the chart (null: the current month).
  const [chosen, setChosen] = useState<string | null>(null);
  if (data === undefined) return null;
  if (data === null) {
    return (
      <section className="home-card home-first" aria-labelledby="home-first-title">
        <h2 id="home-first-title">{copy.year}</h2>
        <p>{copy.firstInvoice}</p>
        <Link to="/app/faturas" className="action-primary">
          {copy.firstInvoiceAction}
        </Link>
      </section>
    );
  }

  const { includes, byType, monthTotals } = data;
  const anyIncluded = data.expenses !== null || data.oneOff !== null;
  const total = data.grandTotalCents;
  const largest = byType[0]?.totalCents ?? 0;
  const chartTitle = copy.chartTitle(anyIncluded);
  const highest = Math.max(1, ...monthTotals.map((month) => month.totalCents));
  const last = monthTotals[monthTotals.length - 1];
  const shown = chartMonth(monthTotals, chosen);
  const first = monthTotals[0];
  const forecast = data.forecastCents === null && !anyIncluded ? null : data.grandForecastCents;

  return (
    <>
      <section className="home-card home-year" aria-labelledby="home-year-title">
        <h2 id="home-year-title">{copy.year}</h2>
        <dl className="home-year-totals">
          <div>
            <dt>{copy.total}</dt>
            <dd>{formatCents(total)}</dd>
          </div>
          {forecast !== null && (
            <div>
              <dt>{copy.forecast}</dt>
              <dd className="home-muted-value">≈ {formatCents(forecast)}</dd>
            </div>
          )}
        </dl>
        <p className="home-small">
          {copy.includesLine(
            includes.withExpenses && data.hasExpenses,
            includes.withOneOff && data.hasOneOff,
          )}
          {(data.hasExpenses || data.hasOneOff) && (
            <>
              {' · '}
              <a href="#detalhe-incluir" aria-label={copy.changeLabel}>
                {copy.change}
              </a>
            </>
          )}
        </p>
        <h3 className="home-types-title">{copy.byType}</h3>
        {/* Phones: one bar split by type. */}
        <div className="home-split" aria-hidden="true">
          {byType.map(({ key, totalCents }) => (
            <span
              key={key}
              style={{
                width: `${total > 0 ? (totalCents / total) * 100 : 0}%`,
                background: typeColor(key),
              }}
            />
          ))}
        </div>
        <ul className="home-types">
          {byType.map(({ key, totalCents }) => (
            <li key={key}>
              <span className="home-type-name">
                <span
                  className="home-type-key"
                  style={{ background: typeColor(key) }}
                  aria-hidden="true"
                />
                {key === 'telecom' ? (
                  <>
                    <span className="home-type-full">{typeLabel(key)}</span>
                    <span className="home-type-short" aria-hidden="true">
                      {t.household.telecomShort}
                    </span>
                  </>
                ) : (
                  typeLabel(key)
                )}
              </span>
              <span className="home-type-value">
                <strong>{formatCents(totalCents)}</strong>{' '}
                <span className="muted">
                  {percent.format(total > 0 ? (totalCents / total) * 100 : 0)} %
                </span>
              </span>
              <span className="home-type-bar" aria-hidden="true">
                <span
                  style={{
                    width: `${largest > 0 ? (totalCents / largest) * 100 : 0}%`,
                    background: typeColor(key),
                  }}
                />
              </span>
            </li>
          ))}
        </ul>
        <Link to="/app/tarifa-social" className="home-card-foot">
          {t.socialTariff.homeLink}
        </Link>
      </section>

      <section className="home-card home-chart" aria-labelledby="home-chart-title">
        <div className="home-card-head">
          <h2 id="home-chart-title">{chartTitle}</h2>
          <span className="home-small">
            {shown &&
              copy.thisMonth(formatMonthShort(`${shown.month}-01`), formatCents(shown.totalCents))}
            {' · '}
            <a href="#detalhe">{copy.detail}</a>
          </span>
        </div>
        <div
          className="home-bars"
          role="group"
          aria-label={
            first && last
              ? copy.chartLabel(chartTitle, formatMonth(first.month), formatMonth(last.month))
              : chartTitle
          }
        >
          {monthTotals.map(({ month, totalCents }) => (
            <button
              key={month}
              type="button"
              className="bar-button home-bar"
              aria-pressed={month === shown?.month}
              aria-label={copy.barLabel(formatMonth(month), formatCents(totalCents))}
              onClick={() => setChosen(month)}
            >
              <span
                className={month === shown?.month ? 'home-bar-fill is-current' : 'home-bar-fill'}
                style={{ height: `${(Math.max(0, totalCents) / highest) * 100}%` }}
              />
              <span className="home-bar-label" aria-hidden="true">
                {formatMonthShort(`${month}-01`).slice(0, 3)}
              </span>
            </button>
          ))}
        </div>
      </section>
    </>
  );
}
