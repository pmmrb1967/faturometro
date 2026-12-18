import type { FocusEvent } from 'react';
import { Link } from 'react-router';
import { stripState } from '../../domain/alert-level';
import { t } from '../../i18n/pt-PT';
import { stripText } from './strip-text';
import { useRotation } from './use-rotation';
import type { HomeStripItem } from './use-strip-items';

const copy = t.home.alerts;
const ROTATE_MS = 6000;

/**
 * The alerts of Início in one line, coloured by the most pressing one: it
 * moves through the urgent and attention alerts and opens the full list.
 */
export function AlertsStrip({
  items,
  onOpen,
}: {
  items: readonly HomeStripItem[];
  onOpen: () => void;
}) {
  const state = stripState(items);
  const rotation = useRotation(state.rotating.length, ROTATE_MS);
  const current = state.rotating[rotation.index];
  const { summary, message, compact, label } = stripText(state, current);
  const total = items.length;
  const icon = state.level === 'ok' ? '✓' : '!';
  const holdOn = () => rotation.hold(true);
  const holdOff = () => rotation.hold(false);
  // Only keyboard focus holds it: focus put back on the bar after a tap (closing the list) does not.
  const focusIn = (event: FocusEvent<HTMLElement>) => {
    if (event.target.matches(':focus-visible')) holdOn();
  };

  return (
    <section
      className={`alerts-strip alerts-strip--${state.level}`}
      aria-label={copy.stripRegion}
      onPointerEnter={holdOn}
      onPointerLeave={holdOff}
      onFocus={focusIn}
      onBlur={holdOff}
    >
      {/* Phones: the whole strip is one button that opens the list. */}
      <button
        type="button"
        className="alerts-strip-compact"
        aria-label={copy.stripLabel(label)}
        onClick={onOpen}
      >
        <span className="alerts-strip-icon" aria-hidden="true">
          {icon}
        </span>
        <span className="alerts-strip-message">{compact}</span>
        {total > 0 && (
          <span className="alerts-strip-count" aria-hidden="true">
            {total} ▾
          </span>
        )}
      </button>

      {/* Always in the page, so screen readers announce what the arrows bring; silent while it rotates by itself. */}
      <span className="visually-hidden" aria-live="polite">
        {rotation.manual ? message : ''}
      </span>

      <div className="alerts-strip-wide">
        <span className="alerts-strip-icon" aria-hidden="true">
          {icon}
        </span>
        <strong className="alerts-strip-summary">{summary}</strong>
        <span className="alerts-strip-message">
          {current?.href ? (
            <Link to={current.href} className="alerts-strip-link">
              {message}
            </Link>
          ) : (
            message
          )}
        </span>
        {state.rotating.length > 1 && (
          <>
            <span className="alerts-strip-position">
              {copy.position(rotation.index + 1, state.rotating.length)}
            </span>
            <button
              type="button"
              className="icon-button"
              aria-label={copy.previous}
              onClick={() => rotation.go(-1)}
            >
              ‹
            </button>
            {rotation.canPause && (
              <button
                type="button"
                className="icon-button"
                aria-label={copy.pause}
                aria-pressed={rotation.paused}
                onClick={() => rotation.setPaused(!rotation.paused)}
              >
                {rotation.paused ? '▶' : 'II'}
              </button>
            )}
            <button
              type="button"
              className="icon-button"
              aria-label={copy.next}
              onClick={() => rotation.go(1)}
            >
              ›
            </button>
          </>
        )}
        {total > 0 && (
          <button
            type="button"
            className="action-secondary action-compact on-color"
            onClick={onOpen}
          >
            {copy.openAll(total)}
          </button>
        )}
      </div>
    </section>
  );
}
