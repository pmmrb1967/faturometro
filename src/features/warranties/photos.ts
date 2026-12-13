/**
 * Photos of household items: made smaller on the device (no GPS), dated from
 * the camera when it says so, kept encrypted in `documents` like invoices.
 */
import type { CropRect } from '../../lib/crop';
import type { Repositories } from '../../db/repositories';
import type { HouseholdItem, ItemPhoto } from '../../domain/types';
import { t } from '../../i18n/pt-PT';
import { sha256Hex } from '../../lib/crypto';
import { formatIsoDate } from '../../lib/dates';
import { readExifDate } from '../../lib/exif';
import { localDateTime, shrinkImage } from '../../lib/image';
import { releaseDocuments } from '../documents/release';

/** A photo ready to keep: smaller, as JPEG, with the day it was taken. */
export interface PreparedPhoto {
  bytes: Uint8Array<ArrayBuffer>;
  kind: ItemPhoto['kind'];
  takenAt?: string;
  takenAtSource?: ItemPhoto['takenAtSource'];
}

/**
 * Reads the date first (re-encoding drops it), then makes the photo smaller,
 * keeping only `crop` when the person cut it.
 */
export async function preparePhoto(
  file: File,
  kind: ItemPhoto['kind'],
  crop?: CropRect,
): Promise<PreparedPhoto> {
  const original = new Uint8Array(await file.arrayBuffer());
  const fromExif = readExifDate(original);
  const bytes = await shrinkImage(file, crop);
  if (fromExif) return { bytes, kind, takenAt: fromExif, takenAtSource: 'exif' };
  if (file.lastModified > 0) {
    return {
      bytes,
      kind,
      takenAt: localDateTime(new Date(file.lastModified)),
      takenAtSource: 'file',
    };
  }
  return { bytes, kind };
}

/** Keeps the photos (encrypted) and adds them to the item, after the ones it has. */
export async function addPhotos(
  repos: Repositories,
  item: HouseholdItem,
  photos: readonly PreparedPhoto[],
): Promise<HouseholdItem> {
  const added: ItemPhoto[] = [];
  const known = new Set((item.photos ?? []).map((photo) => photo.fileHash));
  for (const photo of photos) {
    const fileHash = await sha256Hex(photo.bytes);
    if (known.has(fileHash)) continue;
    known.add(fileHash);
    await repos.documents.put({ fileHash, mime: 'image/jpeg', bytes: photo.bytes });
    added.push({
      fileHash,
      kind: photo.kind,
      ...(photo.takenAt ? { takenAt: photo.takenAt } : {}),
      ...(photo.takenAtSource ? { takenAtSource: photo.takenAtSource } : {}),
    });
  }
  if (added.length === 0) return item;
  return repos.warranties.put({ ...item, photos: [...(item.photos ?? []), ...added] });
}

/** Takes a photo off the item. */
export async function removePhoto(
  repos: Repositories,
  item: HouseholdItem,
  fileHash: string,
): Promise<HouseholdItem> {
  const photos = (item.photos ?? []).filter((photo) => photo.fileHash !== fileHash);
  const next: HouseholdItem = { ...item, photos };
  if (photos.length === 0) delete next.photos;
  const saved = await repos.warranties.put(next);
  await releaseDocuments(repos, [fileHash]);
  return saved;
}

/** Changes what a photo shows (the item, its label, something else). */
export async function setPhotoKind(
  repos: Repositories,
  item: HouseholdItem,
  fileHash: string,
  kind: ItemPhoto['kind'],
): Promise<HouseholdItem> {
  return repos.warranties.put({
    ...item,
    photos: (item.photos ?? []).map((photo) =>
      photo.fileHash === fileHash ? { ...photo, kind } : photo,
    ),
  });
}

/** "Tirada a 10-05-2024", "Data do ficheiro: …" or "Sem data". */
export function photoDate(photo: Pick<ItemPhoto, 'takenAt' | 'takenAtSource'>): string {
  const copy = t.warranties.photos;
  if (!photo.takenAt) return copy.noDate;
  const day = formatIsoDate(photo.takenAt.slice(0, 10));
  return photo.takenAtSource === 'exif' ? copy.takenExif(day) : copy.takenFile(day);
}
