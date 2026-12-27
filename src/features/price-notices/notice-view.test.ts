import { describe, expect, it } from 'vitest';
import { announcedText, checkText, noticePrices } from './notice-view';

describe('price notice texts', () => {
  it('lists the announced prices', () => {
    expect(
      noticePrices(
        { effectiveDate: '2026-05-01', fixedPerDay: '0.5000', energy: { simple: '0.123450' } },
        'electricity',
      ),
    ).toBe('Potência: 0,5000 €/dia · Energia: 0,12345 €/kWh');
  });

  it('suggests contesting an announced rise only for what is above it', () => {
    const rise = { effectiveDate: '2026-05-01', above: [], others: false };
    expect(announcedText(rise, 'electricity')).toBe(
      'A subida de preços foi anunciada na carta com efeitos a 01-05-2026.',
    );
    expect(announcedText({ ...rise, above: ['fixed'], others: true }, 'electricity')).toMatch(
      /acima do anunciado \(Potência\).*Contestar um aumento.*confirma-as na carta/,
    );
  });

  it('says what the invoice charges against what was announced', () => {
    expect(
      checkText(
        { what: 'fixed', announced: '0.1000', billed: '0.110000', differenceCents: 30 },
        'gas',
      ),
    ).toMatch(
      /^Termo fixo: a fatura cobra 0,1100 €\/dia, acima dos 0,1000 €\/dia anunciados \(mais 0,30\s€ nesta fatura, sem IVA\)\.$/,
    );
    expect(
      checkText(
        { what: 'simple', announced: '0.120000', billed: '0.120000', differenceCents: 0 },
        'electricity',
      ),
    ).toBe('Energia: 0,1200 €/kWh, como anunciado.');
    expect(checkText({ what: 'empty', announced: '0.09' }, 'electricity')).toMatch(/não consegui/);
  });
});
