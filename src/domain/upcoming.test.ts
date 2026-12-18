import { describe, expect, it } from 'vitest';
import type { MonthItem } from './month';
import { upcomingPayments } from './upcoming';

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
