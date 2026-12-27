import { describe, expect, it } from 'vitest';
import { comparePrices, inInvoiceOrder, lineInForce, type PricedLine } from './line-prices';

const line = (unitPrice: string, dateFrom?: string, dateTo?: string): PricedLine => ({
  kind: 'power',
  description: 'Potência Contratada',
  amountCents: 100,
  quantity: 10,
  unit: 'day',
  unitPrice,
  ...(dateFrom && dateTo ? { dateFrom, dateTo } : {}),
});
const OLD = line('0.10', '2026-05-01', '2026-05-10');
const NEW = line('0.20', '2026-05-11', '2026-05-31');
const JUNE = line('0.20', '2026-06-01', '2026-06-30');

describe('comparePrices', () => {
  it('dates a change in the middle of the current invoice', () => {
    const april = line('0.10', '2026-04-01', '2026-04-30');
    for (const lines of [
      [OLD, NEW],
      [NEW, OLD],
    ])
      expect(comparePrices([april], lines)).toEqual({
        before: '0.10',
        after: '0.20',
        since: '2026-05-11',
      });
  });

  it('says when the change was in the middle of the previous invoice, in any order', () => {
    for (const lines of [
      [OLD, NEW],
      [NEW, OLD],
    ])
      expect(comparePrices(lines, [JUNE], { previousStart: '2026-05-01' })).toEqual({
        before: '0.10',
        after: '0.20',
        since: '2026-05-11',
        duringPrevious: true,
      });
  });

  it('does not repeat a change that the previous invoice only corrected', () => {
    expect(
      comparePrices([OLD, NEW, JUNE], [line('0.20', '2026-07-01', '2026-07-31')], {
        previousStart: '2026-06-01',
      }),
    ).toBe('same');
  });

  it('works without dates (lines saved before), whatever the order', () => {
    const [before, after] = [line('0.10'), line('0.20')];
    const expected = { before: '0.10', after: '0.20' };
    for (const both of [
      [before, after],
      [after, before],
    ]) {
      expect(comparePrices([before], both)).toEqual(expected);
      expect(comparePrices(both, [after], { singlePrice: true })).toEqual({
        ...expected,
        duringPrevious: true,
      });
      expect(comparePrices(both, [after])).toBe('same');
      expect(comparePrices(both, [after, before], { singlePrice: true })).toBe('same');
    }
  });

  it('has nothing to compare without prices', () => {
    expect(comparePrices([], [OLD])).toBeNull();
  });
});

describe('lineInForce', () => {
  it('takes the latest by date and does not guess without dates', () => {
    expect(lineInForce([NEW, OLD])).toBe(NEW);
    expect(lineInForce([line('0.10'), line('0.20')])).toBeUndefined();
    expect(lineInForce([line('0.10'), line('0.10')])?.unitPrice).toBe('0.10');
    expect(lineInForce([])).toBeUndefined();
  });
});

describe('inInvoiceOrder', () => {
  it('sorts by position', () => {
    expect(inInvoiceOrder([{ position: 2 }, { position: 0 }, { position: 1 }])).toEqual([
      { position: 0 },
      { position: 1 },
      { position: 2 },
    ]);
  });
});
