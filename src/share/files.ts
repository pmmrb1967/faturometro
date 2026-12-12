/**
 * Photos of household items and invoice originals in the family share. The owner seals
 * each file with the share key and uploads it to the share's files (`v<keyVersion>-<id>`,
 * the document's random id: the server never sees the file's hash); a record of the
 * pseudo-table `sharedFiles` tells the members where it is. Members fetch a file when it
 * is opened, and keep it encrypted with their own key.
 */
import type { Repositories } from '../db/repositories';
import type { SharedDocumentMeta } from '../db/documents';
import type { ShareSent } from '../db/share-sent';
import type { ShareGroup } from '../domain/types';
import { chunk } from '../sync/files';
import type { ShareApi } from './api';
import { openBytes, sealBytes, sealRecord } from './crypto';

/** The records saying where the shared files are (never a table of the app). */
export const SHARED_FILES = 'sharedFiles';

export function sharedFileId(documentId: string, keyVersion: number): string {
  return `v${keyVersion}-${documentId}`;
}

/** The files the shared records use: invoices' originals, items' invoices and photos. */
export async function sharedFileHashes(
  repos: Repositories,
  groups: ReadonlySet<ShareGroup>,
): Promise<Set<string>> {
  const hashes = new Set<string>();
  if (groups.has('bills')) {
    for (const invoice of await repos.invoices.list()) hashes.add(invoice.fileHash);
  }
  if (groups.has('items')) {
    for (const item of await repos.warranties.list()) {
      if (item.fileHash) hashes.add(item.fileHash);
      for (const photo of item.photos ?? []) hashes.add(photo.fileHash);
    }
  }
  return hashes;
}

interface OwnerFiles {
  repos: Repositories;
  api: ShareApi;
  token: string;
  key: CryptoKey;
  keyVersion: number;
  groups: ReadonlySet<ShareGroup>;
}

/**
 * Uploads the files the share uses and this device has, once per key version, and takes
 * away those it no longer uses. Returns how many changed.
 */
export async function pushSharedFiles(input: OwnerFiles): Promise<number> {
  const { repos, api, token, key, keyVersion } = input;
  const sent = await repos.shareSent.byId(SHARED_FILES);
  const wanted = await repos.documents.liveIdsByHash(await sharedFileHashes(repos, input.groups));
  const wantedIds = new Set(wanted.values());
  let changed = 0;

  for (const id of wantedIds) {
    const before = sent.get(id);
    if (before && !before.deleted && before.keyVersion === keyVersion) continue;
    // Only a device with the contents can send them; another of the owner's may.
    const file = await repos.documents.getById(id);
    if (!file) continue;
    const fileId = sharedFileId(id, keyVersion);
    const sealed = await sealBytes(key, fileId, file.bytes);
    const parts = chunk(sealed.data);
    for (const [n, part] of parts.entries()) {
      await api.putFileChunk(token, fileId, n, parts.length, part);
    }
    const meta: SharedDocumentMeta = {
      id,
      fileHash: file.fileHash,
      mime: file.mime,
      addedAt: file.addedAt,
      fileId,
      keyVersion,
      bytesIv: sealed.iv,
      chunks: parts.length,
    };
    const now = new Date().toISOString();
    const ref = { table: SHARED_FILES, id, keyVersion };
    await api.push(token, [
      {
        id,
        table: SHARED_FILES,
        updatedAt: now,
        keyVersion,
        enc: await sealRecord(key, ref, meta),
      },
    ]);
    await repos.shareSent.record([{ ...ref, updatedAt: now }]);
    // Sent before with an older key: that copy can go.
    if (before && !before.deleted) await api.deleteFile(token, sharedFileId(id, before.keyVersion));
    changed++;
  }

  for (const before of sent.values()) {
    if (wantedIds.has(before.id)) continue;
    if (before.deleted && before.keyVersion === keyVersion) continue;
    const now = new Date().toISOString();
    const ref = { table: SHARED_FILES, id: before.id, keyVersion };
    await api.push(token, [
      {
        id: before.id,
        table: SHARED_FILES,
        updatedAt: now,
        deletedAt: now,
        keyVersion,
        enc: await sealRecord(key, ref, null),
      },
    ]);
    if (!before.deleted) await api.deleteFile(token, sharedFileId(before.id, before.keyVersion));
    const gone: ShareSent = { ...ref, updatedAt: now, deleted: true };
    await repos.shareSent.record([gone]);
    changed++;
  }
  return changed;
}

/** Fetches a shared file's contents and keeps them here; false when it cannot. */
export async function fetchSharedFile(input: {
  repos: Repositories;
  api: ShareApi;
  readToken: string;
  fileHash: string;
  keyFor: (version: number) => Promise<CryptoKey | null>;
}): Promise<boolean> {
  const meta = await input.repos.documents.sharedMetaByFileHash(input.fileHash);
  if (!meta) return false;
  const key = await input.keyFor(meta.keyVersion);
  if (!key) return false;
  const parts: string[] = [];
  for (let n = 0; n < meta.chunks; n++) {
    parts.push((await input.api.getFileChunk(input.readToken, meta.fileId, n)).data);
  }
  const bytes = await openBytes(key, meta.fileId, { iv: meta.bytesIv, data: parts.join('') });
  await input.repos.documents.storeShared(meta.id, bytes);
  return true;
}
