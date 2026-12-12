/** Shared sync status (used by the automatic sync and by the settings page). */
import { useEffect, useSyncExternalStore } from 'react';
import { runCloudSync } from '../../cloud/cloud-run';
import { CloudError, type CloudErrorCode } from '../../cloud/drive';
import { profilesDb } from '../../db/profiles';
import { runSync, SyncError, type SyncErrorCode } from '../../sync/account';
import { refreshAdminLink } from '../../sync/admin-link';
import type { FileSyncResult } from '../../sync/files';
import { refreshAlerts } from '../alerts/refresh';
import { runSharePush } from '../share/share-store';
import type { Session } from '../auth/session-context';

export const AUTO_SYNC_MINUTES = 5;

export interface SyncStatus {
  running: boolean;
  error?: SyncErrorCode | CloudErrorCode;
  lastReceived?: number;
  lastConflicts?: number;
  files?: FileSyncResult;
}

let status: SyncStatus = { running: false };
const listeners = new Set<() => void>();

function set(next: SyncStatus) {
  status = next;
  for (const listener of listeners) listener();
}

export function useSyncStatus(): SyncStatus {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => status,
  );
}

export async function syncSession(
  given: Session,
  updateProfile: (profile: Session['profile']) => void,
): Promise<void> {
  if (status.running) return;
  set({ ...status, running: true });
  // The profile as saved: the automatic sync holds the session from when it started, and
  // since then the profile may have moved to the cloud or changed its sync state.
  const stored = await profilesDb.profiles.get(given.profile.id).catch(() => undefined);
  const session: Session = stored ? { ...given, profile: stored } : given;
  if (!(session.profile.sync || session.profile.cloud)) {
    set({ ...status, running: false });
    return;
  }
  try {
    // A profile syncs through the server or through the user's cloud, never both.
    const synced = session.profile.cloud ? await runCloudSync(session) : await runSync(session);
    const { result, files } = synced;
    let { profile } = synced;
    if (profile.adminLink) {
      // Administrators syncing through the cloud: contributions waiting on the server.
      profile = await refreshAdminLink({ ...session, profile }).catch(() => profile);
    }
    updateProfile(profile);
    if (result.received > 0) {
      await refreshAlerts(session.repos);
      // What came from the other devices goes on to the family share without waiting.
      void runSharePush({ ...session, profile });
    }
    set({
      running: false,
      lastReceived: result.received,
      lastConflicts: result.conflicts,
      ...(files ? { files } : {}),
    });
  } catch (error) {
    if (error instanceof SyncError && error.code === 'account_removed') {
      // runSync already turned sync off for this profile; show it.
      const profile = await profilesDb.profiles.get(session.profile.id);
      if (profile) updateProfile(profile);
    }
    set({
      running: false,
      error: error instanceof SyncError || error instanceof CloudError ? error.code : 'unexpected',
    });
  }
}

/** Syncs when the app opens, every few minutes and when the connection comes back. */
export function useAutoSync(
  session: Session | null,
  updateProfile: (profile: Session['profile']) => void,
): void {
  const enabled = Boolean(session?.profile.sync || session?.profile.cloud);
  const profileId = session?.profile.id;
  useEffect(() => {
    if (!session || !enabled) return;
    const run = () => void syncSession(session, updateProfile);
    run();
    const timer = window.setInterval(run, AUTO_SYNC_MINUTES * 60_000);
    window.addEventListener('online', run);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('online', run);
    };
    // Restart only when sync is turned on/off or the profile changes, not on every sync.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, profileId]);
}
