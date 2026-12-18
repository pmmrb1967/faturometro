import { describe, expect, it } from 'vitest';
import { createIncludesStore } from './includes-store';

function memoryStorage() {
  const map = new Map<string, string>();
  return {
    map,
    getItem: (key: string) => map.get(key) ?? null,
    setItem: (key: string, value: string) => void map.set(key, value),
  };
}

describe('createIncludesStore', () => {
  it('includes nothing by default', () => {
    expect(createIncludesStore(memoryStorage()).get()).toEqual({
      withExpenses: false,
      withOneOff: false,
    });
  });

  it('reads what was saved before', () => {
    const storage = memoryStorage();
    storage.map.set('faturometro.household.withOneOff', '1');
    expect(createIncludesStore(storage).get()).toEqual({ withExpenses: false, withOneOff: true });
  });

  it('saves a change under the same keys and tells the listeners once', () => {
    const storage = memoryStorage();
    const store = createIncludesStore(storage);
    let calls = 0;
    store.subscribe(() => (calls += 1));
    store.set({ withExpenses: true });
    expect(storage.map.get('faturometro.household.withExpenses')).toBe('1');
    expect(store.get().withExpenses).toBe(true);
    expect(calls).toBe(1);
  });

  it('keeps the choice in memory when the storage refuses it', () => {
    const store = createIncludesStore({
      getItem: () => null,
      setItem: () => {
        throw new Error('quota');
      },
    });
    store.set({ withOneOff: true });
    expect(store.get().withOneOff).toBe(true);
  });

  it('works without any storage', () => {
    const store = createIncludesStore(null);
    store.set({ withExpenses: true });
    expect(store.get().withExpenses).toBe(true);
  });

  it('returns the same object while nothing changes', () => {
    const store = createIncludesStore(memoryStorage());
    expect(store.get()).toBe(store.get());
  });

  it('stops telling a listener that unsubscribed', () => {
    const store = createIncludesStore(memoryStorage());
    let calls = 0;
    const stop = store.subscribe(() => (calls += 1));
    stop();
    store.set({ withExpenses: true });
    expect(calls).toBe(0);
  });
});
