import type { Table } from 'dexie';

/** One record as this device last sent it to the family share. */
export interface ShareSent {
  table: string;
  id: string;
  /** The record's `updatedAt` when it was sent. */
  updatedAt: string;
  /** Sent as a deletion. */
  deleted?: true;
  keyVersion: number;
}

/**
 * What this device sent to the family share. The share cannot follow a date cursor: a
 * record received from another device keeps its own `updatedAt`, which may be older than
 * the last send. Comparing with what was sent catches it all the same.
 * Device-local, ids and dates only (as the clear index fields of the other tables).
 */
export class ShareSentStore {
  readonly indexed = [] as const;
  private readonly table: Table<ShareSent, [string, string]>;

  constructor(table: Table<ShareSent, [string, string]>) {
    this.table = table;
  }

  /** What was sent of one table, by id. */
  async byId(table: string): Promise<Map<string, ShareSent>> {
    const rows = await this.table.where('[table+id]').between([table, ''], [table, '￿']).toArray();
    return new Map(rows.map((row) => [row.id, row]));
  }

  async tables(): Promise<Set<string>> {
    const tables = new Set<string>();
    await this.table.each((row) => tables.add(row.table));
    return tables;
  }

  async record(items: readonly ShareSent[]): Promise<void> {
    await this.table.bulkPut([...items]);
  }

  async forgetTable(table: string): Promise<void> {
    await this.table.where('[table+id]').between([table, ''], [table, '￿']).delete();
  }

  async clear(): Promise<void> {
    await this.table.clear();
  }
}
