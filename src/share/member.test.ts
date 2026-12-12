import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../server/src/app';
import { memorySql } from '../../server/test/sqlite';
import { profilesDb } from '../db/profiles';
import { createRepositories } from '../db/repositories';
import { ReadOnlyError } from '../db/read-only';
import { ProfileDb } from '../db/schema';
import { createAccount, unlockAccount } from '../features/auth/accounts';
import { getSettings, updateSettings } from '../features/settings/settings';
import { SyncApi } from '../sync/api';
import { ShareApi } from './api';
import { exportShareKey, generateShareKey, importShareKey, sealRecord } from './crypto';
import {
  joinShare,
  JoinError,
  memberCode,
  parseInvite,
  openSharedFile,
  purgeEndedSharedProfiles,
  receiveShare,
  REVOKED_PROFILE_DAYS,
  sharedProfileEnd,
} from './member';
import {
  approveMember,
  createInvite,
  enableShare,
  linkShareAccount,
  listMembers,
  pushShare,
  revokeMember,
  setShareGroups,
  settleShareKey,
  ShareError,
  shareSession,
  stopSharing,
} from './owner';

const ITERATIONS = 1_000;
const SERVER = 'https://sync.test';

let syncApi: SyncApi;
let shareApi: ShareApi;
let serverDb: ReturnType<typeof memorySql>['db'];
let fileDb: ReturnType<typeof memorySql>['db'];

beforeEach(async () => {
  await profilesDb.profiles.clear();
  const records = memorySql();
  const files = memorySql('migrations-files');
  serverDb = records.db;
  fileDb = files.db;
  const handle = createApp({
    sql: records.sql,
    files: files.sql,
    preloginSecret: 'secret',
    allowedOrigins: [],
    minIterations: ITERATIONS,
  });
  const fetchImpl: typeof fetch = (input, init) => handle(new Request(input, init));
  syncApi = new SyncApi(SERVER, fetchImpl);
  shareApi = new ShareApi(SERVER, fetchImpl);
});

async function owner() {
  const account = await createAccount('dono@example.pt', 'palavra-passe-longa', ITERATIONS);
  const repos = createRepositories(new ProfileDb(account.profile.id), account.masterKey);
  const profile = await linkShareAccount({
    profile: account.profile,
    masterKey: account.masterKey,
    password: 'palavra-passe-longa',
    serverUrl: SERVER,
    api: syncApi,
    iterations: ITERATIONS,
  });
  const ctx = { profile, masterKey: account.masterKey, repos, api: shareApi };
  await enableShare(ctx);
  return ctx;
}

/** The member's device: joins with the owner's link into a profile of its own. */
async function member(link: string, name = 'Casa da família') {
  const invite = parseInvite(link.slice(link.indexOf('#')))!;
  const joined = await joinShare({
    code: invite.code,
    serverUrl: SERVER,
    name,
    password: 'outra-palavra-passe',
    api: shareApi,
    iterations: ITERATIONS,
  });
  // As the app opens it: read only.
  const repos = createRepositories(new ProfileDb(joined.profile.id), joined.masterKey, {
    readOnly: true,
  });
  const state = { ...joined, repos };
  return {
    ...state,
    async receive() {
      const result = await receiveShare({ ...state, api: shareApi });
      state.profile = result.profile;
      return result;
    },
    get profile() {
      return state.profile;
    },
  };
}

function contract(id: string, label = 'Luz da casa') {
  return {
    id,
    providerId: 'p1',
    sector: 'electricity' as const,
    label,
    active: true,
    createdAt: '2026-12-01T10:00:00.000Z',
  };
}

async function approveAll(ctx: Awaited<ReturnType<typeof owner>>) {
  for (const request of (await listMembers(ctx)).members) {
    if (request.status === 'pending') await approveMember({ ...ctx, member: request });
  }
}

describe('joining', () => {
  it('makes a read-only profile of its own, waiting with the code the owner sees', async () => {
    const ctx = await owner();
    const { link } = await createInvite({ ...ctx, name: 'Rita', origin: 'https://app.test' });
    const m = await member(link);
    expect(m.profile.email).toBe('casa da família');
    expect(m.profile.shared).toMatchObject({ status: 'pending', lastPulledSeq: 0 });
    expect(m.profile.sync).toBeUndefined();
    // Its own password opens it, like any profile of this device.
    expect((await unlockAccount('Casa da família', 'outra-palavra-passe')).profile.id).toBe(
      m.profile.id,
    );
    // The member's screen and the owner's show the same code.
    const [request] = (await listMembers(ctx)).members;
    expect(await memberCode(m.profile.shared!)).toBe(request!.code);

    await m.receive();
    expect(m.profile.shared?.status).toBe('pending');
  });

  it('refuses a used invite, a taken name and a name that looks like an email', async () => {
    const ctx = await owner();
    const { link } = await createInvite({ ...ctx, name: '', origin: 'https://app.test' });
    await member(link, 'Casa');
    const code = parseInvite(link.slice(link.indexOf('#')))!.code;
    const join = (name: string) =>
      joinShare({
        code,
        serverUrl: SERVER,
        name,
        password: 'x'.repeat(12),
        api: shareApi,
        iterations: ITERATIONS,
      });
    await expect(join('Outra casa')).rejects.toEqual(new JoinError('invalid_invite'));
    await expect(join('casa')).rejects.toEqual(new JoinError('name_taken'));
    await expect(join('alguem@example.pt')).rejects.toEqual(new JoinError('invalid_name'));
    expect(parseInvite('#c=curto')).toBeNull();
    expect(parseInvite(`#c=${'a'.repeat(43)}&s=https%3A%2F%2Fx.test`)).toEqual({
      code: 'a'.repeat(43),
      serverUrl: 'https://x.test',
    });
  });
});

describe('receiving', () => {
  it('once approved, receives what the owner shares, edits and deletions', async () => {
    const ctx = await owner();
    const { link } = await createInvite({ ...ctx, name: 'Rita', origin: 'https://app.test' });
    const m = await member(link);
    await ctx.repos.contracts.put(contract('c1'));
    await ctx.repos.contracts.put(contract('c2'));
    await pushShare(ctx);
    await approveAll(ctx);

    expect((await m.receive()).received).toBe(2);
    expect(m.profile.shared?.status).toBe('active');
    expect(await m.repos.contracts.get('c1')).toMatchObject({ label: 'Luz da casa' });
    expect((await m.receive()).received).toBe(0);

    await ctx.repos.contracts.put(contract('c1', 'Luz nova'));
    await ctx.repos.contracts.remove('c2');
    await pushShare(ctx);
    expect((await m.receive()).received).toBe(2);
    expect(await m.repos.contracts.get('c1')).toMatchObject({ label: 'Luz nova' });
    expect(await m.repos.contracts.get('c2')).toBeUndefined();
    // Nothing can be changed here: only receiving writes.
    await expect(m.repos.contracts.put(contract('c1', 'Mudado aqui'))).rejects.toBeInstanceOf(
      ReadOnlyError,
    );
    await expect(m.repos.contracts.remove('c1')).rejects.toBeInstanceOf(ReadOnlyError);
    await expect(
      m.repos.documents.put({ fileHash: 'h', mime: 'application/pdf', bytes: new Uint8Array([1]) }),
    ).rejects.toBeInstanceOf(ReadOnlyError);
    await expect(m.repos.settings.put({ id: 'settings' } as never)).rejects.toBeInstanceOf(
      ReadOnlyError,
    );
    // Alerts are worked out on this device.
    await m.repos.alerts.put({ id: 'a1', kind: 'price_increase' } as never);
    // Kept encrypted with the member's own key, like any profile.
    const stored = JSON.stringify(await new ProfileDb(m.profile.id).contracts.toArray());
    expect(stored).not.toContain('Luz nova');
  });

  it('a kind of data the owner stops sharing leaves, and comes back', async () => {
    const ctx = await owner();
    const { link } = await createInvite({ ...ctx, name: '', origin: 'https://app.test' });
    const m = await member(link);
    await approveAll(ctx);
    await ctx.repos.incomes.put({ id: 'in1', label: 'Salário' } as never);
    await pushShare(ctx);
    await m.receive();
    expect(await m.repos.incomes.get('in1')).toBeDefined();

    await setShareGroups(ctx.repos, { incomes: false });
    await pushShare(ctx);
    await m.receive();
    expect(await m.repos.incomes.get('in1')).toBeUndefined();

    await setShareGroups(ctx.repos, { incomes: true });
    await pushShare(ctx);
    await m.receive();
    expect(await m.repos.incomes.get('in1')).toMatchObject({ label: 'Salário' });
  });

  it('never writes a table a share does not carry, even if the server sends one', async () => {
    const ctx = await owner();
    const { link } = await createInvite({ ...ctx, name: '', origin: 'https://app.test' });
    const m = await member(link);
    await approveAll(ctx);
    const share = (await getSettings(ctx.repos)).familyShare!;
    const key = await importShareKey(share.key);
    const session = (await shareSession(ctx.profile, ctx.masterKey))!;
    const sneaky = { id: 'settings', aiApiKey: 'sk-roubada', aiAutoSend: true };
    await shareApi.push(session.token, [
      {
        id: 'settings',
        table: 'settings',
        updatedAt: '2026-12-12T10:00:00.000Z',
        keyVersion: 1,
        enc: await sealRecord(key, { table: 'settings', id: 'settings', keyVersion: 1 }, sneaky),
      },
    ]);
    expect((await m.receive()).received).toBe(1);
    expect(await m.repos.settings.get('settings')).toBeUndefined();
  });
});

describe('photos and originals', () => {
  const photo = new Uint8Array([0xff, 0xd8, 1, 2, 3, 4, 0xff, 0xd9]);
  const pdf = new TextEncoder().encode('%PDF-1.4 Luz da casa');

  async function withFiles(ctx: Awaited<ReturnType<typeof owner>>) {
    await ctx.repos.documents.put({ fileHash: 'hash-pdf', mime: 'application/pdf', bytes: pdf });
    await ctx.repos.documents.put({ fileHash: 'hash-photo', mime: 'image/jpeg', bytes: photo });
    await ctx.repos.invoices.put({
      id: 'i1',
      contractId: 'c1',
      providerId: 'p1',
      fileHash: 'hash-pdf',
    } as never);
    await ctx.repos.warranties.put({
      id: 'w1',
      product: 'Frigorífico',
      photos: [{ fileHash: 'hash-photo', kind: 'item' }],
    } as never);
  }

  const chunkIds = () =>
    (
      fileDb.prepare('SELECT DISTINCT file_id AS id FROM chunks ORDER BY file_id').all() as {
        id: string;
      }[]
    ).map((row) => row.id);

  it('the member fetches them when opened, sealed on the way; they go when unused', async () => {
    const ctx = await owner();
    const { link } = await createInvite({ ...ctx, name: '', origin: 'https://app.test' });
    const m = await member(link);
    await approveAll(ctx);
    await withFiles(ctx);
    await pushShare(ctx);
    // Named by the document's random id, never by the file's hash.
    expect(chunkIds()).toHaveLength(2);
    expect(chunkIds().every((id) => /^s-v1-[0-9a-f-]{36}$/.test(id))).toBe(true);
    const stored = JSON.stringify(fileDb.prepare('SELECT data FROM chunks').all());
    expect(stored).not.toContain(btoa('%PDF'));

    await m.receive();
    expect(await m.repos.documents.stateOf('hash-photo')).toBe('remote');
    const open = (fileHash: string) =>
      openSharedFile({ ...m, profile: m.profile, fileHash, api: shareApi });
    expect(await open('hash-photo')).toBe(true);
    expect((await m.repos.documents.getByFileHash('hash-photo'))?.bytes).toEqual(photo);
    expect(await open('hash-pdf')).toBe(true);
    expect(await m.repos.documents.getByFileHash('hash-pdf')).toMatchObject({
      mime: 'application/pdf',
      bytes: pdf,
    });
    expect(await open('hash-unknown')).toBe(false);

    // Nothing to send again; a photo taken out of the item leaves the share.
    expect((await pushShare(ctx)).sent).toBe(0);
    await ctx.repos.warranties.put({ id: 'w1', product: 'Frigorífico', photos: [] } as never);
    await pushShare(ctx);
    expect(chunkIds()).toHaveLength(1);
    await m.receive();
    expect(await m.repos.documents.getByFileHash('hash-photo')).toBeUndefined();
    expect(await m.repos.documents.getByFileHash('hash-pdf')).toBeDefined();

    // Invoices no longer shared: their originals go too.
    await setShareGroups(ctx.repos, { bills: false });
    await pushShare(ctx);
    expect(chunkIds()).toEqual([]);
  });

  it('after a key change the files are sent again; who joins later opens them', async () => {
    const ctx = await owner();
    const first = await createInvite({ ...ctx, name: 'Rita', origin: 'https://app.test' });
    const leaving = await member(first.link, 'Rita');
    await approveAll(ctx);
    await withFiles(ctx);
    await pushShare(ctx);
    await revokeMember({ ...ctx, memberId: leaving.profile.shared!.memberId });
    expect(chunkIds()).toHaveLength(2);
    expect(chunkIds().every((id) => id.startsWith('s-v2-'))).toBe(true);

    const second = await createInvite({ ...ctx, name: 'Ana', origin: 'https://app.test' });
    const late = await member(second.link, 'Ana');
    await approveAll(ctx);
    await late.receive();
    expect(
      await openSharedFile({
        ...late,
        profile: late.profile,
        fileHash: 'hash-photo',
        api: shareApi,
      }),
    ).toBe(true);
    expect((await late.repos.documents.getByFileHash('hash-photo'))?.bytes).toEqual(photo);
  });
});

describe('access taken away', () => {
  it('a revoked member stops receiving and the profile says so', async () => {
    const ctx = await owner();
    const { link } = await createInvite({ ...ctx, name: 'Rita', origin: 'https://app.test' });
    const m = await member(link);
    await approveAll(ctx);
    await ctx.repos.contracts.put(contract('c1'));
    await pushShare(ctx);
    await m.receive();

    await revokeMember({ ...ctx, memberId: m.profile.shared!.memberId });
    await ctx.repos.contracts.put(contract('c9'));
    await pushShare(ctx);
    await m.receive();
    expect(m.profile.shared?.status).toBe('revoked');
    expect(m.profile.shared?.revokedAt).toBeDefined();
    expect(await m.repos.contracts.get('c9')).toBeUndefined();
    // What it had stays on the device.
    expect(await m.repos.contracts.get('c1')).toBeDefined();
  });

  it('changes the key: who stays reads on, a new member too, who left cannot', async () => {
    const ctx = await owner();
    const first = await createInvite({ ...ctx, name: 'Rita', origin: 'https://app.test' });
    const leaving = await member(first.link, 'Rita');
    const second = await createInvite({ ...ctx, name: 'Rui', origin: 'https://app.test' });
    const staying = await member(second.link, 'Rui');
    await approveAll(ctx);
    await ctx.repos.contracts.put(contract('c1'));
    await ctx.repos.contracts.put(contract('c2'));
    await pushShare(ctx);
    await ctx.repos.contracts.remove('c2');
    await pushShare(ctx);
    await leaving.receive();
    await staying.receive();
    const oldKey = leaving.profile.shared!.keys!['1']!;

    await revokeMember({ ...ctx, memberId: leaving.profile.shared!.memberId });
    expect((await getSettings(ctx.repos)).familyShare?.keyVersion).toBe(2);
    // Everything on the server is under the new key, deletions included.
    expect(serverDb.prepare('SELECT DISTINCT key_version AS v FROM share_records').all()).toEqual([
      { v: 2 },
    ]);

    await ctx.repos.contracts.put(contract('c1', 'Luz depois'));
    await pushShare(ctx);
    await staying.receive();
    expect(await staying.repos.contracts.get('c1')).toMatchObject({ label: 'Luz depois' });
    expect(staying.profile.shared?.keys?.['2']).toBeDefined();

    // Someone invited after the change reads it all, with the new key only.
    const third = await createInvite({ ...ctx, name: 'Ana', origin: 'https://app.test' });
    const late = await member(third.link, 'Ana');
    await approveAll(ctx);
    await late.receive();
    expect(Object.keys(late.profile.shared?.keys ?? {})).toEqual(['2']);
    expect(await late.repos.contracts.get('c1')).toMatchObject({ label: 'Luz depois' });
    expect(await late.repos.contracts.get('c2')).toBeUndefined();

    await leaving.receive();
    expect(leaving.profile.shared?.status).toBe('revoked');
    expect(leaving.profile.shared?.keys?.['2']).toBeUndefined();
    expect(leaving.profile.shared?.keys?.['1']).toEqual(oldKey);
  });

  it('a key change cut short is finished before the next send', async () => {
    const ctx = await owner();
    const { link } = await createInvite({ ...ctx, name: 'Rui', origin: 'https://app.test' });
    const m = await member(link);
    await approveAll(ctx);
    await ctx.repos.contracts.put(contract('c1'));
    await pushShare(ctx);
    await m.receive();
    // Only the first step happened: the new key kept here, the server not told.
    const share = (await getSettings(ctx.repos)).familyShare!;
    await updateSettings(ctx.repos, {
      familyShare: {
        ...share,
        keyVersion: 2,
        key: await exportShareKey(await generateShareKey()),
      },
    });
    await expect(pushShare(ctx)).rejects.toEqual(new ShareError('key_changed'));

    await settleShareKey(ctx);
    await settleShareKey(ctx);
    await ctx.repos.contracts.put(contract('c1', 'Luz depois'));
    await pushShare(ctx);
    await m.receive();
    expect(await m.repos.contracts.get('c1')).toMatchObject({ label: 'Luz depois' });
  });

  it('the profile goes by itself 30 days after the access ended', async () => {
    const ctx = await owner();
    const { link } = await createInvite({ ...ctx, name: '', origin: 'https://app.test' });
    const m = await member(link);
    await approveAll(ctx);
    await ctx.repos.contracts.put(contract('c1'));
    await pushShare(ctx);
    await m.receive();
    await stopSharing(ctx);
    await m.receive();
    const end = sharedProfileEnd(m.profile.shared!)!;
    const day = 86_400_000;
    expect(Date.parse(end) - Date.parse(m.profile.shared!.revokedAt!.slice(0, 10))).toBe(
      REVOKED_PROFILE_DAYS * day,
    );
    // The owner's own profile is never touched.
    expect(await purgeEndedSharedProfiles(new Date(Date.parse(end) - day))).toBe(0);
    expect(await profilesDb.profiles.get(m.profile.id)).toBeDefined();
    expect(await purgeEndedSharedProfiles(new Date(Date.parse(end)))).toBe(1);
    expect(await profilesDb.profiles.get(m.profile.id)).toBeUndefined();
    expect(await profilesDb.profiles.get(ctx.profile.id)).toBeDefined();
    expect(await new ProfileDb(m.profile.id).contracts.count()).toBe(0);
  });

  it('a share the owner stopped counts as revoked', async () => {
    const ctx = await owner();
    const { link } = await createInvite({ ...ctx, name: '', origin: 'https://app.test' });
    const m = await member(link);
    await approveAll(ctx);
    await stopSharing(ctx);
    await m.receive();
    expect(m.profile.shared?.status).toBe('revoked');
    expect(serverDb.prepare('SELECT COUNT(*) AS n FROM share_members').get()).toEqual({ n: 0 });
  });
});
