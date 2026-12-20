import { useMemo } from 'react';
import { monthOf } from '../../domain/month';
import { yearProgress, type MonthProgress, type SpendingData } from '../../domain/spending';
import type { Income } from '../../domain/types';
import { t } from '../../i18n/pt-PT';
import type { Cents } from '../../lib/money';
import { today } from '../alerts/refresh';
import '../compare/compare.css';
import { useRememberedOrder } from '../month/use-remembered-order';
import { ProgressChart } from './SpendingCharts';
import { YearChart } from './SpendingYearChart';
import { SpendingYearTotals } from './SpendingYearTotals';

const copy = t.spending.year;
const VIEWS = ['month', 'year', 'previousYear'] as const;
type View = (typeof VIEWS)[number];

/**
 * The chart over time: of the month, of its year or of the year before, chosen
 * in three tabs (only the ones with something to show). A month with no chart of
 * its own, one to come or with nothing spent, opens on its year.
 */
export function SpendingTimeline({
  month,
  progress,
  data,
  incomes,
  incomeCents,
  monthTotalCents,
  onMonth,
}: {
  month: string;
  progress: MonthProgress | null;
  data: SpendingData;
  incomes: readonly Income[];
  incomeCents: Cents;
  /** The month's total, forecasts and what is still to pay included. */
  monthTotalCents?: Cents;
  /** Moves the page to another month: here, to look at an older year. */
  onMonth?: (month: string) => void;
}) {
  const [chosen, setView] = useRememberedOrder('faturometro.spending.chart', VIEWS);
  const year = month.slice(0, 4);
  const previousYear = String(Number(year) - 1);
  const yearly = useMemo(() => yearProgress(year, data, incomes, today()), [year, data, incomes]);
  const previousYearly = useMemo(
    () => yearProgress(previousYear, data, incomes, today()),
    [previousYear, data, incomes],
  );

  const views = VIEWS.filter((item) =>
    item === 'month'
      ? progress !== null
      : item === 'year'
        ? yearly !== null
        : previousYearly !== null,
  );
  const view: View | undefined = views.includes(chosen) ? chosen : views[0];
  if (!view) return null;

  const switcher =
    views.length > 1 ? (
      <div className="compare-tabs spending-views" role="tablist" aria-label={copy.viewsLabel}>
        {views.map((item) => (
          <button
            key={item}
            type="button"
            role="tab"
            aria-selected={view === item}
            className="compare-tab"
            onClick={() => setView(item)}
          >
            {item === 'year' ? year : item === 'previousYear' ? previousYear : copy.views.month}
          </button>
        ))}
      </div>
    ) : null;

  if (view !== 'month') {
    const shown = view === 'year' ? year : previousYear;
    const shownProgress = view === 'year' ? yearly : previousYearly;
    if (!shownProgress) return null;
    // An older year is a page of its own: the arrow moves the whole page there,
    // on its December. Only from the year before, which has no tab further back.
    const older = String(Number(shown) - 1);
    const hasOlder =
      view === 'previousYear' && yearProgress(older, data, incomes, today()) !== null;
    return (
      <YearChart
        progress={shownProgress}
        switcher={switcher}
        totals={
          <>
            <SpendingYearTotals year={shown} />
            {onMonth && hasOlder && (
              <div className="spending-years">
                <button
                  type="button"
                  className="action-secondary action-compact"
                  onClick={() => onMonth(`${older}-12`)}
                >
                  {copy.otherYear.previous(older)}
                </button>
              </div>
            )}
          </>
        }
      />
    );
  }
  if (!progress) return null;
  return (
    <ProgressChart
      month={month}
      progress={progress}
      incomeCents={incomeCents}
      {...(monthTotalCents !== undefined ? { monthTotalCents } : {})}
      past={month < monthOf(today())}
      switcher={switcher}
    />
  );
}
