/**
 * Frees the files a record stopped using (a photo taken off an item, an item
 * deleted, an item's invoice replaced): each is deleted when no invoice and no
 * item uses it any more, here and, at the next sync, on the server or in the
 * cloud and on the other devices.
 *
 * Only at the moment a reference goes, never as a sweep over every document: a
 * device may receive a file before the record that uses it, and would delete it
 * everywhere.
 */
import type { Repositories } from '../../db/repositories';

/** The files any record still uses. */
async function filesInUse(repos: Repositories): Promise<Set<string>> {
  const used = new Set<string>();
  for (const invoice of await repos.invoices.list()) used.add(invoice.fileHash);
  for (const item of await repos.warranties.list()) {
    if (item.fileHash) used.add(item.fileHash);
    for (const photo of item.photos ?? []) used.add(photo.fileHash);
  }
  return used;
}

/** Deletes the files given that nothing uses any more; returns how many. */
export async function releaseDocuments(
  repos: Repositories,
  fileHashes: readonly (string | undefined)[],
): Promise<number> {
  const candidates = [...new Set(fileHashes.filter((hash): hash is string => Boolean(hash)))];
  if (candidates.length === 0) return 0;
  const used = await filesInUse(repos);
  let deleted = 0;
  for (const fileHash of candidates) {
    if (used.has(fileHash)) continue;
    if (await repos.documents.markDeleted(fileHash)) deleted++;
  }
  return deleted;
}
