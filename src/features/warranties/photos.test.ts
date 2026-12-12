import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createRepositories, type Repositories } from '../../db/repositories';
import { ProfileDb } from '../../db/schema';
import { createAccountKeys, sha256Hex } from '../../lib/crypto';
import { fitWithin, localDateTime } from '../../lib/image';
import { addPhotos, photoDate, removePhoto, setPhotoKind } from './photos';
import { saveItem } from './save';

let db: ProfileDb;
let repos: Repositories;

beforeEach(async () => {
  db = new ProfileDb(crypto.randomUUID());
  repos = createRepositories(db, (await createAccountKeys('x', 1_000)).masterKey);
});

afterEach(async () => {
  await db.delete();
});

describe('fitWithin', () => {
  it('keeps small images and shrinks large ones on their longest side', () => {
    expect(fitWithin(800, 600, 1600)).toEqual({ width: 800, height: 600 });
    expect(fitWithin(4000, 3000, 1600)).toEqual({ width: 1600, height: 1200 });
    expect(fitWithin(3000, 4000, 1600)).toEqual({ width: 1200, height: 1600 });
  });
});

describe('localDateTime', () => {
  it('writes local time without a time zone', () => {
    expect(localDateTime(new Date(2026, 11, 12, 9, 5, 7))).toBe('2026-12-12T09:05:07');
  });
});

// Synthetic bytes only: the shrinking itself needs a browser.
const photo = (seed: number) => new Uint8Array([0xff, 0xd8, seed, 0xff, 0xd9]);

describe('addPhotos and removePhoto', () => {
  it('keeps the photos encrypted, in order, once each, and takes one off', async () => {
    const item = await saveItem(repos, { details: { product: 'Televisão' }, warranty: null });
    const withPhotos = await addPhotos(repos, item, [
      { bytes: photo(1), kind: 'item', takenAt: '2026-01-02T10:00:00', takenAtSource: 'exif' },
      { bytes: photo(2), kind: 'label' },
      { bytes: photo(1), kind: 'other' },
    ]);
    const first = await sha256Hex(photo(1));
    const second = await sha256Hex(photo(2));
    expect(withPhotos.photos).toEqual([
      { fileHash: first, kind: 'item', takenAt: '2026-01-02T10:00:00', takenAtSource: 'exif' },
      { fileHash: second, kind: 'label' },
    ]);
    expect((await repos.documents.getByFileHash(second))?.mime).toBe('image/jpeg');

    const relabelled = await setPhotoKind(repos, withPhotos, second, 'other');
    expect(relabelled.photos?.[1]?.kind).toBe('other');

    const fewer = await removePhoto(repos, relabelled, first);
    expect(fewer.photos?.map((p) => p.fileHash)).toEqual([second]);
    const none = await removePhoto(repos, fewer, second);
    expect(none.photos).toBeUndefined();
    expect((await repos.warranties.get(item.id))?.photos).toBeUndefined();
  });
});

describe('photoDate', () => {
  it('says where the date came from', () => {
    expect(photoDate({ takenAt: '2024-05-10T14:03:22', takenAtSource: 'exif' })).toBe(
      'Tirada a 10-05-2024',
    );
    expect(photoDate({ takenAt: '2024-05-10T14:03:22', takenAtSource: 'file' })).toBe(
      'Data do ficheiro: 10-05-2024',
    );
    expect(photoDate({})).toBe('Sem data');
  });
});
