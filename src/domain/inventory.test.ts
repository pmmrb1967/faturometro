import { describe, expect, it } from 'vitest';
import { buildInventory, mainPhoto } from './inventory';
import type { HouseholdItem } from './types';

// Synthetic data only.
const CREATED = '2026-01-01T00:00:00.000Z';
function item(id: string, extra: Partial<HouseholdItem> = {}): HouseholdItem {
  return { id, updatedAt: CREATED, product: id, createdAt: CREATED, ...extra };
}

const items = [
  item('Torradeira', { room: 'cozinha', category: 'small_appliance', priceCents: 3000 }),
  item('Frigorífico', {
    room: 'Cozinha',
    category: 'large_appliance',
    priceCents: 80000,
    currentValueCents: 40000,
  }),
  item('Televisão', { room: 'Sala', category: 'electronics', currentValueCents: 20000 }),
  item('Cadeira', { category: 'furniture' }),
  item('Micro-ondas', { room: 'Cozinha', priceCents: 9000, retiredOn: '2026-06-01' }),
];

describe('buildInventory', () => {
  it('groups by room (one room whatever the case, those without one last), items by name', () => {
    const inventory = buildInventory(items, { groupBy: 'room', includeRetired: false });
    expect(inventory.groups.map((group) => [group.key, group.items.map((i) => i.id)])).toEqual([
      ['cozinha', ['Frigorífico', 'Torradeira']],
      ['Sala', ['Televisão']],
      ['', ['Cadeira']],
    ]);
    expect(inventory).toMatchObject({
      count: 4,
      priceCents: 83000,
      withoutPrice: 2,
      currentValueCents: 60000,
      withoutCurrentValue: 2,
    });
    expect(inventory.groups[0]).toMatchObject({ count: 2, priceCents: 83000 });
  });

  it('includes the retired only when asked', () => {
    const inventory = buildInventory(items, { groupBy: 'room', includeRetired: true });
    expect(inventory.count).toBe(5);
    expect(inventory.priceCents).toBe(92000);
  });

  it('keeps only the rooms chosen, ignoring case', () => {
    const inventory = buildInventory(items, {
      groupBy: 'room',
      includeRetired: false,
      rooms: ['COZINHA', ''],
    });
    expect(inventory.groups.map((group) => group.key)).toEqual(['cozinha', '']);
  });

  it('groups by category in the usual order, those without one last', () => {
    const inventory = buildInventory(items, { groupBy: 'category', includeRetired: true });
    expect(inventory.groups.map((group) => group.key)).toEqual([
      'large_appliance',
      'small_appliance',
      'electronics',
      'furniture',
      '',
    ]);
  });
});

describe('mainPhoto', () => {
  it('prefers a photo of the item itself', () => {
    expect(
      mainPhoto({
        photos: [
          { fileHash: 'label', kind: 'label' },
          { fileHash: 'item', kind: 'item' },
        ],
      }),
    ).toBe('item');
    expect(mainPhoto({ photos: [{ fileHash: 'label', kind: 'label' }] })).toBe('label');
    expect(mainPhoto({})).toBeUndefined();
  });
});
