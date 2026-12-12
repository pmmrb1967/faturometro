/**
 * The home contents inventory ("Inventário do recheio"): the household items
 * chosen, grouped by room or by category, with what they cost and what the
 * user thinks they are worth today. For the home insurance: it is not a
 * valuation (no depreciation, no rules of a policy). Pure: no React, no database.
 */
import type { Cents } from '../lib/money';
import type { HouseholdItem, ItemCategory } from './types';

export type InventoryGroupBy = 'room' | 'category';

export interface InventoryOptions {
  groupBy: InventoryGroupBy;
  includeRetired: boolean;
  /** Only these rooms ('' for items without one); all when absent. */
  rooms?: readonly string[];
}

export interface InventoryTotals {
  count: number;
  /** Sum of the purchase prices written. */
  priceCents: Cents;
  /** Items without a purchase price. */
  withoutPrice: number;
  /** Sum of the user's own estimates of today's value. */
  currentValueCents: Cents;
  /** Items without that estimate. */
  withoutCurrentValue: number;
}

export interface InventoryGroup extends InventoryTotals {
  /** The room, or the category; '' for items without one. */
  key: string;
  items: HouseholdItem[];
}

export interface Inventory extends InventoryTotals {
  groups: InventoryGroup[];
}

/** The room as written, trimmed ('' when none). */
export function roomOf(item: Pick<HouseholdItem, 'room'>): string {
  return item.room?.trim() ?? '';
}

function totals(items: readonly HouseholdItem[]): InventoryTotals {
  let priceCents = 0;
  let currentValueCents = 0;
  let withoutPrice = 0;
  let withoutCurrentValue = 0;
  for (const item of items) {
    if (item.priceCents === undefined) withoutPrice++;
    else priceCents += item.priceCents;
    if (item.currentValueCents === undefined) withoutCurrentValue++;
    else currentValueCents += item.currentValueCents;
  }
  return { count: items.length, priceCents, withoutPrice, currentValueCents, withoutCurrentValue };
}

const CATEGORY_ORDER: readonly (ItemCategory | '')[] = [
  'large_appliance',
  'small_appliance',
  'electronics',
  'computing',
  'furniture',
  'other',
  '',
];

/**
 * The items chosen, grouped: rooms in alphabetical order (those without a room
 * last), categories in their usual order; items by name in each group.
 */
export function buildInventory(
  items: readonly HouseholdItem[],
  options: InventoryOptions,
): Inventory {
  const rooms = options.rooms
    ? new Set(options.rooms.map((room) => room.toLocaleLowerCase('pt')))
    : null;
  const chosen = items.filter(
    (item) =>
      (options.includeRetired || !item.retiredOn) &&
      (!rooms || rooms.has(roomOf(item).toLocaleLowerCase('pt'))),
  );

  const byKey = new Map<string, HouseholdItem[]>();
  // Rooms written in different cases are one room, named as first written.
  const names = new Map<string, string>();
  for (const item of chosen) {
    const raw = options.groupBy === 'room' ? roomOf(item) : (item.category ?? '');
    const id = raw.toLocaleLowerCase('pt');
    if (!names.has(id)) names.set(id, raw);
    const group = byKey.get(id);
    if (group) group.push(item);
    else byKey.set(id, [item]);
  }

  const order = (key: string): [number, string] => {
    if (options.groupBy === 'category') {
      const index = CATEGORY_ORDER.indexOf(key as ItemCategory | '');
      return [index < 0 ? CATEGORY_ORDER.length : index, key];
    }
    return [key === '' ? 1 : 0, key];
  };
  const groups = [...byKey.entries()]
    .sort(([a], [b]) => {
      const [rankA, nameA] = order(a);
      const [rankB, nameB] = order(b);
      return rankA - rankB || nameA.localeCompare(nameB, 'pt');
    })
    .map(([id, groupItems]) => ({
      key: names.get(id) ?? id,
      items: [...groupItems].sort((a, b) => a.product.localeCompare(b.product, 'pt')),
      ...totals(groupItems),
    }));

  return { groups, ...totals(chosen) };
}

/** The photo that best shows the item: the first of the item itself, else the first one. */
export function mainPhoto(item: Pick<HouseholdItem, 'photos'>): string | undefined {
  const photos = item.photos ?? [];
  return (photos.find((photo) => photo.kind === 'item') ?? photos[0])?.fileHash;
}
