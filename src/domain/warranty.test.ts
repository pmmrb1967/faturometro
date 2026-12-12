import { describe, expect, it } from 'vitest';
import {
  addMonthsToDate,
  hasWarranty,
  sortWarranties,
  WARRANTY_MONTHS,
  warrantyEnd,
  warrantyMilestones,
  warrantyStatus,
  warrantyTerm,
} from './warranty';

describe('addMonthsToDate', () => {
  it('keeps the day, or takes the last day of a shorter month', () => {
    expect(addMonthsToDate('2024-01-15', 36)).toBe('2027-01-15');
    expect(addMonthsToDate('2024-01-31', 1)).toBe('2024-02-29');
    expect(addMonthsToDate('2024-02-29', 36)).toBe('2027-02-28');
    expect(addMonthsToDate('2025-08-31', 18)).toBe('2027-02-28');
  });
});

describe('warrantyStatus', () => {
  const washer = { deliveryDate: '2024-03-10', months: WARRANTY_MONTHS.new };

  it('runs for 3 years from delivery', () => {
    expect(warrantyEnd(washer)).toBe('2027-03-10');
    const status = warrantyStatus(washer, '2025-09-10');
    expect(status.state).toBe('active');
    expect(status.progress).toBeCloseTo(0.5, 1);
  });

  it('is ending in the last 60 days, and ended after its last day', () => {
    expect(warrantyStatus(washer, '2027-01-09').state).toBe('ending');
    expect(warrantyStatus(washer, '2027-03-10')).toMatchObject({ state: 'ending', daysLeft: 0 });
    expect(warrantyStatus(washer, '2027-03-11')).toMatchObject({
      state: 'ended',
      daysLeft: -1,
      progress: 1,
    });
  });
});

describe('sortWarranties', () => {
  it('shows the running ones first, the closest end first, then the ended ones', () => {
    const items = [
      { id: 'ended-old', product: 'A', deliveryDate: '2020-01-01', months: 36 },
      { id: 'later', product: 'B', deliveryDate: '2026-01-01', months: 36 },
      { id: 'sooner', product: 'C', deliveryDate: '2025-06-01', months: 18 },
      { id: 'ended-recent', product: 'D', deliveryDate: '2023-01-01', months: 18 },
    ];
    expect(sortWarranties(items, '2026-11-25').map((item) => item.id)).toEqual([
      'sooner',
      'later',
      'ended-recent',
      'ended-old',
    ]);
  });
});

describe('hasWarranty', () => {
  it('needs both the delivery date and the term', () => {
    expect(hasWarranty({ deliveryDate: '2025-01-01', months: 36 })).toBe(true);
    expect(hasWarranty({})).toBe(false);
    expect(hasWarranty({ deliveryDate: '2025-01-01' })).toBe(false);
    expect(hasWarranty({ months: 36 })).toBe(false);
  });
});

describe('sortWarranties with household items', () => {
  it('puts items without a warranty after the warranties, and retired items last', () => {
    const items = [
      { id: 'retired-old', product: 'Torradeira', retiredOn: '2025-03-01' },
      { id: 'tv', product: 'Televisão' },
      { id: 'running', product: 'Forno', deliveryDate: '2026-01-01', months: 36 },
      { id: 'fridge', product: 'Frigorífico' },
      { id: 'retired-recent', product: 'Micro-ondas', retiredOn: '2026-10-01' },
      { id: 'ended', product: 'Aspirador', deliveryDate: '2020-01-01', months: 36 },
    ];
    expect(sortWarranties(items, '2026-11-25').map((item) => item.id)).toEqual([
      'running',
      'ended',
      'fridge',
      'tv',
      'retired-recent',
      'retired-old',
    ]);
  });
});

describe('warrantyMilestones', () => {
  it('has the first 30 days, the 2 years of presumption and the end of a new good', () => {
    expect(warrantyMilestones({ deliveryDate: '2026-11-12', months: 36 })).toEqual([
      { kind: 'rejection', date: '2026-12-12' },
      { kind: 'presumption', date: '2028-11-12' },
      { kind: 'end', date: '2029-11-12' },
    ]);
  });

  it('presumes the defect for 1 year with the 18 months of a used good', () => {
    expect(warrantyMilestones({ deliveryDate: '2026-01-31', months: 18 })).toEqual([
      { kind: 'rejection', date: '2026-03-02' },
      { kind: 'presumption', date: '2027-01-31' },
      { kind: 'end', date: '2027-07-31' },
    ]);
  });

  it('only has the end of a term the user wrote', () => {
    expect(warrantyTerm({ months: 60 })).toBe('other');
    expect(warrantyMilestones({ deliveryDate: '2026-01-10', months: 60 })).toEqual([
      { kind: 'end', date: '2031-01-10' },
    ]);
  });
});
