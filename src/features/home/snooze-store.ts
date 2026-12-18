import { useSyncExternalStore } from 'react';
import { daysBetween } from '../../domain/alerts';

/** How long a dismissed reminder stays hidden: until the next weekly check. */
export const SNOOZE_DAYS = 7;

const KEY = 'faturometro.home.snoozed';

/** Reminder key → date it was dismissed (YYYY-MM-DD). */
export type Snoozed = Record<string, string>;

type SnoozeStorage = Pick<Storage, 'getItem' | 'setItem'>;

/** Whether a reminder dismissed on `snoozedOn` is still hidden on `today`. */
export function isSnoozed(snoozedOn: string | undefined, today: string): boolean {
  return snoozedOn !== undefined && daysBetween(snoozedOn, today) < SNOOZE_DAYS;
}

function read(storage: SnoozeStorage | null): Snoozed {
  try {
    const value: unknown = JSON.parse(storage?.getItem(KEY) ?? '{}');
    if (typeof value !== 'object' || value === null || Array.isArray(value)) return {};
    return Object.fromEntries(
      Object.entries(value).filter(
        (entry): entry is [string, string] => typeof entry[1] === 'string',
      ),
    );
  } catch {
    return {};
  }
}

/**
 * Reminders worked out on this device (not alerts of the table) that the user
 * dismissed: they come back after {@link SNOOZE_DAYS} days if they still apply.
 */
export function createSnoozeStore(storage: SnoozeStorage | null) {
  let current = read(storage);
  const listeners = new Set<() => void>();
  return {
    get: (): Snoozed => current,
    snooze(key: string, today: string) {
      current = { ...current, [key]: today };
      try {
        storage?.setItem(KEY, JSON.stringify(current));
      } catch {
        // Not remembered on this device; hidden until the page reloads.
      }
      for (const listener of listeners) listener();
    },
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
  };
}

function deviceStorage(): SnoozeStorage | null {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

const store = createSnoozeStore(deviceStorage());

export const snoozeReminder = (key: string, today: string) => store.snooze(key, today);

export function useSnoozed(): Snoozed {
  return useSyncExternalStore(store.subscribe, store.get, store.get);
}
