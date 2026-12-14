import { describe, expect, it } from 'vitest';
import { checkInvoices, periods2027Notice } from './eredes-check';
import type {
  ConsumptionDay,
  ConsumptionProfile,
  Contract,
  Invoice,
  InvoiceLine,
  Reading,
} from './types';

const META = { updatedAt: '2026-01-01T00:00:00.000Z' };
const split = (empty: number, rest: number) => ({ empty, full: rest, peak: 0 });

/** `count` days from `from`, 10 kWh each (empty: 4 kWh now, 3,5 kWh in 2027). */
function days(from: string, count: number, estimatedWh = 0): ConsumptionDay[] {
  const result: ConsumptionDay[] = [];
  const date = new Date(`${from}T00:00:00Z`);
  for (let i = 0; i < count; i++) {
    result.push({
      date: date.toISOString().slice(0, 10),
      wh: 10_000,
      ...(estimatedWh ? { estimatedWh } : {}),
      split: {
        'pre-2027': { daily: split(4000, 6000), weekly: split(4000, 6000) },
        '2027': { daily: split(3500, 6500), weekly: split(3500, 6500) },
      },
    });
    date.setUTCDate(date.getUTCDate() + 1);
  }
  return result;
}

function profile(list: ConsumptionDay[]): ConsumptionProfile {
  return {
    ...META,
    id: 'p',
    supplyPointId: 'PT0001',
    dateFrom: list[0]!.date,
    dateTo: list.at(-1)!.date,
    days: list,
    missingQuarters: 0,
    importedAt: '2026-01-01T00:00:00.000Z',
  };
}

function invoice(id: string, issueDate: string, periodStart: string, periodEnd: string): Invoice {
  return {
    ...META,
    id,
    contractId: 'c1',
    providerId: 'p1',
    fileHash: id,
    docType: 'FT',
    issueDate,
    periodStart,
    periodEnd,
    totalCents: 5000,
    qrStatus: 'ok',
    validation: 'passed',
    sources: {},
    confidence: {},
    createdAt: `${issueDate}T10:00:00.000Z`,
  };
}

function reading(
  invoiceId: string,
  quantity: number,
  readingType: Reading['readingType'],
  n = 0,
): Reading {
  return {
    ...META,
    id: `${invoiceId}-r${n}`,
    invoiceId,
    contractId: 'c1',
    quantity,
    unit: 'kWh',
    readingType,
    dateFrom: '2026-03-01',
    dateTo: '2026-03-30',
  };
}

function energyLine(invoiceId: string, quantity: number): InvoiceLine {
  return {
    ...META,
    id: `${invoiceId}-l${quantity}`,
    invoiceId,
    kind: 'energy',
    description: 'Energia',
    amountCents: 1000,
    quantity,
    unit: 'kWh',
  };
}

// March 2026: 30 days, 300 kWh.
const MARCH = invoice('i1', '2026-04-05', '2026-03-01', '2026-03-30');
const year = profile(days('2026-01-01', 365));

describe('checkInvoices', () => {
  it('flags an estimated invoice that bills more than E-Redes recorded', () => {
    const [row] = checkInvoices([MARCH], [reading('i1', 360, 'estimated')], [], year);
    expect(row).toMatchObject({
      invoiceId: 'i1',
      billedKwh: 360,
      eredesKwh: 300,
      differenceKwh: 60,
      estimated: true,
      overbilled: true,
      underbilled: false,
    });
  });

  it('needs at least 20 kWh and 10 % more', () => {
    const check = (billed: number, period = MARCH) =>
      checkInvoices([period], [reading(period.id, billed, 'estimated')], [], year)[0]?.overbilled;
    expect(check(325)).toBe(false); // 25 kWh, 8 %
    const half = invoice('i2', '2026-04-05', '2026-03-01', '2026-03-15'); // 150 kWh
    expect(check(170, half)).toBe(true); // 20 kWh, 13 %
    expect(check(169, half)).toBe(false); // 19 kWh
  });

  it('never flags a real reading (it may carry a catch-up of earlier estimates)', () => {
    const [row] = checkInvoices([MARCH], [reading('i1', 360, 'real')], [], year);
    expect(row).toMatchObject({ estimated: false, overbilled: false, differenceKwh: 60 });
  });

  it('does not flag when E-Redes itself estimated more than 5 % of the period', () => {
    const estimated = profile(days('2026-01-01', 365, 600)); // 6 %
    const [row] = checkInvoices([MARCH], [reading('i1', 360, 'estimated')], [], estimated);
    expect(row?.overbilled).toBe(false);
  });

  it('leaves out invoices the profile does not fully cover', () => {
    const partial = profile(days('2026-03-02', 60));
    expect(checkInvoices([MARCH], [reading('i1', 360, 'estimated')], [], partial)).toEqual([]);
    const noPeriod = { ...MARCH, periodStart: undefined };
    expect(checkInvoices([noPeriod], [reading('i1', 360, 'estimated')], [], year)).toEqual([]);
  });

  it('uses the energy lines when the invoice has no readings', () => {
    const [row] = checkInvoices([MARCH], [], [energyLine('i1', 200), energyLine('i1', 160)], year);
    expect(row).toMatchObject({ billedKwh: 360, estimated: false, overbilled: false });
  });

  it('adds the readings of every period and ignores m3', () => {
    const [row] = checkInvoices(
      [MARCH],
      [
        reading('i1', 200, 'estimated', 1),
        reading('i1', 160, 'real', 2),
        { ...reading('i1', 50, 'estimated', 3), unit: 'm3' },
      ],
      [],
      year,
    );
    expect(row).toMatchObject({ billedKwh: 360, estimated: true, overbilled: true });
  });

  it('notes an estimated invoice that billed less (a catch-up is coming)', () => {
    const [row] = checkInvoices([MARCH], [reading('i1', 240, 'estimated')], [], year);
    expect(row).toMatchObject({ differenceKwh: -60, overbilled: false, underbilled: true });
  });

  it('lists the newest first', () => {
    const april = invoice('i2', '2026-05-05', '2026-03-31', '2026-04-29');
    const rows = checkInvoices(
      [MARCH, april],
      [reading('i1', 300, 'real'), reading('i2', 300, 'real')],
      [],
      year,
    );
    expect(rows.map((row) => row.invoiceId)).toEqual(['i2', 'i1']);
  });
});

function contract(
  electricity?: Contract['electricity'],
  sector: Contract['sector'] = 'electricity',
): Contract {
  return {
    ...META,
    id: 'c1',
    providerId: 'p1',
    sector,
    label: 'Luz',
    active: true,
    createdAt: '2026-01-01T00:00:00.000Z',
    ...(electricity ? { electricity } : {}),
  };
}

describe('periods2027Notice', () => {
  const bi = contract({ powerKva: 6.9, cycle: 'bi', socialTariff: false });

  it('only for bi and tri-horária electricity contracts', () => {
    expect(
      periods2027Notice(
        contract({ powerKva: 6.9, cycle: 'simple', socialTariff: false }),
        undefined,
        '2026-12-31',
      ),
    ).toBeNull();
    expect(periods2027Notice(contract(undefined, 'gas'), undefined, '2026-12-31')).toBeNull();
    expect(periods2027Notice(bi, undefined, '2026-12-31')).toEqual({
      cycleType: 'daily',
      tri: false,
    });
    expect(
      periods2027Notice(
        contract({ powerKva: 6.9, cycle: 'tri', cycleType: 'weekly', socialTariff: false }),
        undefined,
        '2026-12-31',
      ),
    ).toEqual({ cycleType: 'weekly', tri: true });
  });

  it('with a year of consumption, the kWh a year that leave the empty hours', () => {
    expect(periods2027Notice(bi, year, '2026-12-31')).toEqual({
      cycleType: 'daily',
      tri: false,
      kwhLeavingEmpty: 183,
    });
    expect(periods2027Notice(bi, profile(days('2026-09-23', 100)), '2026-12-31')).toEqual({
      cycleType: 'daily',
      tri: false,
    });
  });
});
