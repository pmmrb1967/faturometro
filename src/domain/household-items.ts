/**
 * Household items (Contratos → "Bens e garantias"): which ones each filter
 * shows, the rooms already used, and whether a new item likely still has its
 * legal warranty. Pure: no React, no database.
 */
import type { HouseholdItem, ItemCategory, RetiredReason } from './types';
import { addMonthsToDate, hasWarranty, WARRANTY_MONTHS, warrantyEnd } from './warranty';

export const ITEM_CATEGORIES: readonly ItemCategory[] = [
  'large_appliance',
  'small_appliance',
  'electronics',
  'computing',
  'furniture',
  'other',
];

export const RETIRED_REASONS: readonly RetiredReason[] = ['broken', 'sold', 'given', 'other'];

/**
 * In use (every item not retired); in use with a warranty still running; in
 * use with none (ended or never recorded); retired.
 */
export type ItemFilter = 'inUse' | 'underWarranty' | 'outOfWarranty' | 'retired';

export const ITEM_FILTERS: readonly ItemFilter[] = [
  'inUse',
  'underWarranty',
  'outOfWarranty',
  'retired',
];

type FilterFields = Pick<HouseholdItem, 'deliveryDate' | 'months' | 'retiredOn'>;

/** Whether the item is in use and its warranty still runs on `today`. */
export function underWarranty(item: FilterFields, today: string): boolean {
  return !item.retiredOn && hasWarranty(item) && warrantyEnd(item) >= today;
}

export function matchesFilter(item: FilterFields, filter: ItemFilter, today: string): boolean {
  switch (filter) {
    case 'inUse':
      return !item.retiredOn;
    case 'underWarranty':
      return underWarranty(item, today);
    case 'outOfWarranty':
      return !item.retiredOn && !underWarranty(item, today);
    case 'retired':
      return item.retiredOn !== undefined;
  }
}

/** How many items each filter shows. */
export function filterCounts(
  items: readonly FilterFields[],
  today: string,
): Record<ItemFilter, number> {
  const counts: Record<ItemFilter, number> = {
    inUse: 0,
    underWarranty: 0,
    outOfWarranty: 0,
    retired: 0,
  };
  for (const item of items) {
    for (const filter of ITEM_FILTERS) if (matchesFilter(item, filter, today)) counts[filter]++;
  }
  return counts;
}

/** The rooms already written, once each (ignoring case and spaces), in alphabetical order. */
export function roomSuggestions(items: readonly Pick<HouseholdItem, 'room'>[]): string[] {
  const byKey = new Map<string, string>();
  for (const item of items) {
    const room = item.room?.trim();
    if (room && !byKey.has(room.toLocaleLowerCase('pt')))
      byKey.set(room.toLocaleLowerCase('pt'), room);
  }
  return [...byKey.values()].sort((a, b) => a.localeCompare(b, 'pt'));
}

/**
 * Whether the form starts with "Tem garantia" on: bought less than 3 years ago
 * (the legal term of a new good), or no date given yet.
 */
export function warrantyLikely(purchaseDate: string | undefined, today: string): boolean {
  if (!purchaseDate) return true;
  return addMonthsToDate(purchaseDate, WARRANTY_MONTHS.new) >= today;
}
