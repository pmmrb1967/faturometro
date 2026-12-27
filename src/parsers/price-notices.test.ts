import { describe, expect, it } from 'vitest';
import { checkNotice, noticeForContract } from '../domain/price-notice';
import { layoutFixtures } from '../test/fixtures';
import { readPriceNotice } from './price-notices';
import { repsolParser } from './repsol';

const letter = layoutFixtures('repsol-docs').find(
  (fixture) => fixture.name === 'synthetic-price-notice.json',
)!;
const invoice = layoutFixtures('repsol').find(
  (fixture) => fixture.name === 'synthetic-price-change.json',
)!;

describe('readPriceNotice', () => {
  it('reads both tables and the date of a Repsol letter', () => {
    expect(readPriceNotice(letter.pages)).toEqual({
      issuerName: 'Repsol',
      issuerNif: '500246963',
      prices: {
        effectiveDate: '2026-05-11',
        electricity: {
          power: [
            { kva: 3.45, perDay: '0.2500' },
            { kva: 4.6, perDay: '0.2900' },
            { kva: 10.35, perDay: '0.5000' },
          ],
          energy: { simple: '0.120000', off_empty: '0.150000', empty: '0.090000' },
        },
        gas: [
          { escalao: 1, perDay: '0.1000', perKwh: '0.080000' },
          { escalao: 2, perDay: '0.1500', perKwh: '0.070000' },
        ],
      },
    });
  });

  it('is not an invoice, and an invoice is not a letter', () => {
    expect(repsolParser.detect({ pages: letter.pages, qrs: [] })).toBe(false);
    for (const fixture of layoutFixtures('repsol'))
      expect(readPriceNotice(fixture.pages)).toBeNull();
  });

  it('checks an invoice whose prices changed in the middle', () => {
    const { prices } = readPriceNotice(letter.pages)!;
    const { lines } = repsolParser.parse(
      { pages: invoice.pages, qrs: invoice.qrs },
      invoice.qrs[0],
    );
    expect(lines.filter((line) => line.kind === 'power')).toMatchObject([
      { unitPrice: '0.200000', dateFrom: '2026-05-01', dateTo: '2026-05-10' },
      { unitPrice: '0.300000', dateFrom: '2026-05-11', dateTo: '2026-05-31' },
    ]);
    const notice = noticeForContract(prices, {
      sector: 'electricity',
      electricity: { powerKva: 4.6, cycle: 'simple', socialTariff: false },
    })!;
    expect(checkNotice(notice, lines)).toEqual([
      { what: 'fixed', announced: '0.2900', billed: '0.300000', differenceCents: 21 },
      { what: 'simple', announced: '0.120000', billed: '0.120000', differenceCents: 0 },
    ]);
  });
});
