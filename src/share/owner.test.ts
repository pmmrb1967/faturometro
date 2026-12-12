import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../server/src/app';
import { memorySql } from '../../server/test/sqlite';
import { profilesDb } from '../db/profiles';
import { createRepositories } from '../db/repositories';
import { ProfileDb } from '../db/schema';
import { createAccount } from '../features/auth/accounts';
import { getSettings } from '../features/settings/settings';
import { SyncApi } from '../sync/api';
import { enableSync } from '../sync/account';
import { ShareApi } from './api';
import {
  exportPublicKey,
  generateMemberKeys,
  openRecord,
  unwrapShareKey,
  verificationCode,
} from './crypto';
import {
  approveMember,
  createInvite,
  enableShare,
  linkShareAccount,
  listMembers,
  pushShare,
  revokeMember,
  setShareGroups,
  ShareError,
  stopSharing,
} from './owner';

const ITERATIONS = 1_000;
const SERVER = 'https://sync.test';
const PASSWORD = 'palavra-passe-longa';

let syncApi: SyncApi;
let shareApi: ShareApi;
let serverDb: ReturnType<typeof memorySql>['db'];

beforeEach(async () => {
  await profilesDb.profiles.clear();
  const records = memorySql();
  serverDb = records.db;
  const handle = createApp({
    sql: records.sql,
    files: memorySql('migrations-files').sql,
    preloginSecret: 'secret',
    allowedOrigins: [],
    minIterations: ITERATIONS,
  });
  const fetchImpl: typeof fetch = (input, init) => handle(new Request(input, init));
  syncApi = new SyncApi(SERVER, fetchImpl);
  shareApi = new ShareApi(SERVER, fetchImpl);
});

/** An owner with a local account only (no sync), linked to the server for the share. */
async function owner() {
  const account = await createAccount('dono@example.pt', PASSWORD, ITERATIONS);
  const repos = createRepositories(new ProfileDb(account.profile.id), account.masterKey);
  const profile = await linkShareAccount({
    profile: account.profile,
    masterKey: account.masterKey,
    password: PASSWORD,
    serverUrl: SERVER,
    api: syncApi,
    iterations: ITERATIONS,
  });
  const ctx = { profile, masterKey: account.masterKey, repos, api: shareApi };
  await enableShare(ctx);
  return ctx;
}

/** A family member who joined with an invite and was approved; reads like the app will. */
async function approvedMember(ctx: Awaited<ReturnType<typeof owner>>) {
  const { link } = await createInvite({ ...ctx, name: 'Rita', origin: 'https://app.test' });
  const code = new URLSearchParams(link.split('#')[1]).get('c')!;
  const keys = await generateMemberKeys();
  const publicKey = await exportPublicKey(keys.publicKey);
  const joined = await shareApi.join(code, publicKey);
  const { members } = await listMembers(ctx);
  const request = members.find((member) => member.id === joined.memberId)!;
  expect(request.code).toBe(await verificationCode(publicKey));
  expect(request.label).toBe('Rita');
  await approveMember({ ...ctx, member: request });
  const share = (await getSettings(ctx.repos)).familyShare!;
  const me = await shareApi.me(joined.readToken);
  const key = await unwrapShareKey(me.wrappedKey!, keys.privateKey, {
    shareId: share.shareId,
    keyVersion: share.keyVersion,
  });
  return {
    ...joined,
    key,
    /** Everything pulled, opened: `table:id` → value (null for deletions). */
    async read(): Promise<Map<string, unknown>> {
      const result = new Map<string, unknown>();
      const pulled = await shareApi.pull(joined.readToken, 0);
      for (const record of pulled.records) {
        result.set(
          `${record.table}:${record.id}`,
          record.deletedAt
            ? null
            : await openRecord(
                key,
                { table: record.table, id: record.id, keyVersion: record.keyVersion },
                record.enc!,
              ),
        );
      }
      return result;
    },
  };
}

function contract(id: string) {
  return {
    id,
    providerId: 'p1',
    sector: 'electricity' as const,
    label: 'Luz da casa',
    active: true,
    createdAt: '2026-12-01T10:00:00.000Z',
  };
}

describe('linking and turning the share on', () => {
  it('makes the server account with the password, without turning sync on', async () => {
    const ctx = await owner();
    expect(ctx.profile.sync).toBeUndefined();
    expect(ctx.profile.shareLink?.serverUrl).toBe(SERVER);
    const share = (await getSettings(ctx.repos)).familyShare;
    expect(share).toMatchObject({ serverUrl: SERVER, keyVersion: 1, groups: {} });
    expect(serverDb.prepare('SELECT COUNT(*) AS n FROM records').get()).toEqual({ n: 0 });
    // Turning it on again keeps the same share and key.
    expect(await enableShare(ctx)).toEqual(share);
  });

  it('signs in to an account that is already there, and refuses a wrong password', async () => {
    const account = await createAccount('dono@example.pt', PASSWORD, ITERATIONS);
    const link = (profile = account.profile, password = PASSWORD) =>
      linkShareAccount({
        profile,
        masterKey: account.masterKey,
        password,
        serverUrl: SERVER,
        api: syncApi,
        iterations: ITERATIONS,
      });
    await link();
    const again = await link({ ...account.profile });
    expect(again.shareLink).toBeDefined();
    await expect(link(account.profile, 'outra')).rejects.toMatchObject({ code: 'wrong_password' });
  });

  it('uses the sync session of a device that syncs with the server', async () => {
    const account = await createAccount('dono@example.pt', PASSWORD, ITERATIONS);
    const profile = await enableSync({
      profile: account.profile,
      masterKey: account.masterKey,
      password: PASSWORD,
      serverUrl: SERVER,
      api: syncApi,
      iterations: ITERATIONS,
    });
    const linked = await linkShareAccount({
      profile,
      masterKey: account.masterKey,
      password: PASSWORD,
      api: syncApi,
    });
    expect(linked.shareLink).toBeUndefined();
    const repos = createRepositories(new ProfileDb(profile.id), account.masterKey);
    const share = await enableShare({
      profile,
      masterKey: account.masterKey,
      repos,
      api: shareApi,
    });
    expect(share.shareId).toBeTruthy();
  });

  it('asks for the password on a device with no session', async () => {
    const account = await createAccount('dono@example.pt', PASSWORD, ITERATIONS);
    const repos = createRepositories(new ProfileDb(account.profile.id), account.masterKey);
    await expect(
      enableShare({ profile: account.profile, masterKey: account.masterKey, repos, api: shareApi }),
    ).rejects.toEqual(new ShareError('needs_link'));
  });
});

describe('sending to the share', () => {
  it('sends the chosen data once, sealed; never settings, alerts or corrections', async () => {
    const ctx = await owner();
    const member = await approvedMember(ctx);
    await ctx.repos.contracts.put(contract('c1'));
    await ctx.repos.incomes.put({
      id: 'in1',
      label: 'Salário',
      amountCents: 150000,
      date: '2026-12-01',
    } as never);
    await ctx.repos.alerts.put({ id: 'a1', kind: 'price_increase' } as never);
    await ctx.repos.fieldCorrections.put({ id: 'f1', invoiceId: 'x' } as never);

    expect(await pushShare(ctx)).toEqual({ sent: 2, removedTables: 0 });
    expect(await pushShare(ctx)).toEqual({ sent: 0, removedTables: 0 });
    const read = await member.read();
    expect([...read.keys()].sort()).toEqual(['contracts:c1', 'incomes:in1']);
    expect(read.get('contracts:c1')).toMatchObject({ label: 'Luz da casa' });

    const stored = JSON.stringify(serverDb.prepare('SELECT * FROM share_records').all());
    expect(stored).not.toContain('Luz da casa');
    expect(stored).not.toContain('150000');
    expect(stored).not.toContain('Salário');
  });

  it('sends edits and deletions', async () => {
    const ctx = await owner();
    const member = await approvedMember(ctx);
    await ctx.repos.contracts.put(contract('c1'));
    await ctx.repos.contracts.put(contract('c2'));
    await pushShare(ctx);
    await ctx.repos.contracts.put({ ...contract('c1'), label: 'Luz nova' });
    await ctx.repos.contracts.remove('c2');
    // A record deleted before it was ever shared is not sent.
    await ctx.repos.contracts.put(contract('c3'));
    await ctx.repos.contracts.remove('c3');
    expect((await pushShare(ctx)).sent).toBe(2);
    const read = await member.read();
    expect(read.get('contracts:c1')).toMatchObject({ label: 'Luz nova' });
    expect(read.get('contracts:c2')).toBeNull();
    expect(read.has('contracts:c3')).toBe(false);
  });

  it('sends a record that came from another device with an older date', async () => {
    const ctx = await owner();
    const member = await approvedMember(ctx);
    await ctx.repos.contracts.put(contract('c1'));
    await pushShare(ctx);
    // As sync applies it: the other device's (older) updatedAt, kept as is.
    await ctx.repos.contracts.restore({
      ...contract('c0'),
      updatedAt: '2020-01-01T00:00:00.000Z',
    } as never);
    expect((await pushShare(ctx)).sent).toBe(1);
    expect((await member.read()).has('contracts:c0')).toBe(true);
  });

  it('a kind of data left out leaves the share, and comes back when chosen again', async () => {
    const ctx = await owner();
    const member = await approvedMember(ctx);
    await ctx.repos.contracts.put(contract('c1'));
    await ctx.repos.incomes.put({ id: 'in1', label: 'Salário' } as never);
    await pushShare(ctx);

    await setShareGroups(ctx.repos, { incomes: false });
    expect(await pushShare(ctx)).toEqual({ sent: 0, removedTables: 1 });
    let read = await member.read();
    expect(read.get('incomes:in1')).toBeNull();
    expect(read.get('contracts:c1')).not.toBeNull();

    await setShareGroups(ctx.repos, { incomes: true });
    expect((await pushShare(ctx)).sent).toBe(1);
    read = await member.read();
    expect(read.get('incomes:in1')).toMatchObject({ label: 'Salário' });
  });

  it('does nothing when the account has no share', async () => {
    const account = await createAccount('dono@example.pt', PASSWORD, ITERATIONS);
    const repos = createRepositories(new ProfileDb(account.profile.id), account.masterKey);
    await repos.contracts.put(contract('c1'));
    expect(
      await pushShare({ profile: account.profile, masterKey: account.masterKey, repos }),
    ).toEqual({ sent: 0, removedTables: 0 });
  });
});

describe('members', () => {
  it('lists requests with their code, then members; revoking takes them out', async () => {
    const ctx = await owner();
    const member = await approvedMember(ctx);
    let listed = await listMembers(ctx);
    expect(listed.members).toEqual([
      expect.objectContaining({
        id: member.memberId,
        status: 'active',
        label: 'Rita',
        hasKey: true,
      }),
    ]);
    await createInvite({ ...ctx, name: 'Avó', origin: 'https://app.test' });
    listed = await listMembers(ctx);
    expect(listed.invites).toEqual([expect.objectContaining({ label: 'Avó' })]);
    // The name is kept for the owner only.
    expect(JSON.stringify(serverDb.prepare('SELECT * FROM share_invites').all())).not.toContain(
      'Avó',
    );

    await revokeMember({ ...ctx, memberId: member.memberId });
    expect((await listMembers(ctx)).members).toEqual([]);
    await expect(shareApi.pull(member.readToken, 0)).rejects.toMatchObject({ status: 403 });
  });

  it('the invite link carries only the code, after #', async () => {
    const ctx = await owner();
    const { link } = await createInvite({ ...ctx, name: '', origin: 'https://app.test' });
    expect(link).toMatch(
      /^https:\/\/app\.test\/app\/partilha#c=[\w-]+&s=https%3A%2F%2Fsync\.test$/,
    );
  });
});

describe('stopping', () => {
  it('deletes the share on the server and here', async () => {
    const ctx = await owner();
    const member = await approvedMember(ctx);
    await ctx.repos.contracts.put(contract('c1'));
    await pushShare(ctx);
    const profile = await stopSharing(ctx);
    expect(profile.shareLink).toBeUndefined();
    expect((await getSettings(ctx.repos)).familyShare).toBeUndefined();
    expect(await ctx.repos.shareSent.tables()).toEqual(new Set());
    expect(serverDb.prepare('SELECT COUNT(*) AS n FROM share_records').get()).toEqual({ n: 0 });
    await expect(shareApi.pull(member.readToken, 0)).rejects.toMatchObject({ status: 401 });
  });
});
