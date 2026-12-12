import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createRepositories, type Repositories } from '../../db/repositories';
import { ProfileDb } from '../../db/schema';
import { createAccountKeys, encryptJson } from '../../lib/crypto';
import { addPhotos, removePhoto } from '../warranties/photos';
import { removeWarranty, saveItem } from '../warranties/save';
import { releaseDocuments } from './release';

let db: ProfileDb;
let repos: Repositories;
let key: CryptoKey;

beforeEach(async () => {
  db = new ProfileDb(crypto.randomUUID());
  key = (await createAccountKeys('x', 1_000)).masterKey;
  repos = createRepositories(db, key);
});

afterEach(async () => {
  await db.delete();
});

// Synthetic bytes only.
const bytes = (seed: number) => new Uint8Array([0xff, 0xd8, seed, 0xff, 0xd9]);

async function keep(fileHash: string, seed = 1) {
  await repos.documents.put({ fileHash, mime: 'image/jpeg', bytes: bytes(seed) });
}

async function rowOf(fileHash: string) {
  return db.documents.where('fileHash').equals(fileHash).first();
}

describe('releaseDocuments', () => {
  it('deletes a file nothing uses, and keeps one an invoice or another item uses', async () => {
    await keep('free', 1);
    await keep('invoice', 2);
    await keep('other-item', 3);
    await repos.invoices.put({ id: 'i1', fileHash: 'invoice' } as never);
    await saveItem(repos, {
      details: { product: 'Forno' },
      warranty: null,
    }).then((item) =>
      repos.warranties.put({ ...item, photos: [{ fileHash: 'other-item', kind: 'item' }] }),
    );

    expect(await releaseDocuments(repos, ['free', 'invoice', 'other-item', undefined])).toBe(1);
    expect(await repos.documents.getByFileHash('free')).toBeUndefined();
    expect(await repos.documents.stateOf('free')).toBeUndefined();
    expect(await repos.documents.getByFileHash('invoice')).toBeDefined();
    expect(await repos.documents.getByFileHash('other-item')).toBeDefined();
  });

  it('keeps a marker without contents; only files that left the device wait to be told', async () => {
    await keep('only-here', 1);
    await keep('sent', 2);
    const sent = (await rowOf('sent'))!;
    await repos.documents.markUploaded(sent.id);

    await releaseDocuments(repos, ['only-here', 'sent']);
    const marker = (await rowOf('sent'))!;
    expect(marker.deletedAt).toBeDefined();
    expect(marker.encBytes).toBeUndefined();
    expect(marker.updatedAt > sent.updatedAt).toBe(true);
    expect((await rowOf('only-here'))?.syncState).toBe('deleted');
    expect((await repos.documents.pendingDeletions()).map((record) => record.id)).toEqual([
      sent.id,
    ]);
    await repos.documents.markDeletionSent(sent.id);
    expect(await repos.documents.pendingDeletions()).toEqual([]);
  });

  it('keeps the same file again after it was deleted, as a new document', async () => {
    await keep('again');
    const first = (await rowOf('again'))!;
    await releaseDocuments(repos, ['again']);
    await keep('again');
    const second = (await rowOf('again'))!;
    expect(second.id).not.toBe(first.id);
    expect(second.deletedAt).toBeUndefined();
    expect(await repos.documents.getByFileHash('again')).toBeDefined();
  });
});

describe('deletions from other devices', () => {
  it('drops the contents, and an older copy of the record does not bring it back', async () => {
    await keep('h');
    const row = (await rowOf('h'))!;
    const later = new Date(Date.parse(row.updatedAt) + 1000).toISOString();
    expect(await repos.documents.applyRemoteDeletion(row.id, later, later)).toBe(true);
    expect(await repos.documents.getByFileHash('h')).toBeUndefined();

    const stale = await encryptJson(key, {
      id: row.id,
      fileHash: 'h',
      mime: 'image/jpeg',
      addedAt: row.updatedAt,
      bytesIv: 'iv',
      chunks: 1,
    });
    expect(await repos.documents.applyRemote(stale, row.updatedAt)).toBe(false);
    expect(await repos.documents.stateOf('h')).toBeUndefined();
  });

  it('takes the same file kept again elsewhere under a new id', async () => {
    await keep('h');
    await releaseDocuments(repos, ['h']);
    const fresh = await encryptJson(key, {
      id: 'new-id',
      fileHash: 'h',
      mime: 'image/jpeg',
      addedAt: new Date().toISOString(),
      bytesIv: 'iv',
      chunks: 1,
    });
    expect(await repos.documents.applyRemote(fresh, new Date().toISOString())).toBe(true);
    expect(await repos.documents.stateOf('h')).toBe('remote');
  });
});

describe('items and photos free their files', () => {
  it('removing a photo deletes it; deleting an item deletes its invoice and photos', async () => {
    const item = await saveItem(repos, { details: { product: 'Televisão' }, warranty: null });
    const withPhotos = await addPhotos(repos, item, [
      { bytes: bytes(1), kind: 'item' },
      { bytes: bytes(2), kind: 'label' },
    ]);
    const [first, second] = withPhotos.photos!.map((photo) => photo.fileHash);
    const fewer = await removePhoto(repos, withPhotos, first!);
    expect(await repos.documents.getByFileHash(first!)).toBeUndefined();
    expect(await repos.documents.getByFileHash(second!)).toBeDefined();

    await repos.documents.put({ fileHash: 'invoice', mime: 'application/pdf', bytes: bytes(9) });
    await repos.warranties.put({ ...fewer, fileHash: 'invoice' });
    await removeWarranty(repos, item.id);
    expect(await repos.documents.getByFileHash(second!)).toBeUndefined();
    expect(await repos.documents.getByFileHash('invoice')).toBeUndefined();
  });

  it('replacing an item’s invoice deletes the old one', async () => {
    const pdf = (text: string) => new File([text], 'fatura.pdf', { type: 'application/pdf' });
    const item = await saveItem(repos, {
      details: { product: 'Forno' },
      warranty: null,
      file: pdf('%PDF-1 primeira'),
    });
    const oldHash = item.fileHash!;
    const updated = await saveItem(repos, {
      existing: item,
      details: { product: 'Forno' },
      warranty: null,
      file: pdf('%PDF-1 segunda'),
    });
    expect(updated.fileHash).not.toBe(oldHash);
    expect(await repos.documents.getByFileHash(oldHash)).toBeUndefined();
    expect(await repos.documents.getByFileHash(updated.fileHash!)).toBeDefined();
  });
});
