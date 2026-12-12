import type { Table } from 'dexie';
import {
  decryptBytes,
  decryptJson,
  encryptBytes,
  encryptJson,
  type EncryptedBlob,
} from '../lib/crypto';
import { ReadOnlyError } from './read-only';
import type { DocumentSyncState, StoredDocumentRow } from './schema';

export interface DocumentFile {
  fileHash: string;
  mime: string;
  bytes: Uint8Array<ArrayBuffer>;
}

/** Encrypted metadata of a document (`enc` of the row). */
interface DocumentMeta {
  id: string;
  fileHash: string;
  mime: string;
  addedAt: string;
}

/**
 * Metadata sent to other devices (inside an encrypted record): where the
 * encrypted contents are on the server and how to read them back.
 */
export interface RemoteDocumentMeta extends DocumentMeta {
  /** IV of `encBytes`; the server keeps only `encBytes.data`, in chunks. */
  bytesIv: string;
  chunks: number;
  /** `false` once the contents left the server (originals window): only on devices. */
  onServer?: false;
}

/**
 * A file shared with this (read-only) profile by its owner: where its contents are on the
 * share and how to open them. Kept as the row's `enc`, like the others' metadata.
 */
export interface SharedDocumentMeta extends DocumentMeta {
  /** On the share: `v<keyVersion>-<id>`, sealed with that version of the share key. */
  fileId: string;
  keyVersion: number;
  bytesIv: string;
  chunks: number;
}

/** A document whose contents are waiting to be uploaded. */
export interface PendingUpload {
  id: string;
  updatedAt: string;
  encBytes: EncryptedBlob;
}

/** Original files (PDF, photo), encrypted; one per file hash, shared by its invoices. */
export class DocumentStore {
  readonly indexed = ['fileHash', 'syncState'] as const;
  private readonly table: Table<StoredDocumentRow, string>;
  private readonly key: CryptoKey;
  /** A shared profile: no file is kept or deleted here by the person. */
  private readonly readOnly: boolean;

  constructor(table: Table<StoredDocumentRow, string>, key: CryptoKey, readOnly = false) {
    this.table = table;
    this.key = key;
    this.readOnly = readOnly;
  }

  private guard(): void {
    if (this.readOnly) throw new ReadOnlyError('documents');
  }

  /** Stores the file unless it is already there; returns its id. */
  async put(file: DocumentFile): Promise<string> {
    this.guard();
    const existing = await this.table.where('fileHash').equals(file.fileHash).first();
    if (existing && !existing.deletedAt) return existing.id;
    // Kept again after it was deleted: a new document (new id), so the devices that
    // know the old one as deleted take it; the old marker goes (one row per file).
    if (existing) await this.table.delete(existing.id);
    const id = crypto.randomUUID();
    const addedAt = new Date().toISOString();
    const meta: DocumentMeta = { id, fileHash: file.fileHash, mime: file.mime, addedAt };
    await this.table.put({
      id,
      updatedAt: addedAt,
      fileHash: file.fileHash,
      syncState: 'local',
      enc: await encryptJson(this.key, meta),
      encBytes: await encryptBytes(this.key, file.bytes),
    });
    return id;
  }

  /**
   * Whether an invoice could take a file as its original: none here nor on
   * the server (e.g. the invoice came from a device that did not send it).
   */
  async needsOriginal(fileHash: string): Promise<boolean> {
    const state = await this.stateOf(fileHash);
    return state === undefined || state === 'gone';
  }

  /**
   * Keeps a file as the original of an invoice that has none (see
   * `needsOriginal`). Stored under the invoice's file hash, which may differ
   * from the file's own (another copy of the same document): the invoice is
   * left as it is, so other devices see no change to it.
   */
  async attach(fileHash: string, file: Omit<DocumentFile, 'fileHash'>): Promise<boolean> {
    this.guard();
    const row = await this.table.where('fileHash').equals(fileHash).first();
    if (!row) {
      await this.put({ ...file, fileHash });
      return true;
    }
    if (row.deletedAt || row.syncState !== 'gone') return false;
    // Already left the server elsewhere: kept here only, like an original past the window.
    const meta = (await decryptJson(this.key, row.enc)) as DocumentMeta;
    await this.table.update(row.id, {
      enc: await encryptJson(this.key, {
        id: meta.id,
        fileHash,
        mime: file.mime,
        addedAt: new Date().toISOString(),
      } satisfies DocumentMeta),
      encBytes: await encryptBytes(this.key, file.bytes),
      syncState: 'pruned',
    });
    return true;
  }

  /** The file, if its contents are on this device. */
  async getByFileHash(fileHash: string): Promise<DocumentFile | undefined> {
    const row = await this.table.where('fileHash').equals(fileHash).first();
    if (!row || row.deletedAt || !row.encBytes) return undefined;
    const meta = (await decryptJson(this.key, row.enc)) as DocumentMeta;
    return { fileHash, mime: meta.mime, bytes: await decryptBytes(this.key, row.encBytes) };
  }

  /** Where the original of an invoice is: here, only on the server, or nowhere. */
  async stateOf(fileHash: string): Promise<DocumentSyncState | undefined> {
    const row = await this.table.where('fileHash').equals(fileHash).first();
    return row && !row.deletedAt ? row.syncState : undefined;
  }

  /**
   * Deletes a file no record uses any more: the contents go, a marker stays (so an
   * older copy from another device does not bring it back), and the deletion waits
   * to be told to the server or the cloud. Returns whether there was one.
   */
  async markDeleted(fileHash: string): Promise<boolean> {
    this.guard();
    const row = await this.table.where('fileHash').equals(fileHash).first();
    if (!row || row.deletedAt) return false;
    const now = new Date().toISOString();
    // Strictly newer than any record of it, or last write wins would keep that one.
    const updatedAt = new Date(
      Math.max(Date.parse(now), Date.parse(row.updatedAt) + 1),
    ).toISOString();
    const deleted: StoredDocumentRow = {
      id: row.id,
      updatedAt,
      deletedAt: now,
      fileHash: row.fileHash,
      // Never sent anywhere: nothing to tell.
      syncState: row.syncState === 'local' ? 'deleted' : 'deleting',
      enc: row.enc,
    };
    await this.table.put(deleted);
    return true;
  }

  /** Deletions still to tell the server or the cloud, as records. */
  async pendingDeletions(): Promise<
    { table: 'documents'; id: string; updatedAt: string; deletedAt: string; enc: EncryptedBlob }[]
  > {
    const rows = await this.table.where('syncState').equals('deleting').toArray();
    return rows.map((row) => ({
      table: 'documents' as const,
      id: row.id,
      updatedAt: row.updatedAt,
      deletedAt: row.deletedAt ?? row.updatedAt,
      enc: row.enc,
    }));
  }

  async markDeletionSent(id: string): Promise<void> {
    const row = await this.table.get(id);
    if (row?.syncState === 'deleting') await this.table.update(id, { syncState: 'deleted' });
  }

  /** Another device deleted it: the contents go here too. */
  async applyRemoteDeletion(id: string, updatedAt: string, deletedAt: string): Promise<boolean> {
    const row = await this.table.get(id);
    if (!row || row.deletedAt || row.updatedAt >= updatedAt) return false;
    await this.table.put({
      id: row.id,
      updatedAt,
      deletedAt,
      fileHash: row.fileHash,
      syncState: 'deleted',
      enc: row.enc,
    });
    return true;
  }

  /** Ids of documents only on this device (read one at a time: rows hold whole files). */
  async localOnlyIds(): Promise<string[]> {
    return this.table.where('syncState').equals('local').primaryKeys();
  }

  async pendingUpload(id: string): Promise<PendingUpload | undefined> {
    const row = await this.table.get(id);
    if (!row || row.deletedAt || !row.encBytes || row.syncState !== 'local') return undefined;
    return { id, updatedAt: row.updatedAt, encBytes: row.encBytes };
  }

  /** The encrypted record other devices receive once the contents are uploaded. */
  async remoteRecord(
    upload: PendingUpload,
    chunks: number,
  ): Promise<{ id: string; updatedAt: string; enc: EncryptedBlob }> {
    const row = await this.table.get(upload.id);
    if (!row) throw new Error('Document not found');
    const meta = (await decryptJson(this.key, row.enc)) as DocumentMeta;
    const remote: RemoteDocumentMeta = { ...meta, bytesIv: upload.encBytes.iv, chunks };
    return { id: upload.id, updatedAt: upload.updatedAt, enc: await encryptJson(this.key, remote) };
  }

  /**
   * Cloud sync: the records of every original whose contents are in the cloud
   * folder (sent from here or known from another device), for a base file.
   */
  async cloudRecords(): Promise<
    { table: 'documents'; id: string; updatedAt: string; enc: EncryptedBlob }[]
  > {
    const ids = await this.table.where('syncState').anyOf('uploaded', 'remote').primaryKeys();
    const records: { table: 'documents'; id: string; updatedAt: string; enc: EncryptedBlob }[] = [];
    for (const id of ids) {
      const row = await this.table.get(id);
      if (!row || row.deletedAt) continue;
      if (row.syncState === 'remote' || !row.encBytes) {
        records.push({ table: 'documents', id, updatedAt: row.updatedAt, enc: row.enc });
        continue;
      }
      const meta = (await decryptJson(this.key, row.enc)) as DocumentMeta;
      const remote: RemoteDocumentMeta = {
        id: meta.id,
        fileHash: meta.fileHash,
        mime: meta.mime,
        addedAt: meta.addedAt,
        bytesIv: row.encBytes.iv,
        chunks: 1,
      };
      records.push({
        table: 'documents',
        id,
        updatedAt: row.updatedAt,
        enc: await encryptJson(this.key, remote),
      });
    }
    return records;
  }

  async markUploaded(id: string): Promise<void> {
    await this.table.update(id, { syncState: 'uploaded' });
  }

  /**
   * Documents whose contents are both here and on the server. Key-only reads
   * (two cursors over the same index): rows hold whole files.
   */
  async onServerHere(): Promise<{ id: string; fileHash: string }[]> {
    const here = new Set(await this.table.where('syncState').equals('uploaded').primaryKeys());
    const hashes = await this.table.orderBy('fileHash').keys();
    const ids = await this.table.orderBy('fileHash').primaryKeys();
    return ids.flatMap((id, i) => (here.has(id) ? [{ id, fileHash: String(hashes[i]) }] : []));
  }

  /** The record telling the other devices that the contents left the server. */
  async prunedRecord(id: string): Promise<{ id: string; updatedAt: string; enc: EncryptedBlob }> {
    const row = await this.table.get(id);
    if (!row?.encBytes) throw new Error('Document contents are not on this device');
    const meta = (await decryptJson(this.key, row.enc)) as DocumentMeta;
    const remote: RemoteDocumentMeta = {
      id: meta.id,
      fileHash: meta.fileHash,
      mime: meta.mime,
      addedAt: meta.addedAt,
      bytesIv: row.encBytes.iv,
      chunks: 0,
      onServer: false,
    };
    // Strictly newer than the upload record, or the server (last write wins) would keep that one.
    const updatedAt = new Date(Math.max(Date.now(), Date.parse(row.updatedAt) + 1)).toISOString();
    return { id, updatedAt, enc: await encryptJson(this.key, remote) };
  }

  async markPruned(id: string): Promise<void> {
    await this.table.update(id, { syncState: 'pruned' });
  }

  /**
   * The server account and its files are gone: what is here becomes local
   * again (sent anew if sync is turned back on); what was only there is gone.
   */
  /**
   * Switching where originals sync (server ↔ cloud): those sent to the other place count as
   * only here again, so they are sent to the new one. Those only elsewhere stay as they are.
   */
  async forgetUploads(): Promise<void> {
    await this.table.where('syncState').anyOf('uploaded', 'pruned').modify({ syncState: 'local' });
  }

  async forgetServer(): Promise<void> {
    await this.table.where('syncState').anyOf('uploaded', 'pruned').modify({ syncState: 'local' });
    await this.table.where('syncState').equals('remote').modify({ syncState: 'gone' });
  }

  /**
   * Records a document added on another device (contents still on the
   * server). Ignored when this device already has the same file.
   */
  async applyRemote(enc: EncryptedBlob, updatedAt: string): Promise<boolean> {
    const meta = (await decryptJson(this.key, enc)) as RemoteDocumentMeta;
    if (meta.onServer === false) return this.applyPruned(meta, updatedAt);
    let here = await this.table.where('fileHash').equals(meta.fileHash).first();
    // Deleted here, then kept again elsewhere (a new id): the new one replaces the marker.
    // The same id is the deleted one itself, from before: it stays deleted.
    if (here?.deletedAt && here.id !== meta.id) {
      await this.table.delete(here.id);
      here = undefined;
    }
    if (here) return this.adoptUpload(here, meta, updatedAt);
    if (await this.table.get(meta.id)) return false;
    await this.table.put({
      id: meta.id,
      updatedAt,
      fileHash: meta.fileHash,
      syncState: 'remote',
      enc: await encryptJson(this.key, meta),
    });
    return true;
  }

  /**
   * Another device sent the original of an invoice whose original this
   * device has but did not send yet (both added it): this one counts as sent,
   * under the other's id, so it is not uploaded twice. The contents and type
   * here stay (they may be another copy of the same document).
   */
  private async adoptUpload(
    here: StoredDocumentRow,
    meta: RemoteDocumentMeta,
    updatedAt: string,
  ): Promise<boolean> {
    if (here.deletedAt || here.syncState !== 'local' || here.id === meta.id) return false;
    const own = (await decryptJson(this.key, here.enc)) as DocumentMeta;
    const enc = await encryptJson(this.key, {
      id: meta.id,
      fileHash: meta.fileHash,
      mime: own.mime,
      addedAt: own.addedAt,
    } satisfies DocumentMeta);
    // Encrypted before the transaction: other promises would end it early.
    await this.table.db.transaction('rw', this.table, async () => {
      await this.table.delete(here.id);
      await this.table.put({ ...here, id: meta.id, updatedAt, enc, syncState: 'uploaded' });
    });
    return true;
  }

  /** The contents left the server: keep what is here, never try to download them again. */
  private async applyPruned(meta: RemoteDocumentMeta, updatedAt: string): Promise<boolean> {
    const row =
      (await this.table.get(meta.id)) ??
      (await this.table.where('fileHash').equals(meta.fileHash).first());
    if (!row) {
      await this.table.put({
        id: meta.id,
        updatedAt,
        fileHash: meta.fileHash,
        syncState: 'gone',
        enc: await encryptJson(this.key, meta),
      });
      return true;
    }
    const next =
      row.syncState === 'remote' ? 'gone' : row.syncState === 'uploaded' ? 'pruned' : undefined;
    if (!next) return false;
    await this.table.update(row.id, { syncState: next });
    return true;
  }

  /** Documents whose contents are still only on the server. */
  async remoteOnly(): Promise<RemoteDocumentMeta[]> {
    const rows = await this.table.where('syncState').equals('remote').toArray();
    return Promise.all(
      rows
        .filter((row) => !row.deletedAt)
        .map(async (row) => (await decryptJson(this.key, row.enc)) as RemoteDocumentMeta),
    );
  }

  async remoteMetaByFileHash(fileHash: string): Promise<RemoteDocumentMeta | undefined> {
    const row = await this.table.where('fileHash').equals(fileHash).first();
    if (!row || row.deletedAt || row.syncState !== 'remote') return undefined;
    return (await decryptJson(this.key, row.enc)) as RemoteDocumentMeta;
  }

  /**
   * Ids of the documents of these files, by file (the index only: rows hold whole files).
   * Deleted documents are left out.
   */
  async liveIdsByHash(fileHashes: Iterable<string>): Promise<Map<string, string>> {
    const deleted = new Set(
      await this.table.where('syncState').anyOf('deleting', 'deleted').primaryKeys(),
    );
    const result = new Map<string, string>();
    for (const fileHash of fileHashes) {
      const ids = await this.table.where('fileHash').equals(fileHash).primaryKeys();
      const id = ids.find((candidate) => !deleted.has(candidate));
      if (id) result.set(fileHash, id);
    }
    return result;
  }

  /** The document with this id, when its contents are on this device. */
  async getById(id: string): Promise<(DocumentFile & { addedAt: string }) | undefined> {
    const row = await this.table.get(id);
    if (!row || row.deletedAt || !row.encBytes) return undefined;
    const meta = (await decryptJson(this.key, row.enc)) as DocumentMeta;
    return {
      fileHash: meta.fileHash,
      mime: meta.mime,
      addedAt: meta.addedAt,
      bytes: await decryptBytes(this.key, row.encBytes),
    };
  }

  /**
   * A file of the family share (read-only profile): known here, contents fetched when
   * opened. Sent again (a new share key) it only updates where to find it.
   */
  async applyShared(meta: SharedDocumentMeta, updatedAt: string): Promise<void> {
    const enc = await encryptJson(this.key, meta);
    const row = await this.table.get(meta.id);
    if (row && !row.deletedAt) {
      await this.table.update(meta.id, { enc, updatedAt });
      return;
    }
    // One row per file: a deleted one of the same file goes.
    const old = await this.table.where('fileHash').equals(meta.fileHash).primaryKeys();
    await this.table.bulkDelete(old);
    await this.table.put({
      id: meta.id,
      updatedAt,
      fileHash: meta.fileHash,
      syncState: 'remote',
      enc,
    });
  }

  /** Where a shared file is, while its contents are not on this device yet. */
  async sharedMetaByFileHash(fileHash: string): Promise<SharedDocumentMeta | undefined> {
    const row = await this.table.where('fileHash').equals(fileHash).first();
    if (!row || row.deletedAt || row.syncState !== 'remote') return undefined;
    const meta = (await decryptJson(this.key, row.enc)) as Partial<SharedDocumentMeta>;
    return meta.fileId ? (meta as SharedDocumentMeta) : undefined;
  }

  /** The contents of a shared file, fetched and opened: kept encrypted with this key. */
  async storeShared(id: string, bytes: Uint8Array<ArrayBuffer>): Promise<void> {
    await this.table.update(id, {
      encBytes: await encryptBytes(this.key, bytes),
      syncState: 'local',
    });
  }

  /** Stores contents downloaded from the server (still encrypted with the master key). */
  async storeDownloaded(meta: RemoteDocumentMeta, data: string): Promise<void> {
    await this.table.update(meta.id, {
      encBytes: { iv: meta.bytesIv, data },
      syncState: 'uploaded',
    });
  }
}
