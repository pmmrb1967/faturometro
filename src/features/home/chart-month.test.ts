import { describe, expect, it } from 'vitest';
import { chartMonth } from './chart-month';

const months = [
  { month: '2026-11', totalCents: 100 },
  { month: '2026-12', totalCents: 200 },
];

describe('chartMonth', () => {
  it('shows the current (last) month until a bar is chosen', () => {
    expect(chartMonth(months, null)).toEqual(months[1]);
  });

  it('shows the chosen month', () => {
    expect(chartMonth(months, '2026-11')).toEqual(months[0]);
  });

  it('falls back to the last month when the chosen one left the chart', () => {
    expect(chartMonth(months, '2025-10')).toEqual(months[1]);
  });

  it('has nothing to show without months', () => {
    expect(chartMonth([], null)).toBeUndefined();
  });
});
