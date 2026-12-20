import { describe, expect, it } from 'vitest';
import type { MonthItem } from './month';
import { gaugeShare, monthGauge } from './month-gauge';

function line(
  kind: MonthItem['kind'],
  amountCents: number,
  paidOn?: string,
): Pick<MonthItem, 'kind' | 'amountCents' | 'paidOn'> {
  return { kind, amountCents, ...(paidOn ? { paidOn } : {}) };
}

const ITEMS = [
  line('invoice', 4000, '2026-12-05'),
  line('expense', 65000, '2026-12-01'),
  line('invoice', 3000),
  line('forecast', 2500),
  line('transaction', 1200),
];

describe('monthGauge', () => {
  it('splits the month into paid, due and forecast', () => {
    const gauge = monthGauge('2026-12', ITEMS, 0, '2026-12-20');
    expect(gauge.paidCents).toBe(69000);
    expect(gauge.dueCents).toBe(4200);
    expect(gauge.forecastCents).toBe(2500);
    expect(gauge.totalCents).toBe(75700);
  });

  it('without income, the scale is the expenses and there is no pace', () => {
    const gauge = monthGauge('2026-12', ITEMS, 0, '2026-12-20');
    expect(gauge.scaleCents).toBe(75700);
    expect(gauge.paceCents).toBeNull();
    expect(gauge.day).toBe(20);
  });

  it('with income, the scale is the income and the pace follows the day', () => {
    const gauge = monthGauge('2026-12', ITEMS, 310000, '2026-12-20');
    expect(gauge.scaleCents).toBe(310000);
    expect(gauge.balanceCents).toBe(310000 - 75700);
    expect(gauge.paceCents).toBe(200000);
  });

  it('spending above the income stretches the scale', () => {
    const gauge = monthGauge('2026-12', ITEMS, 50000, '2026-12-20');
    expect(gauge.scaleCents).toBe(75700);
    expect(gauge.balanceCents).toBe(-25700);
  });

  it('another month has no day nor pace', () => {
    const gauge = monthGauge('2026-11', ITEMS, 310000, '2026-12-20');
    expect(gauge.day).toBeNull();
    expect(gauge.paceCents).toBeNull();
  });
});

describe('gaugeShare', () => {
  it('is a percentage, kept between 0 and 100', () => {
    expect(gaugeShare(250, 1000)).toBe(25);
    expect(gaugeShare(2000, 1000)).toBe(100);
    expect(gaugeShare(100, 0)).toBe(0);
  });
});
