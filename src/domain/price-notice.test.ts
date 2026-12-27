import { describe, expect, it } from 'vitest';
import type { PricedLine } from './line-prices';
import {
  checkNotice,
  invoiceUnderNotice,
  noticeForContract,
  withNotice,
  type AnnouncedPrices,
} from './price-notice';

const prices: AnnouncedPrices = {
  effectiveDate: '2026-05-01',
  electricity: {
    power: [{ kva: 6.9, perDay: '0.5000' }],
    energy: { simple: '0.15', off_empty: '0.18', empty: '0.10' },
  },
  gas: [{ escalao: 1, perDay: '0.1000', perKwh: '0.08' }],
};
const power = (description: string, unitPrice: string): PricedLine => ({
  kind: 'power',
  description,
  amountCents: 0,
  quantity: 30,
  unit: 'day',
  unitPrice,
});
const notice = (effectiveDate: string) => ({ effectiveDate, energy: { simple: '0.1' } });

describe('noticeForContract', () => {
  it('keeps only the prices of the contract', () => {
    const electricity = (powerKva: number, cycle: 'simple' | 'bi' | 'tri') =>
      noticeForContract(prices, {
        sector: 'electricity',
        electricity: { powerKva, cycle, socialTariff: false },
      });
    expect(electricity(6.9, 'simple')).toEqual({
      effectiveDate: '2026-05-01',
      fixedPerDay: '0.5000',
      energy: { simple: '0.15' },
    });
    expect(electricity(3.45, 'bi')).toEqual({
      effectiveDate: '2026-05-01',
      energy: { off_empty: '0.18', empty: '0.10' },
    });
    expect(electricity(3.45, 'tri')).toBeNull();
    expect(noticeForContract(prices, { sector: 'gas', gas: { escalao: 1 } })).toMatchObject({
      fixedPerDay: '0.1000',
      energy: { simple: '0.08' },
    });
    expect(noticeForContract(prices, { sector: 'gas' })).toBeNull();
    expect(noticeForContract(prices, { sector: 'water' })).toBeNull();
  });
});

describe('checkNotice', () => {
  it('adds the supplier and network terms, without the social discount', () => {
    const lines = [
      power('Potência Contratada (6.90 kVA)', '0.20'),
      power('Redes Potência Contratada', '0.31'),
      { ...power('Desc. Social Redes Potência', '-0.21'), kind: 'discount' as const },
    ];
    expect(
      checkNotice({ ...notice('2026-05-01'), fixedPerDay: '0.5000', energy: {} }, lines),
    ).toEqual([{ what: 'fixed', announced: '0.5000', billed: '0.510000', differenceCents: 30 }]);
  });

  it('does not guess between two prices without dates', () => {
    const lines = [power('Potência', '0.20'), power('Potência', '0.50')];
    expect(checkNotice({ ...notice('2026-05-01'), fixedPerDay: '0.5000' }, lines)).toEqual([
      { what: 'fixed', announced: '0.5000' },
      { what: 'simple', announced: '0.1' },
    ]);
  });
});

describe('invoiceUnderNotice', () => {
  it('is the latest between this notice and the next', () => {
    const [first, second] = [notice('2026-05-01'), notice('2026-08-01')];
    const invoices = ['2026-07-20', '2026-04-20', '2026-06-20', '2026-08-20'].map((periodEnd) => ({
      periodEnd,
    }));
    expect(invoiceUnderNotice(first, [first, second], invoices)?.periodEnd).toBe('2026-07-20');
    expect(invoiceUnderNotice(second, [first, second], invoices)?.periodEnd).toBe('2026-08-20');
    expect(invoiceUnderNotice(notice('2027-01-01'), [first], invoices)).toBeUndefined();
  });
});

describe('withNotice', () => {
  it('sorts by date and replaces the same letter', () => {
    const list = withNotice(withNotice([notice('2026-08-01')], notice('2026-05-01')), {
      effectiveDate: '2026-08-01',
      energy: { simple: '0.2' },
    });
    expect(list).toEqual([
      notice('2026-05-01'),
      { effectiveDate: '2026-08-01', energy: { simple: '0.2' } },
    ]);
  });
});
