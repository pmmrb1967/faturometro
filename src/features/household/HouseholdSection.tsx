import { useLiveQuery } from 'dexie-react-hooks';
import { BarChart, type Bar, type Series } from '../../components/BarChart';
import type { Sector } from '../../domain/types';
import { HOUSEHOLD_PERIODS, type HouseholdPeriod } from '../../domain/household';
import { t } from '../../i18n/pt-PT';
import { formatMonthShort } from '../../lib/dates';
import { formatCents } from '../../lib/money';
import { today } from '../alerts/refresh';
import { useSession } from '../auth/session-context';
import { totalSwitchSavings } from '../contracts/switch-view';
import { useHomeLists } from '../home/home-lists';
import { useRememberedOrder } from '../month/use-remembered-order';
import { useHouseholdIncludes } from './includes-store';
import { useHouseholdData } from './use-household-data';
// The period tabs (`.compare-tabs`) are styled there.
import '../compare/compare.css';
import './household.css';

const copy = t.household;
/** Bottom to top in each month's bar. */
const SECTOR_ORDER: Sector[] = [
  'electricity',
  'gas',
  'water',
  'telecom',
  'insurance',
  'transport',
  'other',
];
const EXPENSES = 'expenses';
const ONE_OFF = 'oneOff';
const euros = new Intl.NumberFormat('pt-PT', { maximumFractionDigits: 0 });
const percent = new Intl.NumberFormat('pt-PT', { maximumFractionDigits: 0 });
/** The year a period shows, and the one it is compared with. */
function periodYears(period: HouseholdPeriod, date: string) {
  const year = Number(date.slice(0, 4));
  const shown = period === 'lastYear' ? year - 1 : year;
  return { shown: String(shown), before: String(shown - 1) };
}

/** The household's last 12 months, this year or the one before, and an estimate of the next 12 (Início). */
export function HouseholdSection() {
  const { session } = useSession();
  const [chosen, setPeriod] = useRememberedOrder('faturometro.household.period', HOUSEHOLD_PERIODS);
  const lists = useHomeLists();
  // Without invoices from last year, there is no "last year" to show.
  const firstInvoice = lists?.invoices.map((invoice) => invoice.issueDate).sort()[0];
  // Only the detail shows what changing supplier saved; worked out here, not for the cards.
  const switchSavingCents = useLiveQuery(
    async () => (session ? totalSwitchSavings(session.repos) : null),
    [session],
  );
  const lastYear = String(Number(today().slice(0, 4)) - 1);
  const periods = HOUSEHOLD_PERIODS.filter(
    (item) =>
      item !== 'lastYear' || (firstInvoice !== undefined && firstInvoice <= `${lastYear}-12-31`),
  );
  const period: HouseholdPeriod = periods.includes(chosen) ? chosen : 'last12';
  const [includes, setIncludes] = useHouseholdIncludes();
  const summary = useHouseholdData(period);
  if (!summary) return null;

  const years = periodYears(period, today());
  const against = copy.against[period](years.before);

  const { hasExpenses, hasOneOff, expenses, oneOff } = summary;
  const anyExtra = expenses !== null || oneOff !== null;
  const extras = copy.extras(expenses !== null, oneOff !== null);
  const named = copy.extrasNamed(expenses !== null, oneOff !== null);
  const grandTotal = summary.grandTotalCents;

  const bars: Bar[] = summary.months.map(({ month, totalCents, bySector }, index) => {
    const label = formatMonthShort(`${month}-01`);
    const extra = expenses?.months[index]?.totalCents ?? 0;
    const once = oneOff?.months[index]?.totalCents ?? 0;
    return {
      key: month,
      label,
      title: anyExtra ? copy.monthTitleWithExpenses(label, extras) : copy.monthTitle(label),
      value: (totalCents + extra + once) / 100,
      display: formatCents(totalCents + extra + once),
      parts: [
        ...SECTOR_ORDER.map((sector) => ({
          series: sector,
          value: (bySector[sector] ?? 0) / 100,
          display: formatCents(bySector[sector] ?? 0),
        })),
        ...(expenses
          ? [{ series: EXPENSES, value: extra / 100, display: formatCents(extra) }]
          : []),
        ...(oneOff ? [{ series: ONE_OFF, value: once / 100, display: formatCents(once) }] : []),
      ],
    };
  });
  const series: Series[] = [
    ...SECTOR_ORDER.map((sector) => ({
      key: sector,
      label: t.sectors[sector],
      ...(sector === 'telecom' && { short: copy.telecomShort }),
      color: `var(--series-${sector})`,
    })),
    ...(expenses
      ? [{ key: EXPENSES, label: copy.expensesSeries, color: 'var(--series-expenses)' }]
      : []),
    ...(oneOff ? [{ key: ONE_OFF, label: copy.oneOffSeries, color: 'var(--series-one-off)' }] : []),
  ];
  const bySector = summary.byType.map(({ key, totalCents }) => ({
    key,
    label:
      key === EXPENSES ? copy.expensesSeries : key === ONE_OFF ? copy.oneOffSeries : t.sectors[key],
    totalCents,
  }));
  const previous = summary.previousTotalCents;
  const difference = previous === undefined ? 0 : summary.totalCents - previous;

  return (
    <section id="detalhe" aria-labelledby="household-title">
      <h2 id="household-title" className="section-title">
        {copy.title[period](years.shown)}
      </h2>
      <div className="compare-tabs household-periods" role="tablist" aria-label={copy.periodsLabel}>
        {periods.map((item) => (
          <button
            key={item}
            type="button"
            role="tab"
            aria-selected={period === item}
            className="compare-tab"
            onClick={() => setPeriod(item)}
          >
            {copy.periods[item](periodYears(item, today()).shown)}
          </button>
        ))}
      </div>
      {/* Início's "mudar" link scrolls here. */}
      <div id="detalhe-incluir">
        {hasExpenses && (
          <label className="household-toggle">
            <input
              type="checkbox"
              checked={includes.withExpenses}
              onChange={(event) => setIncludes({ withExpenses: event.target.checked })}
            />
            {copy.withExpenses}
          </label>
        )}
        {hasOneOff && (
          <label className="household-toggle">
            <input
              type="checkbox"
              checked={includes.withOneOff}
              onChange={(event) => setIncludes({ withOneOff: event.target.checked })}
            />
            {copy.withOneOff}
          </label>
        )}
      </div>
      <dl className="facts household-facts">
        <div>
          <dt>{anyExtra ? copy.invoicesTotal : copy.total}</dt>
          <dd>{formatCents(summary.totalCents)}</dd>
        </div>
        {anyExtra && (
          <div>
            <dt>{copy.totalWithExpenses(named)}</dt>
            <dd>{formatCents(grandTotal)}</dd>
          </div>
        )}
        {summary.forecastCents !== null && (
          <div>
            <dt>{copy.forecast}</dt>
            <dd>{formatCents(summary.forecastCents)}</dd>
          </div>
        )}
        {anyExtra && (
          <div>
            <dt>{copy.forecastWithExpenses(named)}</dt>
            <dd>{formatCents(summary.grandForecastCents)}</dd>
          </div>
        )}
      </dl>
      {previous !== undefined && (
        <p className="muted">
          {difference === 0 || previous === 0
            ? copy.same(against)
            : copy.previous(
                formatCents(Math.abs(difference)),
                percent.format((Math.abs(difference) / previous) * 100),
                difference > 0,
                against,
              )}
          {anyExtra && ` ${copy.previousInvoicesOnly(named)}`}
        </p>
      )}

      {!!switchSavingCents && (
        <p>
          <strong>
            {switchSavingCents > 0
              ? copy.switchSaving(formatCents(switchSavingCents))
              : copy.switchCost(formatCents(-switchSavingCents))}
          </strong>
        </p>
      )}

      {bySector.length > 1 && (
        <>
          <h3>{copy.bySector}</h3>
          <dl className="facts household-facts">
            {bySector.map(({ key, label, totalCents }) => (
              <div key={key}>
                <dt>{label}</dt>
                <dd>
                  {copy.share(
                    formatCents(totalCents),
                    percent.format(grandTotal > 0 ? (totalCents / grandTotal) * 100 : 0),
                  )}
                </dd>
              </div>
            ))}
          </dl>
        </>
      )}

      <BarChart
        title={anyExtra ? copy.chartWithExpenses(extras) : copy.chart}
        bars={bars}
        formatTick={(value) => `${euros.format(value)} €`}
        tableLabel={t.contracts.charts.table}
        columnLabel={copy.month}
        valueLabel={copy.value}
        series={series}
      />
      <p className="muted">
        {copy.forecastNote}
        {expenses && ` ${copy.expensesNote}`}
        {oneOff && ` ${copy.oneOffNote}`}
      </p>
    </section>
  );
}
