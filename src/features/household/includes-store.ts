import { useSyncExternalStore } from 'react';

/** Per-device choice: what the household totals count besides the invoices. */
export interface Includes {
  /** Recurring expenses without an invoice (rent, gym…). */
  withExpenses: boolean;
  /** One-off expenses and purchases (works, appliances, fuel). */
  withOneOff: boolean;
}

const KEYS: Record<keyof Includes, string> = {
  withExpenses: 'faturometro.household.withExpenses',
  withOneOff: 'faturometro.household.withOneOff',
};

type IncludesStorage = Pick<Storage, 'getItem' | 'setItem'>;

function read(storage: IncludesStorage | null, key: keyof Includes): boolean {
  try {
    return storage?.getItem(KEYS[key]) === '1';
  } catch {
    return false;
  }
}

/** The choices, kept in `storage` and shared by every reader (Início's cards and the detail). */
export function createIncludesStore(storage: IncludesStorage | null) {
  let current: Includes = {
    withExpenses: read(storage, 'withExpenses'),
    withOneOff: read(storage, 'withOneOff'),
  };
  const listeners = new Set<() => void>();
  return {
    get: (): Includes => current,
    set(patch: Partial<Includes>) {
      current = { ...current, ...patch };
      for (const key of Object.keys(patch) as (keyof Includes)[]) {
        try {
          storage?.setItem(KEYS[key], current[key] ? '1' : '0');
        } catch {
          // Not remembered on this device; the choice still applies now.
        }
      }
      for (const listener of listeners) listener();
    },
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
  };
}

function deviceStorage(): IncludesStorage | null {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

let store: ReturnType<typeof createIncludesStore> | undefined;

function shared() {
  store ??= createIncludesStore(deviceStorage());
  return store;
}

/** The include choices of this device, and a way to change them. */
export function useHouseholdIncludes(): [Includes, (patch: Partial<Includes>) => void] {
  const includes = useSyncExternalStore(
    (listener) => shared().subscribe(listener),
    () => shared().get(),
  );
  return [includes, (patch) => shared().set(patch)];
}
