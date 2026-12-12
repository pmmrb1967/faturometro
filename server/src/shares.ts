/**
 * Read-only family sharing (design: docs/superpowers/specs/2026-12-12-household-items-and-family-sharing-design.md,
 * part B). The owner's devices send records encrypted with a share key the server never
 * sees; each family member reads them with a token that can only read.
 *
 * Owner (the account's session token):
 *   POST   /v1/shares                                → {id, keyVersion} (creates it once)
 *   DELETE /v1/shares                                → 204 (everything, files included)
 *   GET    /v1/shares/members                        → {keyVersion, members, invites}
 *   POST   /v1/shares/changes  {records}             → {latest}; 409 on another key version
 *   DELETE /v1/shares/tables/:tbl                    → 204 (its records become deletions)
 *   POST   /v1/shares/rotate   {keyVersion}          → 204 (the next version only)
 *   POST   /v1/shares/invites  {label?}              → {id, code, expiresAt} (single use, 7 days)
 *   DELETE /v1/shares/invites/:id                    → 204
 *   PUT    /v1/shares/members/:id {wrappedKey, keyVersion} → 204 (approves, or a new key)
 *   DELETE /v1/shares/members/:id                    → 204 (refused or revoked: the token stops)
 *   PUT    /v1/shares/files/:id/:n?total=T            → 204; 507 when the owner's quota is full
 *   DELETE /v1/shares/files/:id                      → 204
 * Family member (no account; the read token from joining):
 *   POST   /v1/shares/join     {code, publicKey}     → {memberId, readToken}
 *   GET    /v1/shares/me                             → {status, shareId, keyVersion, wrappedKey?, wrappedVersion?}
 *   GET    /v1/shares/pull?since=N                   → {records, latest, more}; 403 unless active
 *   GET    /v1/shares/files/:id/:n                   → text body, header X-Chunks
 *
 * The read token is never accepted by a route that writes: that is what makes it read only.
 * Shared files live with the owner's files (id `s-<id>`), so they count for the owner's quota.
 */
import { z } from 'zod';
import type { Sql } from './db';
import { HttpError, json, randomToken, sha256Hex } from './http';

export const SHARE_MAX_MEMBERS = 5;
export const SHARE_MAX_INVITES = 3;
export const INVITE_DAYS = 7;
/** Revoked members are forgotten after this many days (their profile deletes itself too). */
export const REVOKED_KEEP_DAYS = 30;
export const SHARE_RECORDS_PER_REQUEST = 500;
const MAX_ENC_LENGTH = 1_000_000;
const MAX_BATCH_LENGTH = 1_900_000;
const MAX_CHUNK_LENGTH = 1_000_000;
const MAX_CHUNKS = 30;
const BASE64 = /^[A-Za-z0-9+/]+={0,2}$/;
/** Prefix of shared files among the owner's files. */
export const SHARE_FILE_PREFIX = 's-';

const base64 = z.string().regex(BASE64).max(MAX_ENC_LENGTH);
const blob = z.object({ iv: base64, data: base64 });
const tableName = z.string().regex(/^[a-zA-Z]{1,40}$/);
const keyVersion = z.number().int().min(1).max(1_000_000);
/** An ECDH P-256 public key, as JWK. */
const publicJwk = z
  .object({
    kty: z.literal('EC'),
    crv: z.literal('P-256'),
    x: z.string().regex(/^[A-Za-z0-9_-]{43}$/),
    y: z.string().regex(/^[A-Za-z0-9_-]{43}$/),
  })
  .strip();

const schemas = {
  changes: z.object({
    records: z
      .array(
        z.object({
          id: z.string().min(1).max(200),
          table: tableName,
          updatedAt: z.string().max(40),
          deletedAt: z.string().max(40).optional(),
          keyVersion,
          enc: blob,
        }),
      )
      .max(SHARE_RECORDS_PER_REQUEST),
  }),
  rotate: z.object({ keyVersion }),
  invite: z.object({ label: blob.optional() }),
  join: z.object({ code: z.string().regex(/^[A-Za-z0-9_-]{20,64}$/), publicKey: publicJwk }),
  approve: z.object({
    keyVersion,
    // ECDH with an ephemeral key of the owner's device, then AES-KW (src/share/crypto.ts).
    wrappedKey: z.object({ epk: publicJwk, data: base64 }),
  }),
};

interface ShareRow {
  id: string;
  user_id: string;
  key_version: number;
  seq: number;
  bytes: number;
}

interface MemberRow {
  id: string;
  share_id: string;
  status: 'pending' | 'active' | 'revoked';
  public_key: string;
  wrapped_key: string | null;
  wrapped_version: number | null;
  label_enc: string | null;
  created_at: string;
  last_seen_at: string | null;
}

export interface ShareOwner {
  id: string;
  /** The owner's quota for original files (shared files count for it). */
  fileQuota: number;
}

export interface ShareDeps {
  sql: Sql;
  files?: Sql;
  now: () => Date;
  body<T>(request: Request, schema: z.ZodType<T>): Promise<T>;
  /** The account behind the session token (401 otherwise). */
  owner(request: Request): Promise<ShareOwner>;
  /** Refuses (429) too many joins from one IP. */
  limitJoin(request: Request): Promise<void>;
  recordQuotaBytes: number;
  filesTotalBytes: number;
}

const noContent = () => new Response(null, { status: 204 });

export function createShares(deps: ShareDeps) {
  const { sql } = deps;
  const nowIso = () => deps.now().toISOString();
  const today = () => nowIso().slice(0, 10);

  async function shareOf(owner: ShareOwner): Promise<ShareRow> {
    const share = await sql.first<ShareRow>('SELECT * FROM shares WHERE user_id = ?', owner.id);
    if (!share) throw new HttpError(404, 'No share');
    return share;
  }

  /** The member behind a read token; updates its last visit at most once a day. */
  async function member(request: Request): Promise<MemberRow & { key_version: number }> {
    const token = /^Bearer (\S+)$/.exec(request.headers.get('Authorization') ?? '')?.[1];
    if (!token) throw new HttpError(401, 'Missing token');
    const row = await sql.first<MemberRow & { key_version: number }>(
      `SELECT m.*, s.key_version FROM share_members AS m JOIN shares AS s ON s.id = m.share_id
       WHERE m.read_token_hash = ?`,
      await sha256Hex(token),
    );
    if (!row) throw new HttpError(401, 'Invalid token');
    if (row.status !== 'revoked' && (row.last_seen_at ?? '') < today()) {
      await sql.run('UPDATE share_members SET last_seen_at = ? WHERE id = ?', today(), row.id);
    }
    return row;
  }

  function activeMember(row: MemberRow): void {
    if (row.status === 'revoked') throw new HttpError(403, 'revoked');
    if (row.status !== 'active') throw new HttpError(403, 'pending');
  }

  async function pushChanges(request: Request, share: ShareRow): Promise<Response> {
    const { records } = await deps.body(request, schemas.changes);
    // A device of the owner that has not learned of a rotation must not send with an old key.
    if (records.some((record) => record.keyVersion !== share.key_version)) {
      throw new HttpError(409, 'key_version');
    }
    const batch = JSON.stringify(
      [...new Map(records.map((item) => [item.id, item])).values()].map((item) => ({
        id: item.id,
        tbl: item.table,
        updated_at: item.updatedAt,
        deleted_at: item.deletedAt ?? null,
        key_version: item.keyVersion,
        // A deletion needs no contents: the members drop the record by id.
        enc: item.deletedAt ? '' : JSON.stringify(item.enc),
      })),
    );
    if (batch.length > MAX_BATCH_LENGTH) throw new HttpError(413, 'Batch too large');
    // Last write wins. The same time again also wins when it brings the record back after
    // its table left the share, or under a newer key (a rotation sends everything again).
    const incoming = `
       FROM (
         SELECT key AS pos, value ->> 'id' AS id, value ->> 'tbl' AS tbl,
           value ->> 'updated_at' AS updated_at, value ->> 'deleted_at' AS deleted_at,
           value ->> 'key_version' AS key_version, value ->> 'enc' AS enc
         FROM json_each(?3)
       ) AS j
       LEFT JOIN share_records AS r ON r.share_id = ?1 AND r.id = j.id
       WHERE r.id IS NULL OR r.updated_at < j.updated_at
         OR (r.updated_at = j.updated_at AND (r.key_version < j.key_version
           OR (r.deleted_at IS NOT NULL AND j.deleted_at IS NULL)))`;
    const delta =
      (
        await sql.first<{ delta: number | null }>(
          `SELECT SUM(LENGTH(j.enc) - COALESCE(LENGTH(r.enc), 0)) AS delta ${incoming}`,
          share.id,
          share.seq,
          batch,
        )
      )?.delta ?? 0;
    if (delta > 0 && share.bytes + delta > deps.recordQuotaBytes) {
      throw new HttpError(507, 'Share storage full');
    }
    await sql.run(
      `INSERT INTO share_records (share_id, id, tbl, updated_at, deleted_at, key_version, enc, seq)
       SELECT ?1, j.id, j.tbl, j.updated_at, j.deleted_at, j.key_version, j.enc,
         ?2 + ROW_NUMBER() OVER (ORDER BY j.pos)
       ${incoming}
       ON CONFLICT (share_id, id) DO UPDATE SET tbl = excluded.tbl, updated_at = excluded.updated_at,
         deleted_at = excluded.deleted_at, key_version = excluded.key_version, enc = excluded.enc,
         seq = excluded.seq`,
      share.id,
      share.seq,
      batch,
    );
    const latest = Math.max(
      share.seq,
      (
        await sql.first<{ seq: number | null }>(
          'SELECT MAX(seq) AS seq FROM share_records WHERE share_id = ?',
          share.id,
        )
      )?.seq ?? 0,
    );
    await sql.run(
      'UPDATE shares SET seq = ?, bytes = MAX(0, bytes + ?) WHERE id = ?',
      latest,
      delta,
      share.id,
    );
    return json({ latest });
  }

  /** A table leaves the share: its records become deletions, which the members apply. */
  async function removeTable(share: ShareRow, table: string): Promise<Response> {
    const rows = await sql.all<{ id: string }>(
      'SELECT id FROM share_records WHERE share_id = ? AND tbl = ? AND deleted_at IS NULL ORDER BY id',
      share.id,
      table,
    );
    if (rows.length === 0) return noContent();
    await sql.run(
      `UPDATE share_records SET deleted_at = ?1, enc = '',
         seq = ?2 + (SELECT key FROM json_each(?4) WHERE value = share_records.id) + 1
       WHERE share_id = ?3 AND id IN (SELECT value FROM json_each(?4))`,
      nowIso(),
      share.seq,
      share.id,
      JSON.stringify(rows.map((row) => row.id)),
    );
    await sql.run(
      `UPDATE shares SET seq = ?, bytes = (SELECT COALESCE(SUM(LENGTH(enc)), 0) FROM share_records
         WHERE share_id = ?2) WHERE id = ?2`,
      share.seq + rows.length,
      share.id,
    );
    return noContent();
  }

  async function members(share: ShareRow): Promise<Response> {
    await sql.run('DELETE FROM share_invites WHERE expires_at <= ?', nowIso());
    const rows = await sql.all<MemberRow>(
      `SELECT * FROM share_members WHERE share_id = ? AND status != 'revoked' ORDER BY created_at`,
      share.id,
    );
    const invites = await sql.all<{ id: string; label_enc: string | null; expires_at: string }>(
      'SELECT id, label_enc, expires_at FROM share_invites WHERE share_id = ? ORDER BY created_at',
      share.id,
    );
    return json({
      keyVersion: share.key_version,
      members: rows.map((row) => ({
        id: row.id,
        status: row.status,
        publicKey: JSON.parse(row.public_key) as unknown,
        ...(row.label_enc ? { label: JSON.parse(row.label_enc) as unknown } : {}),
        ...(row.wrapped_version ? { wrappedVersion: row.wrapped_version } : {}),
        createdAt: row.created_at,
        ...(row.last_seen_at ? { lastSeenAt: row.last_seen_at } : {}),
      })),
      invites: invites.map((row) => ({
        id: row.id,
        ...(row.label_enc ? { label: JSON.parse(row.label_enc) as unknown } : {}),
        expiresAt: row.expires_at,
      })),
    });
  }

  async function invite(request: Request, share: ShareRow): Promise<Response> {
    const { label } = await deps.body(request, schemas.invite);
    await sql.run('DELETE FROM share_invites WHERE expires_at <= ?', nowIso());
    const open = await sql.first<{ n: number }>(
      'SELECT COUNT(*) AS n FROM share_invites WHERE share_id = ?',
      share.id,
    );
    if ((open?.n ?? 0) >= SHARE_MAX_INVITES) throw new HttpError(409, 'too_many_invites');
    const code = randomToken();
    const id = crypto.randomUUID();
    const expiresAt = new Date(deps.now().getTime() + INVITE_DAYS * 86_400_000).toISOString();
    await sql.run(
      `INSERT INTO share_invites (id, code_hash, share_id, label_enc, created_at, expires_at)
       VALUES (?, ?, ?, ?, ?, ?)`,
      id,
      await sha256Hex(code),
      share.id,
      label ? JSON.stringify(label) : null,
      nowIso(),
      expiresAt,
    );
    return json({ id, code, expiresAt }, 201);
  }

  async function join(request: Request): Promise<Response> {
    await deps.limitJoin(request);
    const { code, publicKey } = await deps.body(request, schemas.join);
    const invite = await sql.first<{ id: string; share_id: string; label_enc: string | null }>(
      'SELECT id, share_id, label_enc FROM share_invites WHERE code_hash = ? AND expires_at > ?',
      await sha256Hex(code),
      nowIso(),
    );
    // Unknown, used and expired codes look the same.
    if (!invite) throw new HttpError(404, 'invalid_invite');
    const count = await sql.first<{ n: number }>(
      `SELECT COUNT(*) AS n FROM share_members WHERE share_id = ? AND status != 'revoked'`,
      invite.share_id,
    );
    if ((count?.n ?? 0) >= SHARE_MAX_MEMBERS) throw new HttpError(409, 'too_many_members');
    // Single use: gone before the member exists.
    await sql.run('DELETE FROM share_invites WHERE id = ?', invite.id);
    const memberId = crypto.randomUUID();
    const readToken = randomToken();
    await sql.run(
      `INSERT INTO share_members (id, share_id, status, public_key, read_token_hash, label_enc, created_at)
       VALUES (?, ?, 'pending', ?, ?, ?, ?)`,
      memberId,
      invite.share_id,
      JSON.stringify(publicKey),
      await sha256Hex(readToken),
      invite.label_enc,
      nowIso(),
    );
    return json({ memberId, readToken }, 201);
  }

  async function memberOf(share: ShareRow, id: string): Promise<MemberRow> {
    const row = await sql.first<MemberRow>(
      `SELECT * FROM share_members WHERE id = ? AND share_id = ? AND status != 'revoked'`,
      id,
      share.id,
    );
    if (!row) throw new HttpError(404, 'No such member');
    return row;
  }

  async function pull(url: URL, row: MemberRow): Promise<Response> {
    activeMember(row);
    const since = Number(url.searchParams.get('since') ?? '0');
    if (!Number.isInteger(since) || since < 0) throw new HttpError(400, 'Invalid since');
    const rows = await sql.all<{
      id: string;
      tbl: string;
      updated_at: string;
      deleted_at: string | null;
      key_version: number;
      enc: string;
      seq: number;
    }>(
      `SELECT id, tbl, updated_at, deleted_at, key_version, enc, seq FROM share_records
       WHERE share_id = ? AND seq > ? ORDER BY seq LIMIT ?`,
      row.share_id,
      since,
      SHARE_RECORDS_PER_REQUEST,
    );
    return json({
      records: rows.map((record) => ({
        id: record.id,
        table: record.tbl,
        updatedAt: record.updated_at,
        keyVersion: record.key_version,
        ...(record.deleted_at
          ? { deletedAt: record.deleted_at }
          : { enc: JSON.parse(record.enc) as unknown }),
        seq: record.seq,
      })),
      latest: rows.at(-1)?.seq ?? since,
      more: rows.length === SHARE_RECORDS_PER_REQUEST,
    });
  }

  async function putFile(
    request: Request,
    url: URL,
    owner: ShareOwner,
    fileId: string,
    n: number,
  ): Promise<Response> {
    const files = deps.files;
    if (!files) throw new HttpError(404, 'File sync is not available');
    const total = Number(url.searchParams.get('total'));
    if (!Number.isInteger(total) || total < 1 || total > MAX_CHUNKS || n >= total) {
      throw new HttpError(400, 'Invalid chunk');
    }
    const data = await request.text();
    if (data.length === 0 || data.length > MAX_CHUNK_LENGTH || !BASE64.test(data)) {
      throw new HttpError(400, 'Invalid chunk');
    }
    const usage = await files.first<{ mine: number | null; everyone: number | null }>(
      `SELECT SUM(CASE WHEN user_id = ?1 THEN size END) AS mine, SUM(size) AS everyone
       FROM chunks WHERE NOT (user_id = ?1 AND file_id = ?2 AND n = ?3)`,
      owner.id,
      fileId,
      n,
    );
    if (
      (usage?.mine ?? 0) + data.length > owner.fileQuota ||
      (usage?.everyone ?? 0) + data.length > deps.filesTotalBytes
    ) {
      throw new HttpError(507, 'File storage full');
    }
    await files.run(
      `INSERT INTO chunks (user_id, file_id, n, total, size, data) VALUES (?, ?, ?, ?, ?, ?)
       ON CONFLICT (user_id, file_id, n) DO UPDATE SET total = excluded.total,
         size = excluded.size, data = excluded.data`,
      owner.id,
      fileId,
      n,
      total,
      data.length,
      data,
    );
    return noContent();
  }

  async function getFile(row: MemberRow, fileId: string, n: number): Promise<Response> {
    activeMember(row);
    const files = deps.files;
    if (!files) throw new HttpError(404, 'File sync is not available');
    const owner = await sql.first<{ user_id: string }>(
      'SELECT user_id FROM shares WHERE id = ?',
      row.share_id,
    );
    const chunk = await files.first<{ total: number; data: string }>(
      'SELECT total, data FROM chunks WHERE user_id = ? AND file_id = ? AND n = ?',
      owner?.user_id ?? '',
      fileId,
      n,
    );
    if (!chunk) throw new HttpError(404, 'Not found');
    return new Response(chunk.data, {
      headers: {
        'Content-Type': 'text/plain',
        'Cache-Control': 'no-store',
        'X-Chunks': String(chunk.total),
      },
    });
  }

  /** Deletes the owner's share, its records, members, invites and files. */
  async function removeShare(ownerId: string): Promise<void> {
    const share = await sql.first<{ id: string }>(
      'SELECT id FROM shares WHERE user_id = ?',
      ownerId,
    );
    if (!share) return;
    await deps.files?.run(
      `DELETE FROM chunks WHERE user_id = ? AND file_id LIKE '${SHARE_FILE_PREFIX}%'`,
      ownerId,
    );
    await sql.run('DELETE FROM share_records WHERE share_id = ?', share.id);
    await sql.run('DELETE FROM share_invites WHERE share_id = ?', share.id);
    await sql.run('DELETE FROM share_members WHERE share_id = ?', share.id);
    await sql.run('DELETE FROM shares WHERE id = ?', share.id);
  }

  /** The share routes; null when the path is not one of them. */
  async function route(request: Request, url: URL): Promise<Response | null> {
    const path = url.pathname;
    const method = request.method;
    if (path !== '/v1/shares' && !path.startsWith('/v1/shares/')) return null;

    // Family member routes: the read token, never the account's.
    if (method === 'POST' && path === '/v1/shares/join') return join(request);
    if (method === 'GET' && path === '/v1/shares/me') {
      const row = await member(request);
      return json({
        status: row.status,
        shareId: row.share_id,
        keyVersion: row.key_version,
        ...(row.status === 'active' && row.wrapped_key
          ? {
              wrappedKey: JSON.parse(row.wrapped_key) as unknown,
              wrappedVersion: row.wrapped_version,
            }
          : {}),
      });
    }
    if (method === 'GET' && path === '/v1/shares/pull') return pull(url, await member(request));
    const file = /^\/v1\/shares\/files\/([A-Za-z0-9-]{1,62})(?:\/(\d{1,3}))?$/.exec(path);
    const fileId = file?.[1] ? `${SHARE_FILE_PREFIX}${file[1]}` : undefined;
    if (method === 'GET' && fileId && file?.[2] !== undefined) {
      return getFile(await member(request), fileId, Number(file[2]));
    }

    // Owner routes: the account's session token.
    const owner = await deps.owner(request);
    if (method === 'POST' && path === '/v1/shares') {
      const existing = await sql.first<ShareRow>(
        'SELECT * FROM shares WHERE user_id = ?',
        owner.id,
      );
      if (existing) return json({ id: existing.id, keyVersion: existing.key_version });
      const id = crypto.randomUUID();
      await sql.run(
        'INSERT INTO shares (id, user_id, created_at) VALUES (?, ?, ?)',
        id,
        owner.id,
        nowIso(),
      );
      return json({ id, keyVersion: 1 }, 201);
    }
    if (method === 'DELETE' && path === '/v1/shares') {
      await removeShare(owner.id);
      return noContent();
    }
    const share = await shareOf(owner);
    if (method === 'GET' && path === '/v1/shares/members') return members(share);
    if (method === 'POST' && path === '/v1/shares/changes') return pushChanges(request, share);
    if (method === 'POST' && path === '/v1/shares/rotate') {
      const { keyVersion: next } = await deps.body(request, schemas.rotate);
      if (next === share.key_version) return noContent();
      if (next !== share.key_version + 1) throw new HttpError(409, 'key_version');
      await sql.run(
        'UPDATE shares SET key_version = ? WHERE id = ? AND key_version = ?',
        next,
        share.id,
        share.key_version,
      );
      return noContent();
    }
    if (method === 'POST' && path === '/v1/shares/invites') return invite(request, share);
    const table = /^\/v1\/shares\/tables\/([a-zA-Z]{1,40})$/.exec(path)?.[1];
    if (method === 'DELETE' && table) return removeTable(share, table);
    const inviteId = /^\/v1\/shares\/invites\/([0-9a-f-]{36})$/.exec(path)?.[1];
    if (method === 'DELETE' && inviteId) {
      await sql.run('DELETE FROM share_invites WHERE id = ? AND share_id = ?', inviteId, share.id);
      return noContent();
    }
    const memberId = /^\/v1\/shares\/members\/([0-9a-f-]{36})$/.exec(path)?.[1];
    if (memberId && method === 'PUT') {
      const input = await deps.body(request, schemas.approve);
      if (input.keyVersion !== share.key_version) throw new HttpError(409, 'key_version');
      // Wrapped on the owner's device for this member's public key, after the owner
      // checked the verification code; the server cannot check it and never unwraps it.
      const row = await memberOf(share, memberId);
      await sql.run(
        `UPDATE share_members SET status = 'active', wrapped_key = ?, wrapped_version = ? WHERE id = ?`,
        JSON.stringify(input.wrappedKey),
        input.keyVersion,
        row.id,
      );
      return noContent();
    }
    if (memberId && method === 'DELETE') {
      const row = await memberOf(share, memberId);
      await sql.run(
        `UPDATE share_members SET status = 'revoked', wrapped_key = NULL, wrapped_version = NULL,
           revoked_at = ? WHERE id = ?`,
        nowIso(),
        row.id,
      );
      return noContent();
    }
    if (fileId && method === 'PUT' && file?.[2] !== undefined) {
      return putFile(request, url, owner, fileId, Number(file[2]));
    }
    if (fileId && method === 'DELETE' && file?.[2] === undefined) {
      await deps.files?.run(
        'DELETE FROM chunks WHERE user_id = ? AND file_id = ?',
        owner.id,
        fileId,
      );
      return noContent();
    }
    throw new HttpError(404, 'Not found');
  }

  return { route, removeShare };
}
