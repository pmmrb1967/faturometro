import { describe, expect, it } from 'vitest';
import { repsolParser } from '../parsers/repsol';
import { layoutFixtures } from '../test/fixtures';
import { breakdownFromLines, periodDays } from './contract-prices';
import { estimateCost, reducedShare } from './electricity-cost';

describe('reducedShare (ERSE VAT rules)', () => {
  it('taxes the first 200 kWh per 30 days at 6 % up to 6,9 kVA', () => {
    // 31 days: 31/30 × 200 = 206,7 → 207 kWh (as on a real invoice).
    expect(reducedShare(226, 31, { powerKva: 6.9 }) * 226).toBe(207);
    expect(reducedShare(150, 30, { powerKva: 6.9 })).toBe(1);
    expect(reducedShare(400, 30, { powerKva: 6.9, largeFamily: true }) * 400).toBe(300);
    expect(reducedShare(150, 30, { powerKva: 10.35 })).toBe(0);
  });
});

describe('estimateCost', () => {
  it('adds fixed term, energy, discounts and VAT', () => {
    const estimate = estimateCost(
      { fixedPerDay: 0.5, energy: { simple: 0.2 }, energyDiscountPct: 10 },
      { simple: 100 },
      30,
      { powerKva: 6.9 },
    );
    // energy 100 × 0,2 × 0,9 = 18 € at 6 % (100 kWh ≤ 200); fixed 15 € at 23 %.
    expect(estimate).toEqual({
      netCents: 3300,
      vatCents: 108 + 345,
      totalCents: 3753,
      reducedKwh: 100,
    });
  });

  it('taxes the IEC at 23 %, even within the reduced-rate kWh (ERSE)', () => {
    // 100 kWh in 30 days, all within 200 kWh; IEC 1 €/kWh (exaggerated to show the rate):
    // 100 × 1 × 1,23 = 123 € (with the energy's 6 % it would be 106 €).
    const estimate = estimateCost(
      { fixedPerDay: 0, energy: { simple: 0 } },
      { simple: 100 },
      30,
      { powerKva: 6.9 },
      { perKwh: 0, normalPerKwh: 1, reducedPerDay: 0, normalPerDay: 0 },
    );
    expect(estimate.totalCents).toBe(12_300);
  });

  it('reads the IEC from the invoice lines as a 23 % charge', () => {
    const tax = (description: string, amountCents: number) =>
      ({ kind: 'tax', description, amountCents, quantity: 100, unit: 'kWh' }) as const;
    const breakdown = breakdownFromLines(
      [
        {
          kind: 'energy',
          description: 'Energia',
          amountCents: 2000,
          quantity: 100,
          unit: 'kWh',
          unitPrice: '0.2',
        },
        tax('Imposto Especial Consumo', 10),
        tax('Financiamento Tarifa Social', 5),
      ],
      30,
    );
    expect(breakdown?.common.normalPerKwh).toBeCloseTo(0.001, 10);
    expect(breakdown?.common.perKwh).toBeCloseTo(0.0005, 10);
  });

  it('weights the power term by its days when the price changes within the period', () => {
    const power = (description: string, quantity: number, unitPrice: string) =>
      ({
        kind: 'power',
        description,
        amountCents: Math.round(quantity * Number(unitPrice) * 100),
        quantity,
        unit: 'day',
        unitPrice,
      }) as const;
    const breakdown = breakdownFromLines(
      [
        {
          kind: 'energy',
          description: 'Energia',
          amountCents: 2000,
          quantity: 100,
          unit: 'kWh',
          unitPrice: '0.2',
        },
        power('Potência Contratada', 11, '0.12'),
        power('Potência Contratada', 20, '0.26'),
        power('Redes Potência Contratada', 11, '0.3436'),
        power('Redes Potência Contratada', 20, '0.3436'),
      ],
      31,
    );
    expect(breakdown?.prices.fixedPerDay).toBeCloseTo((11 * 0.12 + 20 * 0.26) / 31 + 0.3436, 10);
  });

  it('needs a price for every period with consumption', () => {
    expect(() =>
      estimateCost({ fixedPerDay: 0, energy: { simple: 0.2 } }, { empty: 10 }, 30, {
        powerKva: 6.9,
      }),
    ).toThrow();
  });
});

// PLAN.md §8: with the current contract's prices, the estimate must match real invoices ± 2 %.
const electricity = layoutFixtures('repsol').flatMap((fixture) =>
  fixture.qrs
    .map((qr, index) => ({
      name: `${fixture.name} #${index + 1}`,
      extraction: repsolParser.parse(fixture, qr),
      qr,
    }))
    .filter(({ extraction }) => extraction.sector === 'electricity'),
);

describe('estimate reproduces real electricity invoices (± 2 %)', () => {
  it.each(electricity)('$name', ({ extraction, qr }) => {
    const days = periodDays(extraction.periodStart!.value, extraction.periodEnd!.value);
    const breakdown = breakdownFromLines(extraction.lines, days);
    expect(breakdown).not.toBeNull();
    const estimate = estimateCost(
      breakdown!.prices,
      breakdown!.consumption,
      days,
      {
        powerKva: extraction.powerKva!.value,
      },
      breakdown!.common,
    );
    expect(Math.abs(estimate.totalCents - qr.totalCents) / qr.totalCents).toBeLessThanOrEqual(0.02);
  });
});
