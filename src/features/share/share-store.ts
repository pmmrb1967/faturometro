/** Sending to the family share in the background (owner's side), and its status for the screen. */
import { useEffect, useSyncExternalStore } from 'react';
import { isDemo, isGuest, profilesDb } from '../../db/profiles';
import {
  listMembers,
  pushShare,
  settleShareKey,
  ShareError,
  type ShareErrorCode,
} from '../../share/owner';
import { SyncError, type SyncErrorCode } from '../../sync/account';
import type { Session } from '../auth/session-context';
import { getSettings } from '../settings/settings';

/** As often as the automatic sync (src/features/sync/sync-store.ts). */
const PUSH_MINUTES = 5;

export interface ShareStatus {
  running: boolean;
  error?: ShareErrorCode | SyncErrorCode | 'unexpected';
  lastSentAt?: string;
  lastSent?: number;
  /** Requests waiting for the owner's approval (checked with each send). */
  requests?: number;
}

let status: ShareStatus = { running: false };
const listeners = new Set<() => void>();

function set(next: ShareStatus) {
  status = next;
  for (const listener of listeners) listener();
}

export function useShareStatus(): ShareStatus {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => status,
  );
}

/** Sends what changed to the share, when this account has one; one run at a time. */
export async function runSharePush(given: Session): Promise<void> {
  if (status.running || isGuest(given.profile) || isDemo(given.profile)) return;
  if (!(await getSettings(given.repos).catch(() => undefined))?.familyShare) return;
  set({ ...status, running: true });
  // The profile as saved: its session on the server may have changed since.
  const profile =
    (await profilesDb.profiles.get(given.profile.id).catch(() => undefined)) ?? given.profile;
  try {
    const ctx = { ...given, profile };
    // A new key left halfway (taking someone's access away) is finished first.
    await settleShareKey(ctx);
    const result = await pushShare(ctx);
    const { members } = await listMembers(ctx);
    set({
      running: false,
      lastSentAt: new Date().toISOString(),
      lastSent: result.sent,
      requests: members.filter((member) => member.status === 'pending').length,
    });
  } catch (error) {
    set({
      ...status,
      running: false,
      error: error instanceof ShareError || error instanceof SyncError ? error.code : 'unexpected',
    });
  }
}

/** Sends when the app opens, every few minutes and when the connection comes back. */
export function useShareAutoPush(session: Session | null): void {
  const profileId = session?.profile.id;
  useEffect(() => {
    if (!session) return;
    const run = () => void runSharePush(session);
    run();
    const timer = window.setInterval(run, PUSH_MINUTES * 60_000);
    window.addEventListener('online', run);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('online', run);
    };
    // Restart only when the profile changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profileId]);
}
