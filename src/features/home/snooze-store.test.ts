import { describe, expect, it } from 'vitest';
import { createSnoozeStore, isSnoozed, SNOOZE_DAYS } from './snooze-store';

function memoryStorage() {
  const data = new Map<string, string>();
  return {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => void data.set(key, value),
  };
}

describe('isSnoozed', () => {
  it('hides a reminder for a week after it is dismissed', () => {
    expect(SNOOZE_DAYS).toBe(7);
    expect(isSnoozed('2026-12-18', '2026-12-18')).toBe(true);
    expect(isSnoozed('2026-12-18', '2026-12-24')).toBe(true);
  });

  it('shows it again after the week, if it still applies', () => {
    expect(isSnoozed('2026-12-18', '2026-12-25')).toBe(false);
  });

  it('shows it when it was never dismissed', () => {
    expect(isSnoozed(undefined, '2026-12-18')).toBe(false);
  });
});

describe('createSnoozeStore', () => {
  it('remembers the dismissal date per reminder, across stores on the same storage', () => {
    const storage = memoryStorage();
    const store = createSnoozeStore(storage);
    let calls = 0;
    store.subscribe(() => calls++);
    store.snooze('admin-comescolha', '2026-12-18');
    expect(store.get()).toEqual({ 'admin-comescolha': '2026-12-18' });
    expect(calls).toBe(1);
    expect(createSnoozeStore(storage).get()).toEqual({ 'admin-comescolha': '2026-12-18' });
  });

  it('starts empty when storage is unreadable or holds something else', () => {
    expect(createSnoozeStore(null).get()).toEqual({});
    const storage = memoryStorage();
    storage.setItem('faturometro.home.snoozed', '[1,2]');
    expect(createSnoozeStore(storage).get()).toEqual({});
  });
});
