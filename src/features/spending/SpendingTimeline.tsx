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
const VIEWS = ['month', 'year'] as const;

/**
 * The chart over time, of the month or of the year. A month with no chart of its own, one
 * to come or with nothing spent, shows its year, with no choice to make.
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
  /** Moves the page to another month: here, to look at another year. */
  onMonth?: (month: string) => void;
}) {
  const [view, setView] = useRememberedOrder('faturometro.spending.chart', VIEWS);
  const year = month.slice(0, 4);
  const yearly = useMemo(() => yearProgress(year, data, incomes, today()), [year, data, incomes]);

  const switcher =
    progress && yearly ? (
      <div className="compare-tabs spending-views" role="tablist" aria-label={copy.viewsLabel}>
        {VIEWS.map((item) => (
          <button
            key={item}
            type="button"
            role="tab"
            aria-selected={view === item}
            className="compare-tab"
            onClick={() => setView(item)}
          >
            {item === 'year' ? year : copy.views[item]}
          </button>
        ))}
      </div>
    ) : null;

  if (yearly && (!progress || view === 'year')) {
    const thisYear = today().slice(0, 4);
    const previousYear = String(Number(year) - 1);
    const nextYear = String(Number(year) + 1);
    // The other year opens on its last month: December, or this month for the current year.
    const lastMonthOf = (shown: string) => (shown === thisYear ? monthOf(today()) : `${shown}-12`);
    // A year with nothing recorded, in it or the one before, has no chart to go to.
    const hasPrevious = yearProgress(previousYear, data, incomes, today()) !== null;
    const years =
      onMonth && (hasPrevious || nextYear <= thisYear) ? (
        <div className="spending-years">
          {hasPrevious && (
            <button
              type="button"
              className="action-secondary action-compact"
              onClick={() => onMonth(lastMonthOf(previousYear))}
            >
              {copy.otherYear.previous(previousYear)}
            </button>
          )}
          {nextYear <= thisYear && (
            <button
              type="button"
              className="action-secondary action-compact"
              onClick={() => onMonth(lastMonthOf(nextYear))}
            >
              {copy.otherYear.next(nextYear)}
            </button>
          )}
        </div>
      ) : null;
    return (
      <YearChart
        progress={yearly}
        switcher={switcher}
        totals={
          <>
            <SpendingYearTotals year={year} />
            {years}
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
