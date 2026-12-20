import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, type ReactNode } from 'react';
import { t } from '../../i18n/pt-PT';
import { adminStats, SyncError, type AdminStats } from '../../sync/account';
import { useSession } from '../auth/session-context';
import { formatMegabytes } from './format';
import { isAdmin, markAdminLinkExpired } from '../../sync/admin-link';
import { AdminLinkForm } from '../sync/AdminLinkForm';
import { SettingsBlock } from './SettingsBlock';

const copy = t.adminStats;

/** The totals, or why they could not be read. */
type StatsResult = { stats: AdminStats } | { failed: 'session_expired' | 'offline' | 'other' };

/** "2,5", or "< 0,1" for a little above zero. */
function percentOf(used: number, total: number): string {
  const percent = (used / total) * 100;
  return used > 0 && percent < 0.1
    ? '< 0,1'
    : percent.toLocaleString('pt-PT', { maximumFractionDigits: 1 });
}

/** "12,3 MB de 500 MB (2,5 %)"; without a known capacity, just the size. */
function usage(used: number, total: number | undefined): string {
  if (!total) return formatMegabytes(used);
  return copy.ofTotal(formatMegabytes(used), formatMegabytes(total), percentOf(used, total));
}

/** Administrator only: how the sync server is being used (totals, no accounts named). */
export function AdminStatsSection() {
  const { session, updateProfile } = useSession();
  const admin = Boolean(session && isAdmin(session.profile));
  const result = useLiveQuery(async (): Promise<StatsResult | null> => {
    if (!session || !admin) return null;
    try {
      return { stats: await adminStats(session) };
    } catch (error) {
      const code = error instanceof SyncError ? error.code : undefined;
      return { failed: code === 'session_expired' || code === 'offline' ? code : 'other' };
    }
  }, [session, admin]);
  // The administrator link's session has ended: remembered, so Sincronização asks too.
  const failed = result && 'failed' in result ? result.failed : undefined;
  const linkExpired = failed === 'session_expired' && session?.profile.adminLink !== undefined;
  useEffect(() => {
    if (!linkExpired || !session || session.profile.adminLink?.expired) return;
    void markAdminLinkExpired(session.profile).then(updateProfile);
  }, [linkExpired, session, updateProfile]);
  if (!admin) return null;
  const stats = result && 'stats' in result ? result.stats : undefined;

  const rows: [string, ReactNode][] = stats
    ? [
        [copy.accounts, copy.ofMax(stats.accounts, stats.maxAccounts)],
        [copy.newAccounts, copy.period(stats.newAccounts.days7, stats.newAccounts.days30)],
        [
          copy.active,
          copy.activeValue(stats.active.today, stats.active.days7, stats.active.days30),
        ],
        [copy.devices, stats.devices],
        [copy.removed, copy.removedValue(stats.removedForInactivity30)],
        [copy.records, usage(stats.recordsBytes, stats.recordsTotalBytes)],
        [copy.files, usage(stats.filesBytes, stats.filesTotalBytes)],
        [copy.contributions, stats.contributions],
        ...(stats.freeAi
          ? [
              [
                copy.freeAi,
                stats.freeAi.enabled
                  ? copy.freeAiValue(
                      stats.freeAi.neurons.toLocaleString('pt-PT'),
                      stats.freeAi.neuronsCap.toLocaleString('pt-PT'),
                      percentOf(stats.freeAi.neurons, stats.freeAi.neuronsCap),
                      stats.freeAi.calls,
                      stats.freeAi.devices,
                    )
                  : copy.freeAiOff,
              ] satisfies [string, ReactNode],
            ]
          : []),
      ]
    : [];

  return (
    <SettingsBlock id="administrador" title={copy.title}>
      <p className="muted">{copy.intro}</p>
      {linkExpired ? (
        <AdminLinkForm open />
      ) : (
        failed && (
          <p className="ingest-problem">
            {failed === 'offline'
              ? copy.offline
              : failed === 'session_expired'
                ? copy.expired
                : copy.failed}
          </p>
        )
      )}
      {stats && (
        <table className="admin-stats">
          <tbody>
            {rows.map(([label, value]) => (
              <tr key={label}>
                <th scope="row">{label}</th>
                <td>{value}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {stats && <p className="muted">{copy.spaceNote}</p>}
      {stats?.freeAi && (
        <p className="muted">{copy.freeAiNote(stats.freeAi.neuronsFree.toLocaleString('pt-PT'))}</p>
      )}
    </SettingsBlock>
  );
}
