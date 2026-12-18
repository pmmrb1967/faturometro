import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect } from 'react';
import comEscolhaData from '../../data/comescolha.json';
import {
  alertLevel,
  sortStripItems,
  type StripItem,
  alertDeadline,
} from '../../domain/alert-level';
import { checkIsStale, comEscolhaConfigSchema } from '../../domain/comescolha';
import { t } from '../../i18n/pt-PT';
import { formatIsoDate } from '../../lib/dates';
import { adminContributions, isAdmin } from '../../sync/admin-link';
import { alertHref } from '../alerts/alert-href';
import { refreshAlerts, today } from '../alerts/refresh';
import { useSession } from '../auth/session-context';
import { useAutoBackupState } from '../backup/auto-backup-store';
import { BACKUP_ANCHOR } from '../backup/backup';
import { useBackupStatus } from '../backup/use-backup-status';
import { useReadOnly } from '../share/read-only';
import { COMESCOLHA_ANCHOR } from '../settings/ComEscolhaCard';
import { isSnoozed, useSnoozed } from './snooze-store';

/** A strip line: an alert of the table (can be dismissed) or one worked out here. */
export type HomeStripItem = StripItem & {
  href?: string;
  /** Set only for alerts of the table, the ones that can be dismissed. */
  alertId?: string;
  action?: 'backupNow';
  /** A reminder worked out here that can be dismissed for a week on this device. */
  snooze?: true;
};

/** Administrator only: the weekly COM.escolha check (maintainer's PC) has not passed lately. */
function staleComEscolhaCheck(): string | null {
  const config = comEscolhaConfigSchema.safeParse(comEscolhaData);
  if (!config.success) return formatIsoDate(today());
  return checkIsStale(config.data.checkedAt, today()) ? formatIsoDate(config.data.checkedAt) : null;
}

/** Everything the strip and the panel show, most pressing first. */
export function useStripItems(): HomeStripItem[] | undefined {
  const { session } = useSession();

  useEffect(() => {
    // Date-based alerts (loyalty, missing invoice) change with the calendar.
    if (session) void refreshAlerts(session.repos);
  }, [session]);

  const alerts = useLiveQuery(
    async () => (session ? (await session.repos.alerts.list()).filter((a) => !a.dismissedAt) : []),
    [session],
  );
  const backup = useBackupStatus();
  const autoBackup = useAutoBackupState();
  const readOnly = useReadOnly();
  const snoozed = useSnoozed();

  if (!session || alerts === undefined) return undefined;
  const date = today();
  const system: HomeStripItem[] = [];
  const outcome = autoBackup.outcome;
  const autoProblem = readOnly
    ? null
    : outcome?.kind === 'needs_permission'
      ? t.alerts.backup.autoWaiting
      : outcome?.kind === 'error'
        ? t.alerts.backup.autoFailed(t.backup.auto.errors[outcome.code])
        : null;
  if (autoProblem) {
    system.push({
      key: 'auto-backup',
      level: 'attention',
      message: autoProblem,
      createdAt: '',
      action: 'backupNow',
    });
  }
  if (backup?.kind === 'never' || backup?.kind === 'overdue') {
    system.push({
      key: 'backup-due',
      level: 'attention',
      message:
        backup.kind === 'never'
          ? t.alerts.backup.never
          : t.alerts.backup.overdue(formatIsoDate(backup.lastBackupAt)),
      createdAt: '',
      href: `/app/definicoes#${BACKUP_ANCHOR}`,
    });
  }
  if (isAdmin(session.profile)) {
    const waiting = adminContributions(session.profile);
    if (waiting > 0) {
      system.push({
        key: 'admin-contributions',
        level: 'info',
        message: t.alerts.admin.contributions(waiting),
        createdAt: '',
      });
    }
    const stale = staleComEscolhaCheck();
    if (stale && !isSnoozed(snoozed['admin-comescolha'], date)) {
      system.push({
        key: 'admin-comescolha',
        level: 'attention',
        message: t.alerts.admin.comEscolhaStale(stale),
        createdAt: '',
        href: `/app/definicoes#${COMESCOLHA_ANCHOR}`,
        snooze: true,
      });
    }
  }
  const fromTable: HomeStripItem[] = alerts.map((alert) => {
    const deadline = alertDeadline(alert);
    return {
      key: alert.id,
      alertId: alert.id,
      level: alertLevel(alert, date),
      message: alert.message,
      createdAt: alert.createdAt,
      href: alertHref(alert),
      ...(deadline && { deadline }),
    };
  });
  return sortStripItems([...system, ...fromTable]);
}
