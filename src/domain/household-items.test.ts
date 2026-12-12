import { describe, expect, it } from 'vitest';
import {
  filterCounts,
  matchesFilter,
  roomSuggestions,
  underWarranty,
  warrantyLikely,
} from './household-items';

const TODAY = '2026-12-12';
const running = { deliveryDate: '2025-01-10', months: 36 };
const ended = { deliveryDate: '2020-01-10', months: 36 };
const none = {};
const retired = { deliveryDate: '2025-01-10', months: 36, retiredOn: '2026-06-01' };

describe('underWarranty', () => {
  it('is true only for an item in use whose warranty still runs', () => {
    expect(underWarranty(running, TODAY)).toBe(true);
    expect(underWarranty(ended, TODAY)).toBe(false);
    expect(underWarranty(none, TODAY)).toBe(false);
    expect(underWarranty(retired, TODAY)).toBe(false);
  });

  it('still counts the last day of the warranty', () => {
    expect(underWarranty({ deliveryDate: '2023-12-12', months: 36 }, TODAY)).toBe(true);
    expect(underWarranty({ deliveryDate: '2023-12-11', months: 36 }, TODAY)).toBe(false);
  });
});

describe('matchesFilter', () => {
  it('shows every item in use, those with and without a warranty, and the retired', () => {
    const items = { running, ended, none, retired };
    const shown = (filter: Parameters<typeof matchesFilter>[1]) =>
      Object.entries(items)
        .filter(([, item]) => matchesFilter(item, filter, TODAY))
        .map(([name]) => name);
    expect(shown('inUse')).toEqual(['running', 'ended', 'none']);
    expect(shown('underWarranty')).toEqual(['running']);
    expect(shown('outOfWarranty')).toEqual(['ended', 'none']);
    expect(shown('retired')).toEqual(['retired']);
  });
});

describe('filterCounts', () => {
  it('counts each filter', () => {
    expect(filterCounts([running, ended, none, retired], TODAY)).toEqual({
      inUse: 3,
      underWarranty: 1,
      outOfWarranty: 2,
      retired: 1,
    });
  });
});

describe('roomSuggestions', () => {
  it('lists each room once, trimmed, in alphabetical order', () => {
    expect(
      roomSuggestions([
        { room: 'Sala' },
        { room: ' cozinha ' },
        { room: 'Cozinha' },
        {},
        { room: '  ' },
        { room: 'Escritório' },
      ]),
    ).toEqual(['cozinha', 'Escritório', 'Sala']);
  });
});

describe('warrantyLikely', () => {
  it('is on for purchases of less than 3 years and with no date', () => {
    expect(warrantyLikely(undefined, TODAY)).toBe(true);
    expect(warrantyLikely('2024-01-01', TODAY)).toBe(true);
    expect(warrantyLikely('2023-12-12', TODAY)).toBe(true);
    expect(warrantyLikely('2023-12-11', TODAY)).toBe(false);
  });
});
