import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { Link } from 'react-router';
import { HelpMore } from '../../components/HelpMore';
import { HOUSEHOLD_PERIODS, type HouseholdPeriod } from '../../domain/household';
import { t } from '../../i18n/pt-PT';
import { formatMonth, formatMonthShort } from '../../lib/dates';
import { formatCents } from '../../lib/money';
import { today } from '../alerts/refresh';
import { useSession } from '../auth/session-context';
import { totalSwitchSavings } from '../contracts/switch-view';
import { useHouseholdIncludes } from '../household/includes-store';
import { useHouseholdData, type HouseholdType } from '../household/use-household-data';
import { useRememberedOrder } from '../month/use-remembered-order';
import { chartColumns, typesIn } from './chart-columns';
import { chartMonth } from './chart-month';
import { useHomeLists } from './home-lists';
// The period tabs (`.compare-tabs`) and the table (`.chart-table`) are styled there.
import '../compare/compare.css';
import '../../components/chart.css';

const copy = t.home.cards;
const household = t.household;
const percent = new Intl.NumberFormat('pt-PT', { maximumFractionDigits: 0 });

function typeLabel(key: HouseholdType): string {
  if (key === 'expenses') return household.expensesSeries;
  if (key === 'oneOff') return household.oneOffSeries;
  return t.sectors[key];
}

/** The chart palette token of a type (`--series-one-off` for the one-off expenses). */
const typeColor = (key: HouseholdType) => `var(--series-${key === 'oneOff' ? 'one-off' : key})`;

/** The year a period shows, and the one it is compared with. */
function periodYears(period: HouseholdPeriod, date: string) {
  const year = Number(date.slice(0, 4));
  const shown = period === 'lastYear' ? year - 1 : year;
  return { shown: String(shown), before: String(shown - 1) };
}

/**
 * The household on Início, over the period chosen on the chart (the last 12
 * months, this year or the last): the total and estimate, by type, and each
 * month's column split by type. The "Incluir…" choices open under "mudar".
 */
export function YearCards() {
  const { session } = useSession();
  const lists = useHomeLists();
  const [chosenPeriod, setPeriod] = useRememberedOrder(
    'faturometro.household.period',
    HOUSEHOLD_PERIODS,
  );
  // Without invoices from last year, there is no "last year" to show.
  const firstInvoice = lists?.invoices.map((invoice) => invoice.issueDate).sort()[0];
  const lastYear = String(Number(today().slice(0, 4)) - 1);
  const periods = HOUSEHOLD_PERIODS.filter(
    (item) =>
      item !== 'lastYear' || (firstInvoice !== undefined && firstInvoice <= `${lastYear}-12-31`),
  );
  const period: HouseholdPeriod = periods.includes(chosenPeriod) ? chosenPeriod : 'last12';
  const data = useHouseholdData(period);
  const [, setIncludes] = useHouseholdIncludes();
  const switchSavingCents = useLiveQuery(
    async () => (session ? totalSwitchSavings(session.repos) : null),
    [session],
  );
  // The column chosen on the chart (null: the period's last month).
  const [chosen, setChosen] = useState<string | null>(null);
  const [changing, setChanging] = useState(false);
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

  const { includes, byType } = data;
  const anyIncluded = data.expenses !== null || data.oneOff !== null;
  const total = data.grandTotalCents;
  const largest = byType[0]?.totalCents ?? 0;
  const years = periodYears(period, today());
  const chartTitle = copy.chartTitle(anyIncluded);
  const columns = chartColumns(data.months, data.expenses, data.oneOff);
  const types = typesIn(columns);
  const highest = Math.max(1, ...columns.map((column) => column.totalCents));
  const shown = chartMonth(columns, chosen);
  const first = columns[0];
  const last = columns[columns.length - 1];
  const forecast = data.forecastCents === null && !anyIncluded ? null : data.grandForecastCents;
  const previous = data.previousTotalCents;
  const difference = previous === undefined ? 0 : data.totalCents - previous;
  const against = household.against[period](years.before);
  const named = household.extrasNamed(data.expenses !== null, data.oneOff !== null);

  return (
    <>
      <section className="home-card home-year" aria-labelledby="home-year-title">
        <h2 id="home-year-title">{copy.periodTitle[period](years.shown)}</h2>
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
              <button
                type="button"
                className="link-button"
                aria-expanded={changing}
                aria-controls="home-includes"
                aria-label={copy.changeLabel}
                onClick={() => setChanging((open) => !open)}
              >
                {copy.change}
              </button>
            </>
          )}
        </p>
        {changing && (
          <div id="home-includes" className="home-includes">
            {data.hasExpenses && (
              <label>
                <input
                  type="checkbox"
                  checked={includes.withExpenses}
                  onChange={(event) => setIncludes({ withExpenses: event.target.checked })}
                />
                {household.withExpenses}
              </label>
            )}
            {data.hasOneOff && (
              <label>
                <input
                  type="checkbox"
                  checked={includes.withOneOff}
                  onChange={(event) => setIncludes({ withOneOff: event.target.checked })}
                />
                {household.withOneOff}
              </label>
            )}
          </div>
        )}
        {previous !== undefined && (
          <p className="home-small">
            {difference === 0 || previous === 0
              ? household.same(against)
              : household.previous(
                  formatCents(Math.abs(difference)),
                  percent.format((Math.abs(difference) / previous) * 100),
                  difference > 0,
                  against,
                )}
            {anyIncluded && ` ${household.previousInvoicesOnly(named)}`}
          </p>
        )}
        {!!switchSavingCents && (
          <p className="home-small">
            {switchSavingCents > 0
              ? household.switchSaving(formatCents(switchSavingCents))
              : household.switchCost(formatCents(-switchSavingCents))}
          </p>
        )}
        <h3 className="home-types-title">{copy.byType}</h3>
        {/* Phones: one bar split by type. */}
        <div className="home-split" aria-hidden="true">
          {byType.map(({ key, totalCents }) => (
            <span
              key={key}
              style={{
                width: `${total > 0 ? (Math.max(0, totalCents) / total) * 100 : 0}%`,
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
                      {household.telecomShort}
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
                    width: `${largest > 0 ? (Math.max(0, totalCents) / largest) * 100 : 0}%`,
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
        <div className="home-chart-head">
          <h2 id="home-chart-title">{chartTitle}</h2>
          {periods.length > 1 && (
            <div
              className="compare-tabs home-periods"
              role="tablist"
              aria-label={household.periodsLabel}
            >
              {periods.map((item) => (
                <button
                  key={item}
                  type="button"
                  role="tab"
                  aria-selected={period === item}
                  className="compare-tab"
                  onClick={() => {
                    setPeriod(item);
                    setChosen(null);
                  }}
                >
                  {household.periods[item](periodYears(item, today()).shown)}
                </button>
              ))}
            </div>
          )}
          {shown && (
            <p className="home-small home-chart-month" aria-live="polite">
              {copy.thisMonth(formatMonth(shown.month))}
              <strong>{formatCents(shown.totalCents)}</strong>
            </p>
          )}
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
          {columns.map(({ month, totalCents, parts }) => {
            const isShown = month === shown?.month;
            return (
              <button
                key={month}
                type="button"
                className={isShown ? 'bar-button home-bar is-current' : 'bar-button home-bar'}
                aria-pressed={isShown}
                aria-label={copy.barLabel(formatMonth(month), formatCents(totalCents))}
                onClick={() => setChosen(month)}
              >
                <span
                  className="home-bar-fill"
                  style={{ height: `${(Math.max(0, totalCents) / highest) * 100}%` }}
                >
                  {parts.map(({ type, cents }) => (
                    <span
                      key={type}
                      style={{
                        height: `${totalCents > 0 ? (cents / totalCents) * 100 : 0}%`,
                        background: typeColor(type),
                      }}
                    />
                  ))}
                </span>
                <span className="home-bar-label" aria-hidden="true">
                  {formatMonthShort(`${month}-01`).slice(0, 3)}
                </span>
              </button>
            );
          })}
        </div>
        {shown && (
          <ul className="home-chart-legend" aria-label={copy.legendLabel(formatMonth(shown.month))}>
            {shown.parts.map(({ type, cents }) => (
              <li key={type}>
                <i style={{ background: typeColor(type) }} aria-hidden="true" />
                {typeLabel(type)} <strong>{formatCents(cents)}</strong>
              </li>
            ))}
          </ul>
        )}
        <details className="chart-table">
          <summary>{t.contracts.charts.table}</summary>
          <table>
            <caption>{chartTitle}</caption>
            <thead>
              <tr>
                <th scope="col">{household.month}</th>
                {types.map((type) => (
                  <th key={type} scope="col">
                    {type === 'telecom' ? (
                      <abbr title={typeLabel(type)}>{household.telecomShort}</abbr>
                    ) : (
                      typeLabel(type)
                    )}
                  </th>
                ))}
                <th scope="col">{copy.total}</th>
              </tr>
            </thead>
            <tbody>
              {columns.map(({ month, totalCents, parts }) => (
                <tr key={month}>
                  <th scope="row">{formatMonthShort(`${month}-01`)}</th>
                  {types.map((type) => {
                    const part = parts.find((item) => item.type === type);
                    return <td key={type}>{part ? formatCents(part.cents) : '—'}</td>;
                  })}
                  <td>{formatCents(totalCents)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </details>
        <HelpMore className="home-chart-help">
          <p>
            {household.forecastNote}
            {data.expenses && ` ${household.expensesNote}`}
            {data.oneOff && ` ${household.oneOffNote}`}
          </p>
        </HelpMore>
      </section>
    </>
  );
}
