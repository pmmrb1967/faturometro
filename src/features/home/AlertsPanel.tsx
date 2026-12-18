import { useEffect, useRef } from 'react';
import { Link } from 'react-router';
import type { AlertLevel } from '../../domain/alert-level';
import { t } from '../../i18n/pt-PT';
import { dismissAlert, dismissAlerts, today } from '../alerts/refresh';
import { useSession } from '../auth/session-context';
import { backupNow, useAutoBackupState } from '../backup/auto-backup-store';
import { snoozeReminder } from './snooze-store';
import type { HomeStripItem } from './use-strip-items';

const copy = t.home.alerts;
const GROUPS: readonly AlertLevel[] = ['urgent', 'attention', 'info'];

/** Every alert, grouped by level, to open or dismiss: a sheet on phones, a side panel on wider screens. */
export function AlertsPanel({
  open,
  items,
  footer,
  onClose,
}: {
  open: boolean;
  items: readonly HomeStripItem[];
  /** A muted line at the bottom (when the last backup was made). */
  footer?: string;
  onClose: () => void;
}) {
  const { session } = useSession();
  const autoBackup = useAutoBackupState();
  const dialog = useRef<HTMLDialogElement>(null);
  const title = useRef<HTMLHeadingElement>(null);
  /** Position of the dismissed alert's ×: focus goes to the one that takes its place. */
  const refocus = useRef<{ at: number; count: number } | null>(null);

  useEffect(() => {
    const pending = refocus.current;
    // Wait for the list to lose the dismissed alert(s).
    if (pending === null || !dialog.current || items.length >= pending.count) return;
    refocus.current = null;
    const at = pending.at;
    const buttons = dialog.current.querySelectorAll<HTMLButtonElement>('[data-dismiss]');
    (buttons[Math.min(at, buttons.length - 1)] ?? title.current)?.focus();
  }, [items]);

  function dismiss(item: HomeStripItem, button: HTMLButtonElement) {
    if (!session || !dialog.current) return;
    const at = [...dialog.current.querySelectorAll('[data-dismiss]')].indexOf(button);
    refocus.current = { at, count: items.length };
    if (item.alertId) void dismissAlert(session.repos, item.alertId);
    else if (item.snooze) snoozeReminder(item.key, today());
  }

  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    if (open && !element.open) element.showModal();
    if (!open && element.open) element.close();
  }, [open]);

  if (!session) return null;
  const infoIds = items.flatMap((item) =>
    item.level === 'info' && item.alertId ? [item.alertId] : [],
  );

  return (
    <dialog
      ref={dialog}
      className="alerts-panel"
      aria-labelledby="alerts-panel-title"
      onClose={onClose}
    >
      <div className="alerts-panel-head">
        <h2 id="alerts-panel-title" ref={title} tabIndex={-1}>
          {copy.panelTitle(items.length)}
        </h2>
        <button type="button" className="icon-button" aria-label={copy.close} onClick={onClose}>
          ×
        </button>
      </div>
      <div className="alerts-panel-body">
        {items.length === 0 && <p className="muted">{t.alerts.empty}</p>}
        {GROUPS.map((level) => {
          const group = items.filter((item) => item.level === level);
          if (group.length === 0) return null;
          return (
            <section key={level} className={`alerts-group alerts-group--${level}`}>
              <h3>
                <span className="alerts-group-dot" aria-hidden="true" />
                {copy.groups[level]}
              </h3>
              <ul>
                {group.map((item) => (
                  <li key={item.key} className="alerts-row">
                    {item.href ? (
                      <Link to={item.href} className="alerts-row-message" onClick={onClose}>
                        {item.message}
                      </Link>
                    ) : (
                      <span className="alerts-row-message">{item.message}</span>
                    )}
                    {item.action === 'backupNow' && (
                      <button
                        type="button"
                        className="action-secondary action-compact"
                        disabled={autoBackup.running}
                        onClick={() => void backupNow(session)}
                      >
                        {t.backup.auto.now}
                      </button>
                    )}
                    {(item.alertId || item.snooze) && (
                      <button
                        type="button"
                        className="icon-button"
                        aria-label={copy.dismiss}
                        data-dismiss
                        // Alerts are worked out on this device: dismissing one is allowed in a shared profile too.
                        onClick={(event) => dismiss(item, event.currentTarget)}
                      >
                        ×
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
      </div>
      {(infoIds.length > 0 || footer) && (
        <div className="alerts-panel-foot">
          {footer && <p className="muted">{footer}</p>}
          {infoIds.length > 0 && (
            <button
              type="button"
              className="action-secondary action-wide"
              onClick={() => {
                // The button goes away with them: focus the first × left, else the title.
                refocus.current = { at: 0, count: items.length };
                void dismissAlerts(session.repos, infoIds);
              }}
            >
              {copy.dismissInfo}
            </button>
          )}
        </div>
      )}
    </dialog>
  );
}
