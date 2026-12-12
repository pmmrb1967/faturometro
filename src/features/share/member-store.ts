/** Receiving a family share in a shared profile (member's side), as often as the sync. */
import { useEffect, useSyncExternalStore } from 'react';
import { profilesDb } from '../../db/profiles';
import { receiveShare } from '../../share/member';
import { refreshAlerts } from '../alerts/refresh';
import type { Session } from '../auth/session-context';

const RECEIVE_MINUTES = 5;

let running = false;
const listeners = new Set<() => void>();

function setRunning(value: boolean) {
  running = value;
  for (const listener of listeners) listener();
}

export function useReceiving(): boolean {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => running,
  );
}

export async function runReceive(
  given: Session,
  updateProfile: (profile: Session['profile']) => void,
): Promise<void> {
  if (running || !given.profile.shared) return;
  setRunning(true);
  try {
    const profile = (await profilesDb.profiles.get(given.profile.id)) ?? given.profile;
    if (profile.shared?.status === 'revoked') return;
    const result = await receiveShare({ ...given, profile });
    updateProfile(result.profile);
    // Alerts are worked out here, from what arrived (they are never shared).
    if (result.received > 0) await refreshAlerts(given.repos);
  } catch {
    // Offline or the server busy: the next run tries again.
  } finally {
    setRunning(false);
  }
}

/** Receives when the app opens, every few minutes and when the connection comes back. */
export function useMemberAutoReceive(
  session: Session | null,
  updateProfile: (profile: Session['profile']) => void,
): void {
  const shared = Boolean(session?.profile.shared);
  const profileId = session?.profile.id;
  useEffect(() => {
    if (!session || !shared) return;
    const run = () => void runReceive(session, updateProfile);
    run();
    const timer = window.setInterval(run, RECEIVE_MINUTES * 60_000);
    window.addEventListener('online', run);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('online', run);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shared, profileId]);
}
