import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../server/src/app';
import { memorySql } from '../../server/test/sqlite';
import { SyncApi, SyncHttpError } from '../sync/api';
import { ShareApi } from './api';
import {
  exportPublicKey,
  generateMemberKeys,
  generateShareKey,
  openBytes,
  openRecord,
  sealBytes,
  sealRecord,
  unwrapShareKey,
  verificationCode,
  wrapShareKey,
} from './crypto';

const SERVER = 'https://sync.test';
let shares: ShareApi;
let sync: SyncApi;
let serverDb: ReturnType<typeof memorySql>['db'];
let fileDb: ReturnType<typeof memorySql>['db'];

beforeEach(() => {
  const records = memorySql();
  const files = memorySql('migrations-files');
  serverDb = records.db;
  fileDb = files.db;
  const handle = createApp({
    sql: records.sql,
    files: files.sql,
    preloginSecret: 'secret',
    allowedOrigins: [],
    minIterations: 1,
  });
  const fetchImpl: typeof fetch = (input, init) => handle(new Request(input, init));
  shares = new ShareApi(SERVER, fetchImpl);
  sync = new SyncApi(SERVER, fetchImpl);
});

async function ownerToken(): Promise<string> {
  const blob = { iv: 'aXY=', data: 'ZGF0YQ==' };
  const { token } = await sync.register({
    email: 'dono@example.pt',
    salt: 'c2FsdA==',
    iterations: 1,
    authKey: 'a'.repeat(64),
    wrappedKey: { byPassword: blob, byRecoveryKey: blob, recoverySalt: 'c2FsdA==' },
    ownerProof: 'b'.repeat(64),
  });
  return token;
}

describe('the share protocol, end to end', () => {
  it('invite, join, same code on both screens, approve, read; the server sees only ciphertext', async () => {
    // Owner: a share and its key (kept in the owner's settings in the app).
    const owner = await ownerToken();
    const share = await shares.create(owner);
    const shareKey = await generateShareKey();
    const invite = await shares.invite(owner);

    // Member: a key pair, then the code from the link.
    const memberKeys = await generateMemberKeys();
    const memberPublic = await exportPublicKey(memberKeys.publicKey);
    const joined = await shares.join(invite.code, memberPublic);
    const codeOnMember = await verificationCode(memberPublic);
    expect(await shares.me(joined.readToken)).toMatchObject({ status: 'pending', keyVersion: 1 });

    // Owner: the request shows the same code; approved, the key is wrapped for that member.
    const { members } = await shares.members(owner);
    const request = members.find((member) => member.id === joined.memberId);
    expect(request?.status).toBe('pending');
    expect(await verificationCode(request!.publicKey)).toBe(codeOnMember);
    const context = { shareId: share.id, keyVersion: share.keyVersion };
    await shares.approve(
      owner,
      joined.memberId,
      share.keyVersion,
      await wrapShareKey(shareKey, request!.publicKey, context),
    );

    // Owner sends a record and a file, sealed with the share key.
    const invoice = { id: 'i1', supplier: 'Fornecedor Sintético', totalCents: 4321 };
    const ref = { table: 'invoices', id: 'i1', keyVersion: share.keyVersion };
    await shares.push(owner, [
      {
        id: 'i1',
        table: 'invoices',
        updatedAt: '2026-12-12T10:00:00.000Z',
        keyVersion: share.keyVersion,
        enc: await sealRecord(shareKey, ref, invoice),
      },
    ]);
    const pdf = new TextEncoder().encode('%PDF-1.7 Fornecedor Sintético');
    const sealedFile = await sealBytes(shareKey, 'f1', pdf);
    await shares.putFileChunk(owner, 'f1', 0, 1, btoa(JSON.stringify(sealedFile)));

    // Member: opens the key, reads the record and the file.
    const me = await shares.me(joined.readToken);
    expect(me).toMatchObject({ status: 'active', keyVersion: 1, wrappedVersion: 1 });
    const key = await unwrapShareKey(me.wrappedKey!, memberKeys.privateKey, context);
    const pulled = await shares.pull(joined.readToken, 0);
    expect(pulled.records).toHaveLength(1);
    const [received] = pulled.records;
    expect(await openRecord(key, ref, received!.enc!)).toEqual(invoice);
    const chunk = await shares.getFileChunk(joined.readToken, 'f1', 0);
    expect(chunk.total).toBe(1);
    expect(await openBytes(key, 'f1', JSON.parse(atob(chunk.data)) as typeof sealedFile)).toEqual(
      pdf,
    );

    // Nothing readable on the server: no names, amounts, key or file contents.
    const stored =
      JSON.stringify(serverDb.prepare('SELECT * FROM share_records').all()) +
      JSON.stringify(serverDb.prepare('SELECT * FROM share_members').all()) +
      JSON.stringify(fileDb.prepare('SELECT * FROM chunks').all());
    expect(stored).not.toContain('Sintético');
    expect(stored).not.toContain('4321');
    expect(stored).not.toContain('PDF');
    expect(stored).not.toContain(invite.code);
    expect(stored).not.toContain(joined.readToken);
  });

  it('the member cannot write with its token, and stops reading once revoked', async () => {
    const owner = await ownerToken();
    await shares.create(owner);
    const invite = await shares.invite(owner);
    const memberKeys = await generateMemberKeys();
    const joined = await shares.join(invite.code, await exportPublicKey(memberKeys.publicKey));
    await expect(shares.push(joined.readToken, [])).rejects.toMatchObject({ status: 401 });
    await expect(shares.invite(joined.readToken)).rejects.toBeInstanceOf(SyncHttpError);

    await shares.revoke(owner, joined.memberId);
    expect((await shares.me(joined.readToken)).status).toBe('revoked');
    await expect(shares.pull(joined.readToken, 0)).rejects.toMatchObject({ status: 403 });
  });
});
