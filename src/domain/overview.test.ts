import { describe, expect, it } from 'vitest';
import { contractsOverview, invoicesOverview } from './overview';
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

const TODAY = '2026-12-20';

describe('contractsOverview', () => {
  it('counts the active contracts and averages the last 12 months of invoices, as Início', () => {
    const overview = contractsOverview(
      [contract(), contract({ id: 'c2', active: false })],
      [
        invoice('before', '2025-12-10', 99900),
        invoice('a', '2026-01-10', 6000),
        invoice('b', '2026-12-05', 6000),
      ],
      [],
      TODAY,
    );
    expect(overview.activeCount).toBe(1);
    expect(overview.monthlyCents).toBe(1000);
  });

  it('has no average without invoices', () => {
    expect(contractsOverview([contract()], [], [], TODAY).monthlyCents).toBeNull();
  });

  it('shows the loyalty that ends first, from today on', () => {
    const overview = contractsOverview(
      [
        contract({ loyaltyEndDate: '2027-06-30' }),
        contract({ id: 'c2', loyaltyEndDate: '2027-01-19' }),
        contract({ id: 'c3', loyaltyEndDate: '2026-01-01' }),
        contract({ id: 'c4', loyaltyEndDate: '2026-12-31', active: false }),
      ],
      [],
      [],
      TODAY,
    );
    expect(overview.loyalty).toEqual({
      kind: 'next',
      contractId: 'c2',
      endDate: '2027-01-19',
      days: 30,
    });
  });

  it('tells apart loyalties all ended from none recorded', () => {
    const ended = contractsOverview([contract({ loyaltyEndDate: '2026-01-01' })], [], [], TODAY);
    expect(ended.loyalty).toEqual({ kind: 'ended' });
    expect(contractsOverview([contract()], [], [], TODAY).loyalty).toEqual({ kind: 'none' });
  });

  it('shows the warranty that ends first, of an item still in use', () => {
    const overview = contractsOverview(
      [],
      [],
      [
        { id: 'w1', product: 'Frigorífico', deliveryDate: '2025-03-01', months: 36 },
        { id: 'w2', product: 'Torradeira', deliveryDate: '2024-01-10', months: 36 },
        {
          id: 'w3',
          product: 'Micro-ondas',
          deliveryDate: '2024-01-05',
          months: 36,
          retiredOn: '2026-05-01',
        },
        { id: 'w4', product: 'Ferro', deliveryDate: '2022-01-01', months: 36 },
        { id: 'w5', product: 'Mesa' },
      ],
      TODAY,
    );
    expect(overview.warranty).toEqual({
      itemId: 'w2',
      product: 'Torradeira',
      endDate: '2027-01-10',
      days: 21,
    });
  });
});

describe('invoicesOverview', () => {
  const monthly = [
    invoice('a', '2026-08-05', 4999),
    invoice('b', '2026-09-05', 4999),
    invoice('c', '2026-10-05', 5199, { createdAt: '2026-12-01T09:00:00.000Z' }),
  ];

  it('counts this year, finds the last added and the invoices that have not arrived', () => {
    const overview = invoicesOverview([contract()], monthly, TODAY);
    expect(overview.yearCount).toBe(3);
    expect(overview.last?.id).toBe('c');
    // November and December were due on the 5th: neither has been added.
    expect(overview.missing.map((forecast) => forecast.issueDate)).toEqual([
      '2026-11-05',
      '2026-12-05',
    ]);
  });

  it('leaves out a forecast whose day has not come', () => {
    const overview = invoicesOverview([contract()], monthly, '2026-11-04');
    expect(overview.missing.map((forecast) => forecast.issueDate)).toEqual([]);
  });

  it('leaves out an ended contract', () => {
    const overview = invoicesOverview([contract({ active: false })], monthly, TODAY);
    expect(overview.missing).toEqual([]);
  });
});
