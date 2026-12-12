import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createRepositories, type Repositories } from '../../db/repositories';
import { ProfileDb } from '../../db/schema';
import { createAccountKeys } from '../../lib/crypto';
import { restoreItem, retireItem, saveItem, saveWarranty } from './save';

let db: ProfileDb;
let repos: Repositories;

beforeEach(async () => {
  db = new ProfileDb(crypto.randomUUID());
  repos = createRepositories(db, (await createAccountKeys('x', 1_000)).masterKey);
});

afterEach(async () => {
  await db.delete();
});

// Synthetic data only.
describe('saveItem', () => {
  it('stores an item without a warranty, dropping empty text', async () => {
    const saved = await saveItem(repos, {
      details: {
        product: ' Frigorífico ',
        category: 'large_appliance',
        brand: 'Marca',
        model: '',
        room: 'Cozinha',
        currentValueCents: 30000,
      },
      warranty: null,
    });
    const stored = await repos.warranties.get(saved.id);
    expect(stored).toMatchObject({
      product: 'Frigorífico',
      category: 'large_appliance',
      brand: 'Marca',
      room: 'Cozinha',
      currentValueCents: 30000,
    });
    expect(stored).not.toHaveProperty('model');
    expect(stored).not.toHaveProperty('deliveryDate');
    expect(stored).not.toHaveProperty('months');
  });

  it('removes the warranty when it is turned off, and keeps photos and retirement', async () => {
    const first = await saveItem(repos, {
      details: { product: 'Televisão', purchaseDate: '2025-02-01' },
      warranty: { deliveryDate: '2025-02-03', months: 36 },
    });
    await repos.warranties.put({
      ...first,
      photos: [{ fileHash: 'abc', kind: 'item' }],
      retiredOn: '2026-10-01',
      retiredReason: 'broken',
    });
    const existing = (await repos.warranties.get(first.id))!;
    await saveItem(repos, {
      existing,
      details: { product: 'Televisão da sala', purchaseDate: '2025-02-01' },
      warranty: null,
    });
    const stored = (await repos.warranties.get(first.id))!;
    expect(stored.product).toBe('Televisão da sala');
    expect(stored.deliveryDate).toBeUndefined();
    expect(stored.months).toBeUndefined();
    expect(stored.photos).toEqual([{ fileHash: 'abc', kind: 'item' }]);
    expect(stored.retiredOn).toBe('2026-10-01');
    expect(stored.createdAt).toBe(first.createdAt);
  });
});

describe('saveWarranty (purchase form)', () => {
  it('keeps the details the purchase form does not show', async () => {
    const first = await saveItem(repos, {
      details: { product: 'Robô de cozinha', brand: 'Marca', room: 'Cozinha' },
      warranty: { deliveryDate: '2026-11-01', months: 36 },
      transactionId: 't1',
    });
    await saveWarranty(repos, {
      existing: first,
      value: {
        product: 'Robô de cozinha',
        seller: 'Loja',
        deliveryDate: '2026-11-02',
        term: 'new',
        otherMonths: '',
        notes: '',
        file: null,
      },
      purchaseDate: '2026-11-01',
      priceCents: 99900,
      transactionId: 't1',
    });
    expect(await repos.warranties.get(first.id)).toMatchObject({
      brand: 'Marca',
      room: 'Cozinha',
      seller: 'Loja',
      deliveryDate: '2026-11-02',
      months: 36,
      priceCents: 99900,
      transactionId: 't1',
    });
  });
});

describe('retireItem and restoreItem', () => {
  it('retires an item and puts it back in use', async () => {
    const item = await saveItem(repos, {
      details: { product: 'Micro-ondas' },
      warranty: null,
    });
    await retireItem(repos, item, '2026-12-01', 'broken');
    const retired = (await repos.warranties.get(item.id))!;
    expect(retired).toMatchObject({ retiredOn: '2026-12-01', retiredReason: 'broken' });
    await restoreItem(repos, retired);
    const back = (await repos.warranties.get(item.id))!;
    expect(back.retiredOn).toBeUndefined();
    expect(back.retiredReason).toBeUndefined();
  });
});
