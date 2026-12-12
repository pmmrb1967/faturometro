import type { IndexableType, Table } from 'dexie';
import type { SyncMeta } from '../domain/types';
import { decryptJson, encryptJson } from '../lib/crypto';
import { ReadOnlyError } from './read-only';
import type { StoredRow } from './schema';

type Indexable<T> = { [K in keyof T]: T[K] extends IndexableType | undefined ? K : never }[keyof T];

/** A row without its clear index fields. */
export interface EncryptedRow {
  id: string;
  updatedAt: string;
  deletedAt?: string;
  enc: StoredRow['enc'];
}

function toEncryptedRow(row: StoredRow): EncryptedRow {
  return {
    id: row.id,
    updatedAt: row.updatedAt,
    ...(row.deletedAt ? { deletedAt: row.deletedAt } : {}),
    enc: row.enc,
  };
}

/**
 * Repository over one table: encrypts records on write, decrypts on read.
 * Only the listed fields are copied in clear for indexing.
 */
export class EncryptedTable<T extends SyncMeta> {
  private readonly table: Table<StoredRow, string>;
  private readonly key: CryptoKey;
  readonly indexed: readonly Exclude<keyof T, keyof SyncMeta>[];
  /** A shared profile's table: only `overwrite` (receiving the share) writes. */
  private readonly readOnly: boolean;

  constructor(
    table: Table<StoredRow, string>,
    key: CryptoKey,
    indexed: readonly Exclude<keyof T, keyof SyncMeta>[],
    readOnly = false,
  ) {
    this.table = table;
    this.key = key;
    this.indexed = indexed;
    this.readOnly = readOnly;
  }

  private guard(): void {
    if (this.readOnly) throw new ReadOnlyError(this.table.name);
  }

  /** Inserts or replaces a record, stamping `updatedAt`. */
  async put(value: Omit<T, 'updatedAt'> & { updatedAt?: string }): Promise<T> {
    this.guard();
    return this.write({ ...value, updatedAt: new Date().toISOString() } as T);
  }

  /** `updatedAt` of the stored row (tombstones included), for last-write-wins. */
  async updatedAtOf(id: string): Promise<string | undefined> {
    return (await this.table.get(id))?.updatedAt;
  }

  /** Encrypted rows changed after `after` (ISO), as sent to the sync server: no clear fields. */
  async changedSince(after: string): Promise<EncryptedRow[]> {
    const rows = await this.table.where('updatedAt').above(after).toArray();
    return rows.map(toEncryptedRow);
  }

  /** Id and dates of every row, tombstones included, without decrypting. */
  async meta(): Promise<{ id: string; updatedAt: string; deletedAt?: string }[]> {
    const rows = await this.table.toArray();
    return rows.map((row) => ({
      id: row.id,
      updatedAt: row.updatedAt,
      ...(row.deletedAt ? { deletedAt: row.deletedAt } : {}),
    }));
  }

  /** One row as sent to the sync server (`changedSince`), whatever its date. */
  async encryptedRow(id: string): Promise<EncryptedRow | undefined> {
    const row = await this.table.get(id);
    return row && toEncryptedRow(row);
  }

  /** Decrypts a row sent by another device (same master key), without storing it. */
  async decryptRemote(enc: StoredRow['enc']): Promise<T> {
    return (await decryptJson(this.key, enc)) as T;
  }

  /** Decrypts a row sent by another device (same master key) and stores it as is. */
  async applyRemote(enc: StoredRow['enc']): Promise<void> {
    this.guard();
    await this.write((await decryptJson(this.key, enc)) as T);
  }

  /**
   * Writes a record exactly as given (its `updatedAt` too), whatever is stored: a family
   * share applies the server's state, already decided by the owner's devices.
   */
  async overwrite(record: T): Promise<void> {
    await this.write(record);
  }

  /**
   * Restores a record from a backup as it was (keeping its `updatedAt`),
   * unless this device has a newer version. Returns whether it was written.
   */
  async restore(record: T): Promise<boolean> {
    this.guard();
    const local = await this.updatedAtOf(record.id);
    if (local !== undefined && local >= record.updatedAt) return false;
    await this.write(record);
    return true;
  }

  private async write(record: T): Promise<T> {
    const row: StoredRow = {
      id: record.id,
      updatedAt: record.updatedAt,
      enc: await encryptJson(this.key, record),
    };
    // Tombstones keep no indexed fields, so unique indexes (file hash…) are freed.
    if (record.deletedAt) row.deletedAt = record.deletedAt;
    else
      for (const field of this.indexed) {
        const fieldValue = record[field];
        if (fieldValue !== undefined) row[field as string] = fieldValue;
      }
    await this.table.put(row);
    return record;
  }

  async get(id: string): Promise<T | undefined> {
    const row = await this.table.get(id);
    if (!row || row.deletedAt) return undefined;
    return this.decrypt(row);
  }

  /** All records not deleted. */
  async list(): Promise<T[]> {
    const rows = await this.table.toArray();
    return Promise.all(rows.filter((row) => !row.deletedAt).map((row) => this.decrypt(row)));
  }

  async findBy<K extends Indexable<T> & Exclude<keyof T, keyof SyncMeta>>(
    field: K,
    value: T[K] & IndexableType,
  ): Promise<T[]> {
    const rows = await this.table
      .where(field as string)
      .equals(value)
      .toArray();
    return Promise.all(rows.filter((row) => !row.deletedAt).map((row) => this.decrypt(row)));
  }

  /** Soft delete (tombstone), so the deletion can be synced. */
  async remove(id: string): Promise<void> {
    const current = await this.get(id);
    if (!current) return;
    await this.put({ ...current, deletedAt: new Date().toISOString() });
  }

  private async decrypt(row: StoredRow): Promise<T> {
    return (await decryptJson(this.key, row.enc)) as T;
  }
}
