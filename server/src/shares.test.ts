import { beforeEach, describe, expect, it } from 'vitest';
import { memorySql } from '../test/sqlite';
import { createApp } from './app';
import { runMaintenance } from './maintenance';

const AUTH = 'a'.repeat(64);
const WRAPPED = {
  byPassword: { iv: 'aXY=', data: 'ZGF0YQ==' },
  byRecoveryKey: { iv: 'aXY=', data: 'cmVj' },
  recoverySalt: 'c2FsdA==',
};
/** A syntactically valid P-256 public key (the server never uses it). */
const PUBLIC_KEY = { kty: 'EC', crv: 'P-256', x: 'x'.repeat(43), y: 'y'.repeat(43) };
const WRAP = { epk: PUBLIC_KEY, data: 'd3JhcHBlZA==' };

let handle: ReturnType<typeof createApp>;
let db: ReturnType<typeof memorySql>['db'];
let sql: ReturnType<typeof memorySql>['sql'];
let files: ReturnType<typeof memorySql>;
let clock: Date;

beforeEach(() => {
  const memory = memorySql();
  db = memory.db;
  sql = memory.sql;
  files = memorySql('migrations-files');
  clock = new Date('2026-12-12T12:00:00Z');
  handle = createApp({
    sql,
    files: files.sql,
    preloginSecret: 'secret',
    allowedOrigins: [],
    now: () => clock,
    fileQuotaBytes: 100,
  });
});

async function call(method: string, path: string, body?: unknown, token?: string) {
  const headers: Record<string, string> = {};
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (token) headers.Authorization = `Bearer ${token}`;
  const response = await handle(
    new Request(`https://sync.example${path}`, {
      method,
      headers,
      ...(body === undefined
        ? {}
        : { body: typeof body === 'string' ? body : JSON.stringify(body) }),
    }),
  );
  const text = await response.text();
  let parsed: Record<string, unknown> | null;
  try {
    parsed = text ? (JSON.parse(text) as Record<string, unknown>) : null;
  } catch {
    parsed = null;
  }
  return { status: response.status, body: parsed, text };
}

async function register(email = 'dono@example.pt') {
  const result = await call('POST', '/v1/register', {
    email,
    salt: 'c2FsdHNhbHQ=',
    iterations: 600_000,
    authKey: AUTH,
    wrappedKey: WRAPPED,
  });
  return result.body?.token as string;
}

function record(id: string, updatedAt: string, keyVersion = 1, data = 'Y2lmcmFkbw==') {
  return { id, table: 'invoices', updatedAt, keyVersion, enc: { iv: 'aXY=', data } };
}

/** An owner with a share and an approved member. */
async function sharedWithMember() {
  const owner = await register();
  await call('POST', '/v1/shares', undefined, owner);
  const invite = await call('POST', '/v1/shares/invites', {}, owner);
  const joined = await call('POST', '/v1/shares/join', {
    code: invite.body?.code,
    publicKey: PUBLIC_KEY,
  });
  const memberId = joined.body?.memberId as string;
  const reader = joined.body?.readToken as string;
  await call('PUT', `/v1/shares/members/${memberId}`, { keyVersion: 1, wrappedKey: WRAP }, owner);
  return { owner, memberId, reader };
}

describe('creating a share', () => {
  it('needs an account, and gives one share per account', async () => {
    expect((await call('POST', '/v1/shares')).status).toBe(401);
    const owner = await register();
    const first = await call('POST', '/v1/shares', undefined, owner);
    expect(first.status).toBe(201);
    expect(first.body?.keyVersion).toBe(1);
    const again = await call('POST', '/v1/shares', undefined, owner);
    expect(again.body?.id).toBe(first.body?.id);
    expect(db.prepare('SELECT COUNT(*) AS n FROM shares').get()).toEqual({ n: 1 });
  });
});

describe('invites and approval', () => {
  it('a member joins with a single-use code and reads only once approved', async () => {
    const owner = await register();
    await call('POST', '/v1/shares', undefined, owner);
    const label = { iv: 'aXY=', data: 'bm9tZQ==' };
    const invite = await call('POST', '/v1/shares/invites', { label }, owner);
    expect(invite.status).toBe(201);
    const code = invite.body?.code as string;
    // Only a hash of the code is kept.
    expect(JSON.stringify(db.prepare('SELECT * FROM share_invites').all())).not.toContain(code);

    const joined = await call('POST', '/v1/shares/join', { code, publicKey: PUBLIC_KEY });
    expect(joined.status).toBe(201);
    const reader = joined.body?.readToken as string;
    const memberId = joined.body?.memberId as string;
    expect((await call('POST', '/v1/shares/join', { code, publicKey: PUBLIC_KEY })).status).toBe(
      404,
    );

    expect((await call('GET', '/v1/shares/me', undefined, reader)).body).toEqual({
      status: 'pending',
      shareId: expect.any(String),
      keyVersion: 1,
    });
    expect((await call('GET', '/v1/shares/pull', undefined, reader)).status).toBe(403);

    const list = await call('GET', '/v1/shares/members', undefined, owner);
    expect(list.body?.members).toEqual([
      expect.objectContaining({ id: memberId, status: 'pending', publicKey: PUBLIC_KEY, label }),
    ]);
    expect(list.body?.invites).toEqual([]);

    expect(
      (
        await call(
          'PUT',
          `/v1/shares/members/${memberId}`,
          { keyVersion: 1, wrappedKey: WRAP },
          owner,
        )
      ).status,
    ).toBe(204);
    expect((await call('GET', '/v1/shares/me', undefined, reader)).body).toEqual({
      status: 'active',
      shareId: expect.any(String),
      keyVersion: 1,
      wrappedKey: WRAP,
      wrappedVersion: 1,
    });
    expect((await call('GET', '/v1/shares/pull', undefined, reader)).status).toBe(200);
  });

  it('refuses an expired code, and limits invites and members', async () => {
    const owner = await register();
    await call('POST', '/v1/shares', undefined, owner);
    const old = await call('POST', '/v1/shares/invites', {}, owner);
    clock = new Date('2026-12-19T12:00:01Z');
    expect(
      (await call('POST', '/v1/shares/join', { code: old.body?.code, publicKey: PUBLIC_KEY }))
        .status,
    ).toBe(404);

    for (let i = 0; i < 3; i++) {
      expect((await call('POST', '/v1/shares/invites', {}, owner)).status).toBe(201);
    }
    expect((await call('POST', '/v1/shares/invites', {}, owner)).status).toBe(409);

    // Five members at most (pending or active).
    db.prepare('DELETE FROM share_invites').run();
    for (let i = 0; i < 5; i++) {
      const invite = await call('POST', '/v1/shares/invites', {}, owner);
      const joined = await call('POST', '/v1/shares/join', {
        code: invite.body?.code,
        publicKey: PUBLIC_KEY,
      });
      expect(joined.status).toBe(201);
    }
    const sixth = await call('POST', '/v1/shares/invites', {}, owner);
    expect(
      (await call('POST', '/v1/shares/join', { code: sixth.body?.code, publicKey: PUBLIC_KEY }))
        .status,
    ).toBe(409);
  });

  it('the owner can cancel an invite', async () => {
    const owner = await register();
    await call('POST', '/v1/shares', undefined, owner);
    const invite = await call('POST', '/v1/shares/invites', {}, owner);
    await call('DELETE', `/v1/shares/invites/${invite.body?.id as string}`, undefined, owner);
    expect(
      (await call('POST', '/v1/shares/join', { code: invite.body?.code, publicKey: PUBLIC_KEY }))
        .status,
    ).toBe(404);
  });
});

describe('records', () => {
  it('the owner sends ciphertext; an active member reads it, deletions without contents', async () => {
    const { owner, reader } = await sharedWithMember();
    const sent = await call(
      'POST',
      '/v1/shares/changes',
      {
        records: [
          record('r1', '2026-12-12T10:00:00.000Z'),
          { ...record('r2', '2026-12-12T10:00:00.000Z'), deletedAt: '2026-12-12T10:00:00.000Z' },
        ],
      },
      owner,
    );
    expect(sent.body).toEqual({ latest: 2 });
    const pulled = await call('GET', '/v1/shares/pull?since=0', undefined, reader);
    expect(pulled.body).toEqual({
      records: [
        {
          id: 'r1',
          table: 'invoices',
          updatedAt: '2026-12-12T10:00:00.000Z',
          keyVersion: 1,
          enc: { iv: 'aXY=', data: 'Y2lmcmFkbw==' },
          seq: 1,
        },
        {
          id: 'r2',
          table: 'invoices',
          updatedAt: '2026-12-12T10:00:00.000Z',
          keyVersion: 1,
          deletedAt: '2026-12-12T10:00:00.000Z',
          seq: 2,
        },
      ],
      latest: 2,
      more: false,
    });
    expect((await call('GET', '/v1/shares/pull?since=2', undefined, reader)).body?.records).toEqual(
      [],
    );
  });

  it('keeps the last write; an older one is skipped', async () => {
    const { owner, reader } = await sharedWithMember();
    await call(
      'POST',
      '/v1/shares/changes',
      { records: [record('r1', '2026-12-12T11:00:00Z', 1, 'bm92bw==')] },
      owner,
    );
    await call(
      'POST',
      '/v1/shares/changes',
      { records: [record('r1', '2026-12-12T10:00:00Z', 1, 'dmVsaG8=')] },
      owner,
    );
    const pulled = await call('GET', '/v1/shares/pull', undefined, reader);
    expect(pulled.body?.records).toEqual([
      expect.objectContaining({ enc: { iv: 'aXY=', data: 'bm92bw==' } }),
    ]);
  });

  it('the read token cannot write anything', async () => {
    const { reader, memberId } = await sharedWithMember();
    const writes: [string, string, unknown?][] = [
      ['POST', '/v1/shares/changes', { records: [record('x', '2026-12-12T10:00:00Z')] }],
      ['POST', '/v1/shares/invites', {}],
      ['POST', '/v1/shares/rotate', { keyVersion: 2 }],
      ['PUT', `/v1/shares/members/${memberId}`, { keyVersion: 1, wrappedKey: WRAP }],
      ['DELETE', `/v1/shares/members/${memberId}`],
      ['DELETE', '/v1/shares/tables/invoices'],
      ['DELETE', '/v1/shares'],
      ['PUT', '/v1/shares/files/f1/0?total=1', 'QUJD'],
      ['DELETE', '/v1/shares/files/f1'],
      ['GET', '/v1/shares/members'],
      ['POST', '/v1/changes', { records: [] }],
      ['GET', '/v1/changes'],
    ];
    for (const [method, path, body] of writes) {
      expect([method, path, (await call(method, path, body, reader)).status]).toEqual([
        method,
        path,
        401,
      ]);
    }
    expect(db.prepare('SELECT COUNT(*) AS n FROM share_records').get()).toEqual({ n: 0 });
  });

  it('refuses records under another key version', async () => {
    const { owner } = await sharedWithMember();
    const stale = await call(
      'POST',
      '/v1/shares/changes',
      { records: [record('r1', '2026-12-12T10:00:00Z', 2)] },
      owner,
    );
    expect(stale.status).toBe(409);
  });

  it('a table leaving the share turns its records into deletions, and it can come back', async () => {
    const { owner, reader } = await sharedWithMember();
    await call(
      'POST',
      '/v1/shares/changes',
      {
        records: [
          record('r1', '2026-12-12T10:00:00Z'),
          { ...record('i1', '2026-12-12T10:00:00Z'), table: 'incomes' },
          { ...record('i2', '2026-12-12T10:00:00Z'), table: 'incomes' },
        ],
      },
      owner,
    );
    expect((await call('DELETE', '/v1/shares/tables/incomes', undefined, owner)).status).toBe(204);
    const pulled = await call('GET', '/v1/shares/pull?since=3', undefined, reader);
    expect(pulled.body?.records).toEqual([
      expect.objectContaining({ id: 'i1', deletedAt: clock.toISOString(), seq: 4 }),
      expect.objectContaining({ id: 'i2', deletedAt: clock.toISOString(), seq: 5 }),
    ]);
    expect(
      JSON.stringify(db.prepare(`SELECT enc FROM share_records WHERE tbl = 'incomes'`).all()),
    ).not.toContain('Y2lm');

    // Shared again: the same records, at the same time, come back.
    await call(
      'POST',
      '/v1/shares/changes',
      { records: [{ ...record('i1', '2026-12-12T10:00:00Z'), table: 'incomes' }] },
      owner,
    );
    const back = await call('GET', '/v1/shares/pull?since=5', undefined, reader);
    expect(back.body?.records).toEqual([expect.objectContaining({ id: 'i1', seq: 6 })]);
    expect(back.body?.records).not.toEqual([
      expect.objectContaining({ deletedAt: expect.anything() }),
    ]);
  });

  it('counts the records for a quota of their own', async () => {
    handle = createApp({
      sql,
      preloginSecret: 'secret',
      allowedOrigins: [],
      now: () => clock,
      recordQuotaBytes: 200,
    });
    const { owner } = await sharedWithMember();
    const big = 'QUJD'.repeat(60);
    const full = await call(
      'POST',
      '/v1/shares/changes',
      { records: [record('r1', '2026-12-12T10:00:00Z', 1, big)] },
      owner,
    );
    expect(full.status).toBe(507);
  });
});

describe('revoking and key rotation', () => {
  it('a revoked member reads nothing more; the others get the new key', async () => {
    const { owner, memberId, reader } = await sharedWithMember();
    const invite = await call('POST', '/v1/shares/invites', {}, owner);
    const second = await call('POST', '/v1/shares/join', {
      code: invite.body?.code,
      publicKey: PUBLIC_KEY,
    });
    const otherId = second.body?.memberId as string;
    const otherReader = second.body?.readToken as string;
    await call('PUT', `/v1/shares/members/${otherId}`, { keyVersion: 1, wrappedKey: WRAP }, owner);

    expect((await call('DELETE', `/v1/shares/members/${memberId}`, undefined, owner)).status).toBe(
      204,
    );
    expect((await call('GET', '/v1/shares/pull', undefined, reader)).status).toBe(403);
    expect((await call('GET', '/v1/shares/me', undefined, reader)).body).toEqual({
      status: 'revoked',
      shareId: expect.any(String),
      keyVersion: 1,
    });
    const listed = await call('GET', '/v1/shares/members', undefined, owner);
    expect((listed.body?.members as { id: string }[]).map((m) => m.id)).toEqual([otherId]);

    // Rotation: only the next version; records under the old one are refused after it.
    expect((await call('POST', '/v1/shares/rotate', { keyVersion: 3 }, owner)).status).toBe(409);
    expect((await call('POST', '/v1/shares/rotate', { keyVersion: 2 }, owner)).status).toBe(204);
    expect((await call('POST', '/v1/shares/rotate', { keyVersion: 2 }, owner)).status).toBe(204);
    expect(
      (
        await call(
          'POST',
          '/v1/shares/changes',
          { records: [record('r1', '2026-12-12T10:00:00Z', 1)] },
          owner,
        )
      ).status,
    ).toBe(409);
    // The member who stays still has the old key until the owner's device wraps the new one.
    expect((await call('GET', '/v1/shares/me', undefined, otherReader)).body).toMatchObject({
      keyVersion: 2,
      wrappedVersion: 1,
    });
    await call('PUT', `/v1/shares/members/${otherId}`, { keyVersion: 2, wrappedKey: WRAP }, owner);
    expect((await call('GET', '/v1/shares/me', undefined, otherReader)).body).toMatchObject({
      keyVersion: 2,
      wrappedVersion: 2,
    });

    // The same record sent again under the new key replaces the old one, at the same time.
    await call(
      'POST',
      '/v1/shares/changes',
      { records: [record('r1', '2026-12-12T10:00:00Z', 2)] },
      owner,
    );
    const pulled = await call('GET', '/v1/shares/pull', undefined, otherReader);
    expect(pulled.body?.records).toEqual([expect.objectContaining({ id: 'r1', keyVersion: 2 })]);
  });

  it('maintenance forgets revoked members after 30 days', async () => {
    const { owner, memberId } = await sharedWithMember();
    await call('DELETE', `/v1/shares/members/${memberId}`, undefined, owner);
    clock = new Date('2027-01-12T12:00:01Z');
    await runMaintenance({ sql, now: () => clock });
    expect(db.prepare('SELECT COUNT(*) AS n FROM share_members').get()).toEqual({ n: 0 });
  });
});

describe('shared files', () => {
  it('the owner writes, an active member reads; they count for the owner’s quota', async () => {
    const { owner, reader } = await sharedWithMember();
    expect((await call('PUT', '/v1/shares/files/f1/0?total=1', 'QUJD', owner)).status).toBe(204);
    const read = await call('GET', '/v1/shares/files/f1/0', undefined, reader);
    expect(read.text).toBe('QUJD');
    // Stored with the owner's files, so the owner's usage shows them.
    expect((await call('GET', '/v1/files/usage', undefined, owner)).body?.used).toBe(4);
    const tooBig = await call('PUT', '/v1/shares/files/f2/0?total=1', 'QUJD'.repeat(30), owner);
    expect(tooBig.status).toBe(507);
    await call('DELETE', '/v1/shares/files/f1', undefined, owner);
    expect((await call('GET', '/v1/shares/files/f1/0', undefined, reader)).status).toBe(404);
  });

  it('a member reads only from the share it joined', async () => {
    const { reader } = await sharedWithMember();
    const stranger = await register('outro@example.pt');
    await call('PUT', '/v1/files/f9/0?total=1', 'QUJD', stranger);
    expect((await call('GET', '/v1/shares/files/f9/0', undefined, reader)).status).toBe(404);
  });
});

describe('ending a share', () => {
  it('stopping the share deletes everything, files included', async () => {
    const { owner, reader } = await sharedWithMember();
    await call(
      'POST',
      '/v1/shares/changes',
      { records: [record('r1', '2026-12-12T10:00:00Z')] },
      owner,
    );
    await call('PUT', '/v1/shares/files/f1/0?total=1', 'QUJD', owner);
    await call('PUT', '/v1/files/own/0?total=1', 'REVG', owner);
    expect((await call('DELETE', '/v1/shares', undefined, owner)).status).toBe(204);
    for (const table of ['shares', 'share_records', 'share_members', 'share_invites']) {
      expect([table, db.prepare(`SELECT COUNT(*) AS n FROM ${table}`).get()]).toEqual([
        table,
        { n: 0 },
      ]);
    }
    expect(files.db.prepare('SELECT file_id FROM chunks').all()).toEqual([{ file_id: 'own' }]);
    expect((await call('GET', '/v1/shares/pull', undefined, reader)).status).toBe(401);
  });

  it('deleting the account deletes the share; moving to the cloud keeps it', async () => {
    const { owner } = await sharedWithMember();
    await call('PUT', '/v1/shares/files/f1/0?total=1', 'QUJD', owner);
    await call('PUT', '/v1/files/own/0?total=1', 'REVG', owner);
    await call('POST', '/v1/moved', { to: 'cloud', deleteData: true }, owner);
    expect(files.db.prepare('SELECT file_id FROM chunks').all()).toEqual([{ file_id: 's-f1' }]);
    // The share keeps working for an account that syncs through its cloud.
    expect(
      (
        await call(
          'POST',
          '/v1/shares/changes',
          { records: [record('r1', '2026-12-12T10:00:00Z')] },
          owner,
        )
      ).status,
    ).toBe(200);

    expect((await call('DELETE', '/v1/account', undefined, owner)).status).toBe(204);
    expect(db.prepare('SELECT COUNT(*) AS n FROM share_records').get()).toEqual({ n: 0 });
    expect(db.prepare('SELECT COUNT(*) AS n FROM share_members').get()).toEqual({ n: 0 });
    expect(files.db.prepare('SELECT COUNT(*) AS n FROM chunks').get()).toEqual({ n: 0 });
  });

  it('maintenance removing an inactive owner removes the share', async () => {
    const { owner } = await sharedWithMember();
    await call(
      'POST',
      '/v1/shares/changes',
      { records: [record('r1', '2026-12-12T10:00:00Z')] },
      owner,
    );
    clock = new Date('2028-01-01T00:00:00Z');
    const result = await runMaintenance({ sql, files: files.sql, now: () => clock });
    expect(result.removed).toBe(1);
    expect(db.prepare('SELECT COUNT(*) AS n FROM shares').get()).toEqual({ n: 0 });
    expect(db.prepare('SELECT COUNT(*) AS n FROM share_records').get()).toEqual({ n: 0 });
  });
});
