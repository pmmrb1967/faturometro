import { describe, expect, it } from 'vitest';
import {
  alertDeadline,
  alertLevel,
  clampIndex,
  sortStripItems,
  stripState,
  type StripItem,
} from './alert-level';
import type { Alert } from './types';

const TODAY = '2026-12-18';

function alert(
  kind: Alert['kind'],
  data: Record<string, unknown>,
  severity: Alert['severity'] = 'info',
): Pick<Alert, 'kind' | 'severity' | 'data'> {
  return { kind, severity, data };
}

function item(
  key: string,
  level: StripItem['level'],
  deadline?: string,
  createdAt = '',
): StripItem {
  return { key, level, message: key, createdAt, ...(deadline && { deadline }) };
}

describe('alertLevel', () => {
  it('makes a payment due within 7 days urgent', () => {
    expect(alertLevel(alert('payment_due', { dueDate: '2026-12-21' }), TODAY)).toBe('urgent');
  });

  it('leaves a payment due in 8 days as info', () => {
    expect(alertLevel(alert('payment_due', { dueDate: '2026-12-26' }), TODAY)).toBe('info');
  });

  it('keeps a past-due payment urgent', () => {
    expect(alertLevel(alert('payment_due', { dueDate: '2026-12-17' }), TODAY)).toBe('urgent');
  });

  it('makes a meter reading window that starts within 7 days urgent', () => {
    const reading = alert('meter_reading', { start: '2026-12-20', end: '2026-12-23' });
    expect(alertLevel(reading, TODAY)).toBe('urgent');
  });

  it('keeps an open meter reading window urgent', () => {
    const reading = alert('meter_reading', { start: '2026-12-10', end: '2026-12-23' });
    expect(alertLevel(reading, TODAY)).toBe('urgent');
  });

  it('leaves a later meter reading window as info', () => {
    const reading = alert('meter_reading', { start: '2027-01-10', end: '2027-01-13' });
    expect(alertLevel(reading, TODAY)).toBe('info');
  });

  it('makes a loyalty end a month away attention', () => {
    const loyalty = alert('loyalty_ending', { endDate: '2027-01-12' }, 'warning');
    expect(alertLevel(loyalty, TODAY)).toBe('attention');
  });

  it('makes a loyalty end within 7 days urgent', () => {
    const loyalty = alert('loyalty_ending', { endDate: '2026-12-24' }, 'warning');
    expect(alertLevel(loyalty, TODAY)).toBe('urgent');
  });

  it('leaves a direct debit as info, since it pays itself', () => {
    const debit = alert('direct_debit_soon', { debitDate: '2026-12-19' });
    expect(alertLevel(debit, TODAY)).toBe('info');
  });

  it('makes a warranty ending within 7 days urgent', () => {
    const warranty = alert('warranty_ending', { endDate: '2026-12-21' });
    expect(alertLevel(warranty, TODAY)).toBe('urgent');
  });

  it('makes a price increase attention', () => {
    expect(alertLevel(alert('price_increase', {}, 'warning'), TODAY)).toBe('attention');
  });
});

describe('alertDeadline', () => {
  it('reads the date of each kind', () => {
    expect(alertDeadline(alert('payment_due', { dueDate: '2026-12-21' }))).toBe('2026-12-21');
    expect(alertDeadline(alert('renewal', { date: '2027-01-27' }))).toBe('2027-01-27');
    expect(alertDeadline(alert('warranty_ending', { endDate: '2027-02-01' }))).toBe('2027-02-01');
    expect(alertDeadline(alert('warranty_proof', { date: '2027-01-07' }))).toBe('2027-01-07');
    expect(alertDeadline(alert('price_increase', {}))).toBeUndefined();
  });
});

describe('sortStripItems', () => {
  it('puts urgent first, then attention, then info', () => {
    const sorted = sortStripItems([item('i', 'info'), item('u', 'urgent'), item('a', 'attention')]);
    expect(sorted.map((entry) => entry.key)).toEqual(['u', 'a', 'i']);
  });

  it('puts the nearest deadline first, and items without one last', () => {
    const sorted = sortStripItems([
      item('none', 'attention', undefined, '2026-12-18T10:00:00Z'),
      item('later', 'attention', '2027-01-27'),
      item('sooner', 'attention', '2027-01-12'),
    ]);
    expect(sorted.map((entry) => entry.key)).toEqual(['sooner', 'later', 'none']);
  });

  it('puts the newest first when there are no deadlines', () => {
    const sorted = sortStripItems([
      item('old', 'info', undefined, '2026-12-01T00:00:00Z'),
      item('new', 'info', undefined, '2026-12-10T00:00:00Z'),
    ]);
    expect(sorted.map((entry) => entry.key)).toEqual(['new', 'old']);
  });
});

describe('stripState', () => {
  it('is ok with no alerts', () => {
    expect(stripState([])).toEqual({
      level: 'ok',
      counts: { urgent: 0, attention: 0, info: 0 },
      rotating: [],
    });
  });

  it('is ok with only info, and does not rotate through them', () => {
    const state = stripState([item('a', 'info'), item('b', 'info')]);
    expect(state.level).toBe('ok');
    expect(state.counts.info).toBe(2);
    expect(state.rotating).toEqual([]);
  });

  it('takes the highest level and rotates only urgent and attention', () => {
    const state = stripState([item('i', 'info'), item('u', 'urgent')]);
    expect(state.level).toBe('urgent');
    expect(state.counts).toEqual({ urgent: 1, attention: 0, info: 1 });
    expect(state.rotating.map((entry) => entry.key)).toEqual(['u']);
  });
});

describe('clampIndex', () => {
  it('wraps past the end', () => {
    expect(clampIndex(3, 3)).toBe(0);
    expect(clampIndex(-1, 3)).toBe(2);
  });

  it('is 0 for an empty list', () => {
    expect(clampIndex(5, 0)).toBe(0);
  });
});
