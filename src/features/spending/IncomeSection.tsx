import { useState, type ReactNode } from 'react';
import { GroupBlock } from '../../components/GroupBlock';
import { useReadOnly } from '../share/read-only';
import { INCOME_KINDS, incomeMonth } from '../../domain/income';
import { addMonthsTo, expenseActive, expenseAmount } from '../../domain/month';
import type { Income } from '../../domain/types';
import { t } from '../../i18n/pt-PT';
import { formatMonth } from '../../lib/dates';
import { formatCents } from '../../lib/money';
import { useSession } from '../auth/session-context';
import { frequencyOf } from '../month/frequency';
import { IncomeForm, type SavedIncome } from './IncomeForm';
import { IncomeHelp } from './SpendingHelp';

const copy = t.spending.income;

function nameOf(income: Income): string {
  return income.name || copy.kinds[income.kind];
}

/**
 * What comes in: the incomes of the month, and adding, changing or stopping one.
 * Inside a block that already opens and closes, the list is shown as it is.
 */
/** A loss on the stock market says so, not only by a minus sign. */
function amountText(cents: number): string {
  return cents < 0 ? copy.lossLabel(formatCents(-cents)) : formatCents(cents);
}

export function IncomeSection({
  month,
  incomes,
  onMonth,
  flat = false,
  found,
  adding,
  onAdding,
}: {
  month: string;
  incomes: readonly Income[];
  onMonth: (month: string) => void;
  flat?: boolean;
  /** Line chosen in the search results (`income-<id>-<month>`): highlighted. */
  found?: string;
  /** The new income's form, open or not, when the page decides it (the card above). */
  adding?: boolean;
  onAdding?: (adding: boolean) => void;
}) {
  const { session } = useSession();
  const readOnly = useReadOnly();
  const [ownEditing, setOwnEditing] = useState<string | null>(null);
  const editing = adding ? 'new' : ownEditing === 'new' && onAdding ? null : ownEditing;
  function setEditing(next: string | null) {
    onAdding?.(next === 'new');
    setOwnEditing(next);
  }
  const [open, setOpen] = useState(false);
  const [shownMonth, setShownMonth] = useState(month);
  if (month !== shownMonth) {
    setShownMonth(month);
    // The page closes its own form (`adding`) when the month changes.
    setOwnEditing(null);
  }
  if (!session) return null;
  const repos = session.repos;

  // Between their first and last month (coming in this month or not).
  const active = incomes
    .filter((income) => expenseActive(income, month))
    .sort(
      (a, b) =>
        INCOME_KINDS.indexOf(a.kind) - INCOME_KINDS.indexOf(b.kind) ||
        nameOf(a).localeCompare(nameOf(b), 'pt'),
    );

  async function save(income: SavedIncome | null) {
    setEditing(null);
    if (!income) return;
    await repos.incomes.put(income);
    setOpen(true);
    // Shown where it landed.
    if (!expenseActive(income, month)) onMonth(income.startMonth);
  }

  return (
    <section className="spending-income" aria-label={copy.title}>
      {editing === 'new' ? (
        <IncomeForm month={month} onDone={save} />
      ) : readOnly ? null : (
        <p>
          <button type="button" className="action-primary" onClick={() => setEditing('new')}>
            {copy.add}
          </button>
        </p>
      )}
      <IncomeHelp />
      {active.length === 0 && (
        <p className="muted">{incomes.length === 0 ? copy.empty : copy.emptyMonth}</p>
      )}
      {active.length > 0 && (
        <Listed
          flat={flat}
          title={copy.listTitle}
          summary={copy.listSummary(
            active.length,
            formatCents(incomeMonth(month, active).totalCents),
          )}
          open={open}
          onToggle={setOpen}
        >
          <ul className="list">
            {active.map((income) =>
              editing === income.id ? (
                <li key={income.id}>
                  <IncomeForm initial={income} month={month} onDone={save} />
                </li>
              ) : (
                <li
                  key={income.id}
                  className={`list-item month-expense${found === `income-${income.id}-${month}` ? ' is-found' : ''}`}
                >
                  <strong>{nameOf(income)}</strong>
                  <span className="meta">
                    {[
                      income.name ? copy.kinds[income.kind] : undefined,
                      amountText(expenseAmount(income, month)),
                      frequencyOf(income),
                      copy.day(income.dueDay),
                      income.oneOff
                        ? copy.inMonth(formatMonth(income.startMonth))
                        : income.endMonth
                          ? copy.between(
                              formatMonth(income.startMonth),
                              formatMonth(income.endMonth),
                            )
                          : copy.since(formatMonth(income.startMonth)),
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </span>
                  <IncomeActions
                    income={income}
                    month={month}
                    onEdit={() => setEditing(income.id)}
                  />
                </li>
              ),
            )}
          </ul>
        </Listed>
      )}
    </section>
  );
}

/** The list in its own block, or as it is when the page's block already holds it. */
function Listed({
  flat,
  children,
  ...block
}: {
  flat: boolean;
  title: string;
  summary: string;
  open: boolean;
  onToggle: (open: boolean) => void;
  children: ReactNode;
}) {
  return flat ? <>{children}</> : <GroupBlock {...block}>{children}</GroupBlock>;
}

/** Change, stop or delete an income; deleting asks first. */
function IncomeActions({
  income,
  month,
  onEdit,
}: {
  income: Income;
  month: string;
  onEdit: () => void;
}) {
  const { session } = useSession();
  const readOnly = useReadOnly();
  const [confirming, setConfirming] = useState(false);
  if (!session || readOnly) return null;
  const repos = session.repos;
  const name = nameOf(income);

  async function stop() {
    const endMonth = addMonthsTo(month, -1);
    if (endMonth < income.startMonth) setConfirming(true);
    else await repos.incomes.put({ ...income, endMonth });
  }

  if (confirming) {
    return (
      <div className="month-confirm" role="alert">
        <p>{copy.confirmRemove(name)}</p>
        <div className="month-actions">
          <button
            type="button"
            className="action-secondary danger"
            onClick={() => void repos.incomes.remove(income.id)}
          >
            {copy.confirm}
          </button>
          <button type="button" className="action-secondary" onClick={() => setConfirming(false)}>
            {copy.cancel}
          </button>
        </div>
      </div>
    );
  }
  return (
    <div className="month-actions">
      <button type="button" className="action-secondary" onClick={onEdit}>
        {copy.edit}
      </button>
      {!income.oneOff && (
        <button
          type="button"
          className="action-secondary"
          aria-label={copy.stopLabel(name, formatMonth(month))}
          onClick={() => void stop()}
        >
          {copy.stop}
        </button>
      )}
      <button
        type="button"
        className="action-secondary danger"
        aria-label={`${copy.remove}: ${name}`}
        onClick={() => setConfirming(true)}
      >
        {copy.remove}
      </button>
    </div>
  );
}
