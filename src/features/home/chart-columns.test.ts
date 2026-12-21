import { describe, expect, it } from 'vitest';
import { chartColumns, typesIn } from './chart-columns';

const months = [
  { month: '2026-11', bySector: { electricity: 6000, insurance: 9000 } },
  { month: '2026-12', bySector: { electricity: 6400, gas: -500 } },
];

describe('chartColumns', () => {
  it('splits each month by sector, bottom to top', () => {
    const columns = chartColumns(months, null, null);
    expect(columns[0]).toEqual({
      month: '2026-11',
      totalCents: 15000,
      parts: [
        { type: 'electricity', cents: 6000 },
        { type: 'insurance', cents: 9000 },
      ],
    });
  });

  it('leaves out a sector made negative by a credit note', () => {
    expect(chartColumns(months, null, null)[1]?.parts).toEqual([
      { type: 'electricity', cents: 6400 },
    ]);
  });

  it('adds the expenses and one-off expenses on top when included', () => {
    const columns = chartColumns(
      months,
      { months: [{ totalCents: 65000 }, { totalCents: 65000 }] },
      { months: [{ totalCents: 0 }, { totalCents: 1200 }] },
    );
    expect(columns[1]?.parts.map((part) => part.type)).toEqual([
      'electricity',
      'expenses',
      'oneOff',
    ]);
    expect(columns[1]?.totalCents).toBe(6400 + 65000 + 1200);
  });

  it('lists the types present in some month, in order', () => {
    expect(typesIn(chartColumns(months, null, null))).toEqual(['electricity', 'insurance']);
  });
});
