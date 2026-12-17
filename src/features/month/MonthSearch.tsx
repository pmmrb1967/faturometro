import { useMemo } from 'react';
import { SelectField } from '../../components/Field';
import { categoryOrder } from '../../domain/categories';
import {
  filterEntries,
  NO_SEARCH,
  searchIdle,
  searchYears,
  type SearchEntry,
  type SearchFilters,
  type SearchType,
} from '../../domain/search';
import type { CategoryId } from '../../domain/types';
import { t } from '../../i18n/pt-PT';
import { formatIsoDate, formatMonth } from '../../lib/dates';
import { formatCents, sumCents } from '../../lib/money';
import { today } from '../alerts/refresh';
import { categoryName, useCustomCategories } from '../categories/use-categories';
import './month-search.css';

const copy = t.month.search;

/** The search field and, when opened, its filters (category, type, period). */
export function MonthSearchBar({
  filters,
  onChange,
  filtersOpen,
  onFiltersOpen,
  entries,
}: {
  filters: SearchFilters;
  onChange: (filters: SearchFilters) => void;
  filtersOpen: boolean;
  onFiltersOpen: (open: boolean) => void;
  entries: SearchEntry[] | undefined;
}) {
  const custom = useCustomCategories() ?? [];
  const years = useMemo(() => (entries ? searchYears(entries) : []), [entries]);
  const set = (change: Partial<SearchFilters>) => onChange({ ...filters, ...change });
  return (
    <div className="month-search">
      <div className="month-search-row">
        <input
          type="search"
          className="month-search-input"
          aria-label={copy.label}
          placeholder={copy.placeholder}
          value={filters.text}
          onChange={(event) => set({ text: event.target.value })}
        />
        {!searchIdle(filters) && (
          <button
            type="button"
            className="action-secondary action-compact"
            aria-label={copy.clear}
            title={copy.clear}
            onClick={() => onChange(NO_SEARCH)}
          >
            ×
          </button>
        )}
        <button
          type="button"
          className="action-secondary action-compact"
          aria-expanded={filtersOpen}
          aria-controls="month-search-filters"
          onClick={() => onFiltersOpen(!filtersOpen)}
        >
          {copy.filters}
        </button>
      </div>
      {filtersOpen && (
        <div className="month-search-filters" id="month-search-filters">
          <SelectField
            id="month-search-category"
            label={copy.category}
            value={filters.category}
            onChange={(event) => set({ category: event.target.value as CategoryId | 'all' })}
          >
            <option value="all">{copy.allCategories}</option>
            {categoryOrder(custom).map((category) => (
              <option key={category} value={category}>
                {categoryName(category, custom)}
              </option>
            ))}
          </SelectField>
          <SelectField
            id="month-search-type"
            label={copy.type}
            value={filters.type}
            onChange={(event) => set({ type: event.target.value as SearchType })}
          >
            {(['all', 'expense', 'income'] as const).map((type) => (
              <option key={type} value={type}>
                {copy.types[type]}
              </option>
            ))}
          </SelectField>
          <SelectField
            id="month-search-period"
            label={copy.period}
            value={filters.period}
            onChange={(event) => set({ period: event.target.value })}
          >
            <option value="all">{copy.periods.all}</option>
            <option value="last12">{copy.periods.last12}</option>
            {years.map((year) => (
              <option key={year} value={year}>
                {year}
              </option>
            ))}
          </SelectField>
        </div>
      )}
    </div>
  );
}

/** What the search found, by month, with its totals; a month opens on the page. */
export function MonthSearchResults({
  filters,
  entries,
  onOpen,
}: {
  filters: SearchFilters;
  entries: SearchEntry[] | undefined;
  /** A month, or one of its lines (the entry's key) to highlight there. */
  onOpen: (month: string, key?: string) => void;
}) {
  const result = useMemo(
    () => (entries ? filterEntries(entries, filters, today()) : null),
    [entries, filters],
  );
  if (!result) return <p role="status">{copy.loading}</p>;
  return (
    <section className="month-search-results" aria-label={copy.label}>
      <p className="month-search-summary" role="status">
        {result.count === 0
          ? copy.none
          : copy.summary(
              result.count,
              result.expenses > 0 ? formatCents(result.expenseCents) : null,
              result.incomes > 0 ? formatCents(result.incomeCents) : null,
            )}
      </p>
      {result.groups.map((group) => {
        const name = formatMonth(group.month);
        const expenses = group.entries.filter((entry) => entry.kind !== 'income');
        const incomes = group.entries.filter((entry) => entry.kind === 'income');
        const total = (entries: SearchEntry[]) =>
          formatCents(sumCents(entries.map((entry) => entry.amountCents)));
        return (
          <div key={group.month} className="month-search-group">
            <div className="month-search-head">
              <div>
                <h3>{name}</h3>
                <p className="muted">
                  {copy.groupTotal(
                    expenses.length > 0 ? total(expenses) : null,
                    incomes.length > 0 ? total(incomes) : null,
                  )}
                </p>
              </div>
              <button
                type="button"
                className="action-secondary action-compact"
                aria-label={copy.openMonthOf(name)}
                onClick={() => onOpen(group.month)}
              >
                {copy.openMonth}
              </button>
            </div>
            <ul className="list">
              {group.entries.map((entry) => (
                <li
                  key={entry.key}
                  className={`list-item month-search-item${entry.kind === 'income' ? ' is-income' : ''}`}
                >
                  <strong>
                    <button
                      type="button"
                      className="link-button"
                      title={copy.showInMonth}
                      onClick={() => onOpen(entry.month, entry.key)}
                    >
                      {entry.name}
                    </button>
                  </strong>
                  <span className="amount">
                    {entry.kind === 'income' ? '+' : ''}
                    {formatCents(entry.amountCents)}
                  </span>
                  <span className="meta">
                    {[
                      formatIsoDate(entry.date),
                      copy.kinds[entry.kind],
                      entry.detail !== entry.name ? entry.detail : undefined,
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        );
      })}
    </section>
  );
}
