import { describe, expect, it } from 'vitest';
import type { MonthItem } from './month';
import { dueSoon, upcomingPayments } from './upcoming';

function line(paymentId: string, date: string, extra: Partial<MonthItem> = {}): MonthItem {
  return { paymentId, kind: 'invoice', date, hasDueDate: true, amountCents: 1000, ...extra };
}

const ITEMS: MonthItem[] = [
  line('paid', '2026-12-01', { paidOn: '2026-12-01' }),
  line('past', '2026-12-10'),
  line('forecast', '2026-12-28', { kind: 'forecast' }),
  line('water', '2026-12-21'),
];

describe('upcomingPayments', () => {
  it('keeps what is still to pay from today on, by date', () => {
    const result = upcomingPayments({ items: ITEMS }, '2026-12-18');
    expect(result.map((item) => item.paymentId)).toEqual(['water', 'forecast']);
  });

  it('stops at the limit', () => {
    const result = upcomingPayments({ items: ITEMS }, '2026-12-18', 1);
    expect(result.map((item) => item.paymentId)).toEqual(['water']);
  });

  it('puts the larger amount first on the same day', () => {
    const items = [
      line('small', '2026-12-28', { amountCents: 100 }),
      line('large', '2026-12-28', { amountCents: 9000 }),
    ];
    const result = upcomingPayments({ items }, '2026-12-18');
    expect(result.map((item) => item.paymentId)).toEqual(['large', 'small']);
  });
});

describe('dueSoon', () => {
  it('keeps the next 7 days and what is overdue, soonest first', () => {
    const items = [
      line('paid', '2026-12-01', { paidOn: '2026-12-01' }),
      line('late', '2026-12-10'),
      line('soon', '2026-12-22'),
      line('edge', '2026-12-27'),
      line('far', '2026-12-28'),
    ];
    const result = dueSoon(items, '2026-12-20', 7, 5);
    expect(result.map(({ item, overdue }) => [item.paymentId, overdue])).toEqual([
      ['late', true],
      ['soon', false],
      ['edge', false],
    ]);
  });

  it('never calls overdue a forecast or an invoice without a due date', () => {
    const items = [
      line('forecast', '2026-12-10', { kind: 'forecast' }),
      line('issued', '2026-12-12', { hasDueDate: false }),
      line('next', '2026-12-21', { kind: 'forecast' }),
    ];
    const result = dueSoon(items, '2026-12-20');
    expect(result.map(({ item }) => item.paymentId)).toEqual(['next']);
  });

  it('stops at the limit', () => {
    const items = [line('a', '2026-12-21'), line('b', '2026-12-22'), line('c', '2026-12-23')];
    expect(dueSoon(items, '2026-12-20', 7, 2)).toHaveLength(2);
  });
});
