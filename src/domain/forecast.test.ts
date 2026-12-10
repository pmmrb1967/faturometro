import { describe, expect, it } from 'vitest';
import { forecastInvoices } from './forecast';
import { monthSummary } from './month';
import type { Contract, Invoice } from './types';

const META = { updatedAt: '2026-01-01T00:00:00.000Z' };

function contract(overrides: Partial<Contract> = {}): Contract {
  return {
    ...META,
    id: 'c1',
    providerId: 'p1',
    sector: 'telecom',
    label: 'Internet',
    active: true,
    createdAt: '2026-01-01T00:00:00.000Z',
    ...overrides,
  };
}

function invoice(
  id: string,
  issueDate: string,
  totalCents: number,
  extra: Partial<Invoice> = {},
): Invoice {
  return {
    ...META,
    id,
    contractId: 'c1',
    providerId: 'p1',
    fileHash: id,
    docType: 'FT',
    issueDate,
    totalCents,
    qrStatus: 'ok',
    validation: 'passed',
    sources: {},
    confidence: {},
    createdAt: `${issueDate}T10:00:00.000Z`,
    ...extra,
  };
}

const monthly = [
  invoice('a', '2026-08-05', 4999, { dueDate: '2026-08-20' }),
  invoice('b', '2026-09-05', 4999, { dueDate: '2026-09-20' }),
  invoice('c', '2026-10-05', 5199, { dueDate: '2026-10-20' }),
];

describe('forecastInvoices', () => {
  it('the next invoices at the usual rhythm, on the same day of the month, for 12 months', () => {
    const forecasts = forecastInvoices([contract()], monthly, '2026-10-26');
    expect(forecasts.map((forecast) => forecast.date)).toEqual([
      '2026-11-20',
      '2026-12-20',
      '2027-01-20',
      '2027-02-20',
      '2027-03-20',
      '2027-04-20',
      '2027-05-20',
      '2027-06-20',
      '2027-07-20',
      '2027-08-20',
      '2027-09-20',
      '2027-10-20',
    ]);
    // Fixed-price sectors: the latest invoice.
    expect(forecasts[0]).toMatchObject({
      contractId: 'c1',
      issueDate: '2026-11-05',
      hasDueDate: true,
      debit: false,
      amountCents: 5199,
    });
  });

  it('two invoices are enough; without a due date, the issue date', () => {
    const forecasts = forecastInvoices(
      [contract()],
      [invoice('a', '2026-09-05', 1000), invoice('b', '2026-10-05', 1000)],
      '2026-10-26',
      1,
    );
    expect(forecasts).toEqual([
      {
        contractId: 'c1',
        issueDate: '2026-11-05',
        date: '2026-11-05',
        hasDueDate: false,
        debit: false,
        amountCents: 1000,
      },
    ]);
  });

  it('nothing with a single invoice, or for a contract that ended', () => {
    expect(forecastInvoices([contract()], monthly.slice(-1), '2026-10-26')).toEqual([]);
    expect(forecastInvoices([contract({ active: false })], monthly, '2026-10-26')).toEqual([]);
  });

  it('includes this month when the invoice has not come yet', () => {
    const forecasts = forecastInvoices([contract()], monthly.slice(0, 2), '2026-10-26', 0);
    expect(forecasts.map((forecast) => forecast.date)).toEqual(['2026-10-20']);
  });

  it('direct debit: the debit day, from the invoices or from the contract', () => {
    const printed = monthly.map((item) => ({
      ...item,
      directDebitDate: `${item.issueDate.slice(0, 8)}23`,
    }));
    expect(forecastInvoices([contract()], printed, '2026-10-26', 1)[0]).toMatchObject({
      date: '2026-11-23',
      debit: true,
    });
    expect(
      forecastInvoices([contract({ directDebit: true })], monthly, '2026-10-26', 1)[0],
    ).toMatchObject({ date: '2026-11-20', debit: true });
  });

  it('a receipt issued a few days after the debit: the next debit, before the next receipt', () => {
    const receipts = [
      invoice('r1', '2026-09-30', 1843, { directDebitDate: '2026-09-28' }),
      invoice('r2', '2026-10-30', 1843, { directDebitDate: '2026-10-28' }),
      invoice('r3', '2026-12-02', 1843, { directDebitDate: '2026-11-30' }),
    ];
    expect(forecastInvoices([contract()], receipts, '2026-12-10', 1)[0]).toMatchObject({
      issueDate: '2027-01-02',
      date: '2026-12-31',
      debit: true,
    });
    // A date long before the issue is a misreading, not when it is paid.
    const misread = monthly.map((item) => ({ ...item, dueDate: '2025-01-01' }));
    expect(forecastInvoices([contract()], misread, '2026-10-26', 1)[0]).toMatchObject({
      date: '2026-11-05',
      hasDueDate: false,
    });
  });

  it('consumption sectors: the invoice from the same time last year, else the latest average', () => {
    const electricity = contract({ sector: 'electricity' });
    const invoices = [
      invoice('w', '2025-11-04', 9000),
      invoice('x', '2026-08-05', 4000),
      invoice('y', '2026-09-05', 4200),
      invoice('z', '2026-10-05', 4500),
    ];
    const [november, december] = forecastInvoices([electricity], invoices, '2026-10-26', 2);
    expect(november?.amountCents).toBe(9000);
    // (4000 + 4200 + 4500) / 3, rounded to the cent.
    expect(december?.amountCents).toBe(4233);
  });

  it('credit notes are neither bills nor part of the rhythm', () => {
    const forecasts = forecastInvoices(
      [contract()],
      [...monthly, invoice('nc', '2026-10-20', -500)],
      '2026-10-26',
      1,
    );
    expect(forecasts[0]).toMatchObject({ issueDate: '2026-11-05', amountCents: 5199 });
  });

  it('usage-based statements (tolls): one a month, the average of the latest statements', () => {
    const tolls = contract({ sector: 'other', label: 'Via Verde', usageBased: true });
    // Each statement holds several invoices (one per issuer), all on the same day.
    const invoices = [
      invoice('a1', '2026-07-31', 1000),
      invoice('a2', '2026-07-31', 500),
      invoice('b1', '2026-08-31', 2000),
      invoice('b2', '2026-08-31', 400),
      invoice('c1', '2026-09-30', 900),
      invoice('c2', '2026-09-30', 300),
    ];
    const forecasts = forecastInvoices([tolls], invoices, '2026-10-26', 2);
    expect(forecasts.map((forecast) => [forecast.issueDate, forecast.amountCents])).toEqual([
      ['2026-10-30', 1700],
      ['2026-11-30', 1700],
      ['2026-12-30', 1700],
    ]);
  });

  it('a rhythm that is not whole months goes by days', () => {
    const forecasts = forecastInvoices(
      [contract()],
      [invoice('a', '2026-09-01', 1000), invoice('b', '2026-09-15', 1000)],
      '2026-09-20',
      0,
    );
    expect(forecasts.map((forecast) => forecast.issueDate)).toEqual(['2026-09-29']);
  });
});

describe('insurance', () => {
  const yearly = invoice('y', '2026-02-10', 32000, {
    periodStart: '2026-03-01',
    periodEnd: '2027-02-28',
    dueDate: '2026-03-01',
  });

  it('a single yearly receipt: the same receipt every year', () => {
    const forecasts = forecastInvoices([contract({ sector: 'insurance' })], [yearly], '2026-10-26');
    expect(forecasts).toEqual([
      {
        contractId: 'c1',
        issueDate: '2027-02-10',
        date: '2027-03-01',
        hasDueDate: true,
        debit: false,
        amountCents: 32000,
      },
    ]);
  });

  it('a single monthly or quarterly receipt: its period says how often it is paid', () => {
    const monthlyReceipt = invoice('m', '2026-10-01', 2700, {
      periodStart: '2026-10-01',
      periodEnd: '2026-10-31',
      dueDate: '2026-10-05',
    });
    const forecasts = forecastInvoices(
      [contract({ sector: 'insurance' })],
      [monthlyReceipt],
      '2026-10-26',
      3,
    );
    expect(forecasts.map((forecast) => [forecast.date, forecast.amountCents])).toEqual([
      ['2026-11-05', 2700],
      ['2026-12-05', 2700],
      ['2027-01-05', 2700],
    ]);
    const quarterlyReceipt = invoice('q', '2026-10-01', 8100, {
      periodStart: '2026-10-01',
      periodEnd: '2026-12-31',
    });
    expect(
      forecastInvoices([contract({ sector: 'insurance' })], [quarterlyReceipt], '2026-10-26').map(
        (forecast) => forecast.issueDate,
      ),
    ).toEqual(['2027-01-01', '2027-04-01', '2027-07-01', '2027-10-01']);
  });

  it('a receipt without a period, or an irregular one, is not enough', () => {
    const insurance = contract({ sector: 'insurance' });
    const noPeriod = invoice('n', '2026-10-01', 2700);
    const irregular = invoice('i', '2026-10-01', 2700, {
      periodStart: '2026-10-01',
      periodEnd: '2026-11-15',
    });
    expect(forecastInvoices([insurance], [noPeriod], '2026-10-26')).toEqual([]);
    expect(forecastInvoices([insurance], [irregular], '2026-10-26')).toEqual([]);
  });

  const renewal = { date: '2027-03-01', currentCents: 32000, nextCents: 34400 };

  it('the new premium of the renewal letter, from the renewal on', () => {
    const insurance = contract({ sector: 'insurance', insurance: { renewal } });
    expect(forecastInvoices([insurance], [yearly], '2026-10-26')[0]?.amountCents).toBe(34400);
  });

  it('monthly instalments go up in proportion, only from the renewal', () => {
    const insurance = contract({ sector: 'insurance', insurance: { renewal } });
    const instalments = ['2026-08-01', '2026-09-01', '2026-10-01'].map((day) =>
      invoice(day, day, 2700, { periodStart: day }),
    );
    const forecasts = forecastInvoices([insurance], instalments, '2026-10-26', 5);
    expect(forecasts.map((forecast) => [forecast.issueDate, forecast.amountCents])).toEqual([
      ['2026-11-01', 2700],
      ['2026-12-01', 2700],
      ['2027-01-01', 2700],
      ['2027-02-01', 2700],
      // 27,00 € × 344 / 320.
      ['2027-03-01', 2903],
    ]);
  });

  it('a receipt already at the new premium is not raised again', () => {
    const insurance = contract({ sector: 'insurance', insurance: { renewal } });
    const renewedReceipt = invoice('r', '2027-02-10', 34400, {
      periodStart: '2027-03-01',
      periodEnd: '2028-02-29',
      dueDate: '2027-03-01',
    });
    expect(forecastInvoices([insurance], [renewedReceipt], '2027-02-20', 24)[0]).toMatchObject({
      issueDate: '2028-02-10',
      amountCents: 34400,
    });
  });
});

describe('forecasts in the month', () => {
  it('count in the total and in what is left to pay, never as paid', () => {
    const forecasts = forecastInvoices([contract()], monthly.slice(0, 2), '2026-10-26');
    const october = monthSummary('2026-10', monthly.slice(0, 2), [], [], {
      today: '2026-10-26',
      forecasts,
    });
    expect(october.items).toEqual([
      {
        paymentId: 'forecast-c1-2026-10-05',
        kind: 'forecast',
        contractId: 'c1',
        date: '2026-10-20',
        hasDueDate: true,
        amountCents: 4999,
        late: true,
      },
    ]);
    expect(october).toMatchObject({ totalCents: 4999, toPayCents: 4999, forecastCents: 4999 });
  });

  it('the real invoice takes the place of its forecast', () => {
    const forecasts = forecastInvoices([contract()], monthly, '2026-10-26');
    const october = monthSummary('2026-10', monthly, [], [], { today: '2026-10-26', forecasts });
    expect(october.items.map((item) => item.kind)).toEqual(['invoice']);
    expect(october.forecastCents).toBe(0);
  });
});
