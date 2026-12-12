/**
 * The owner's side of the read-only family share (design: docs/superpowers/specs/
 * 2026-12-12-household-items-and-family-sharing-design.md, part B): turning it on,
 * sending the chosen data sealed with the share key, invites, approvals and members.
 *
 * Works whatever the owner syncs with: the share is a channel of its own on the sync
 * server. A device that syncs with the server uses that session; any other one signs in
 * there once with the account's password (the server account is made if there is none,
 * without turning sync on).
 */
import { profilesDb, wrappedKeyOf, type Profile } from '../db/profiles';
import type { Repositories } from '../db/repositories';
import type { ShareSent } from '../db/share-sent';
import type { FamilyShareSettings, ShareGroup } from '../domain/types';
import { getSettings, updateSettings } from '../features/settings/settings';
import {
  decryptJson,
  deriveOwnerProof,
  deriveSyncKeys,
  encryptJson,
  newSyncSalt,
  PBKDF2_ITERATIONS,
  unlockWithPassword,
  WrongSecretError,
  wrapForSync,
} from '../lib/crypto';
import { SyncApi, SyncHttpError } from '../sync/api';
import { fromHttp, SyncError } from '../sync/account';
import { DEFAULT_SYNC_URL } from '../sync/config';
import type { SyncedTable } from '../sync/engine';
import { ShareApi, type OutgoingShareRecord, type ShareMember } from './api';
import { pushSharedFiles, SHARED_FILES } from './files';
import {
  exportShareKey,
  generateShareKey,
  importShareKey,
  sealRecord,
  verificationCode,
  wrapShareKey,
} from './crypto';

/** The tables of each kind of data. Settings, corrections, alerts and files are never shared. */
export const SHARE_GROUPS: Record<ShareGroup, readonly SyncedTable[]> = {
  bills: ['providers', 'contracts', 'invoices', 'invoiceLines', 'readings', 'consumptionProfiles'],
  spending: ['expenses', 'payments', 'transactions', 'categories'],
  incomes: ['incomes'],
  items: ['warranties'],
};
export const SHARE_GROUP_ORDER: readonly ShareGroup[] = ['bills', 'spending', 'incomes', 'items'];

export function isShared(share: Pick<FamilyShareSettings, 'groups'>, group: ShareGroup): boolean {
  return share.groups[group] !== false;
}

export function sharedTables(share: Pick<FamilyShareSettings, 'groups'>): SyncedTable[] {
  return SHARE_GROUP_ORDER.filter((group) => isShared(share, group)).flatMap(
    (group) => SHARE_GROUPS[group],
  );
}

const BATCH = 500;
const BATCH_BYTES = 1_500_000;

export type ShareErrorCode =
  /** This device has no session on the server: the password is needed once. */
  | 'needs_link'
  /** Another device of the owner changed the share key: wait for the settings to sync. */
  | 'key_changed'
  /** The share is no longer on the server (stopped on another device). */
  | 'gone'
  | 'full';

export class ShareError extends Error {
  readonly code: ShareErrorCode;
  constructor(code: ShareErrorCode) {
    super(code);
    this.name = 'ShareError';
    this.code = code;
  }
}

async function saveLink(profile: Profile, link: Profile['shareLink']): Promise<Profile> {
  const stored = (await profilesDb.profiles.get(profile.id)) ?? profile;
  const updated: Profile = { ...stored };
  if (link) updated.shareLink = link;
  else delete updated.shareLink;
  await profilesDb.profiles.put(updated);
  return updated;
}

/** This device's session on the server: the sync's, or the share's own link. */
export async function shareSession(
  profile: Profile,
  masterKey: CryptoKey,
): Promise<{ serverUrl: string; token: string } | null> {
  const source = profile.sync ?? profile.shareLink;
  if (!source) return null;
  return {
    serverUrl: source.serverUrl,
    token: (await decryptJson(masterKey, source.token)) as string,
  };
}

/**
 * Signs this device in to the server for the share (devices that do not sync with it):
 * makes the server account with the account's password, or signs in to the one there is.
 */
export async function linkShareAccount(input: {
  profile: Profile;
  masterKey: CryptoKey;
  password: string;
  serverUrl?: string;
  api?: SyncApi;
  iterations?: number;
}): Promise<Profile> {
  if (input.profile.sync) return input.profile;
  const serverUrl = input.serverUrl ?? DEFAULT_SYNC_URL;
  const api = input.api ?? new SyncApi(serverUrl);
  try {
    await unlockWithPassword(wrappedKeyOf(input.profile), input.password);
  } catch (error) {
    if (error instanceof WrongSecretError) throw new SyncError('wrong_password');
    throw error;
  }
  const email = input.profile.email;
  let token: string;
  try {
    const salt = newSyncSalt();
    const iterations = input.iterations ?? PBKDF2_ITERATIONS;
    const keys = await deriveSyncKeys(input.password, salt, iterations);
    ({ token } = await api.register({
      email,
      salt,
      iterations,
      authKey: keys.authKeyHex,
      wrappedKey: await wrapForSync(wrappedKeyOf(input.profile), input.masterKey, keys),
      ownerProof: await deriveOwnerProof(input.masterKey),
    }));
  } catch (error) {
    if (!(error instanceof SyncHttpError && error.status === 409)) {
      fromHttp(error, { 429: 'too_many', 503: 'capacity' });
    }
    // The account is there (it synced here before, or moved to a cloud): sign in.
    try {
      const { salt, iterations } = await api.prelogin(email);
      const keys = await deriveSyncKeys(input.password, salt, iterations);
      ({ token } = await api.login(email, keys.authKeyHex));
    } catch (loginError) {
      fromHttp(loginError, { 401: 'wrong_credentials', 429: 'locked' });
    }
  }
  return saveLink(input.profile, { serverUrl, token: await encryptJson(input.masterKey, token) });
}

/** Turns the share on: the server keeps a place for it, the settings keep its key. */
export async function enableShare(input: {
  profile: Profile;
  masterKey: CryptoKey;
  repos: Repositories;
  api?: ShareApi;
}): Promise<FamilyShareSettings> {
  const existing = (await getSettings(input.repos)).familyShare;
  if (existing) return existing;
  const session = await shareSession(input.profile, input.masterKey);
  if (!session) throw new ShareError('needs_link');
  const api = input.api ?? new ShareApi(session.serverUrl);
  const created = await api.create(session.token);
  const share: FamilyShareSettings = {
    serverUrl: session.serverUrl,
    shareId: created.id,
    keyVersion: created.keyVersion,
    key: await exportShareKey(await generateShareKey()),
    groups: {},
  };
  await updateSettings(input.repos, { familyShare: share });
  return share;
}

export interface ShareContext {
  profile: Profile;
  masterKey: CryptoKey;
  repos: Repositories;
  api?: ShareApi;
}

async function context(input: ShareContext) {
  const share = (await getSettings(input.repos)).familyShare;
  if (!share) return null;
  const session = await shareSession(input.profile, input.masterKey);
  if (!session) throw new ShareError('needs_link');
  return {
    share,
    token: session.token,
    api: input.api ?? new ShareApi(share.serverUrl),
  };
}

function fromShareHttp(error: unknown): never {
  if (error instanceof SyncHttpError) {
    if (error.status === 409) throw new ShareError('key_changed');
    if (error.status === 404) throw new ShareError('gone');
    if (error.status === 507) throw new ShareError('full');
    if (error.status === 401) throw new SyncError('session_expired');
  }
  if (error instanceof TypeError) throw new SyncError('offline');
  throw error;
}

export interface SharePushResult {
  sent: number;
  /** Tables taken out of the share in this run. */
  removedTables: number;
}

/**
 * Sends to the share what changed since this device last sent it: the chosen tables,
 * sealed with the share key; deletions as deletions; tables no longer chosen leave it.
 * Does nothing when the account has no share.
 */
export async function pushShare(input: ShareContext): Promise<SharePushResult> {
  const ctx = await context(input);
  if (!ctx) return { sent: 0, removedTables: 0 };
  const { share, token, api } = ctx;
  const key = await importShareKey(share.key);
  const chosen = sharedTables(share);
  let removedTables = 0;
  try {
    for (const table of await input.repos.shareSent.tables()) {
      // The files follow their records (below), not a group of their own.
      if ((chosen as string[]).includes(table) || table === SHARED_FILES) continue;
      await api.removeTable(token, table);
      await input.repos.shareSent.forgetTable(table);
      removedTables++;
    }

    const outgoing: { record: OutgoingShareRecord; sent: ShareSent }[] = [];
    for (const table of chosen) {
      const repo = input.repos[table];
      const sent = await input.repos.shareSent.byId(table);
      for (const row of await repo.meta()) {
        const before = sent.get(row.id);
        const ref = { table, id: row.id, keyVersion: share.keyVersion };
        if (row.deletedAt) {
          // Never shared, or already sent as deleted with this key: nothing to tell.
          // After a new key, deletions go again: a record kept with an old key is unreadable.
          if (!before || (before.deleted && before.keyVersion === share.keyVersion)) continue;
          outgoing.push({
            record: {
              id: row.id,
              table,
              updatedAt: row.updatedAt,
              deletedAt: row.deletedAt,
              keyVersion: share.keyVersion,
              // The server keeps no contents for a deletion; it still wants the field.
              enc: await sealRecord(key, ref, null),
            },
            sent: { ...ref, updatedAt: row.updatedAt, deleted: true },
          });
          continue;
        }
        if (
          before &&
          !before.deleted &&
          before.updatedAt === row.updatedAt &&
          before.keyVersion === share.keyVersion
        ) {
          continue;
        }
        const value = await repo.get(row.id);
        if (!value) continue;
        outgoing.push({
          record: {
            id: row.id,
            table,
            updatedAt: row.updatedAt,
            keyVersion: share.keyVersion,
            enc: await sealRecord(key, ref, value),
          },
          sent: { ...ref, updatedAt: row.updatedAt },
        });
      }
    }

    let sent = 0;
    for (const batch of batchesOf(outgoing)) {
      await api.push(
        token,
        batch.map((item) => item.record),
      );
      // Only once the server has it: a failed send is sent again next time.
      await input.repos.shareSent.record(batch.map((item) => item.sent));
      sent += batch.length;
    }
    // The files after the records: a member may see a photo listed before it is there.
    sent += await pushSharedFiles({
      repos: input.repos,
      api,
      token,
      key,
      keyVersion: share.keyVersion,
      groups: new Set(SHARE_GROUP_ORDER.filter((group) => isShared(share, group))),
    });
    return { sent, removedTables };
  } catch (error) {
    fromShareHttp(error);
  }
}

function batchesOf<T extends { record: OutgoingShareRecord }>(items: T[]): T[][] {
  const result: T[][] = [];
  let current: T[] = [];
  let size = 0;
  for (const item of items) {
    const length = JSON.stringify(item.record).length;
    if (current.length > 0 && (current.length >= BATCH || size + length > BATCH_BYTES)) {
      result.push(current);
      current = [];
      size = 0;
    }
    current.push(item);
    size += length;
  }
  if (current.length > 0) result.push(current);
  return result;
}

/** Chooses what is shared; the next send takes out what is no longer chosen. */
export async function setShareGroups(
  repos: Repositories,
  groups: Partial<Record<ShareGroup, boolean>>,
): Promise<FamilyShareSettings | undefined> {
  const share = (await getSettings(repos)).familyShare;
  if (!share) return undefined;
  const updated = { ...share, groups: { ...share.groups, ...groups } };
  await updateSettings(repos, { familyShare: updated });
  return updated;
}

// ---------------------------------------------------------------- invites and members

/** The link a family member opens: the code only, after `#` (never sent to the app's host). */
export function inviteLink(origin: string, code: string, serverUrl: string): string {
  const params = new URLSearchParams({ c: code });
  if (serverUrl !== DEFAULT_SYNC_URL) params.set('s', serverUrl);
  return `${origin}/app/partilha#${params.toString()}`;
}

export interface ShareInvite {
  id: string;
  label?: string;
  expiresAt: string;
}

export interface FamilyMember {
  id: string;
  status: 'pending' | 'active';
  label?: string;
  /** To compare with the one on the member's screen before approving. */
  code: string;
  publicKey: ShareMember['publicKey'];
  /** Has the current share key (false after a rotation, until it is wrapped again). */
  hasKey: boolean;
  createdAt: string;
  lastSeenAt?: string;
}

async function label(
  masterKey: CryptoKey,
  blob: ShareMember['label'],
): Promise<string | undefined> {
  if (!blob) return undefined;
  try {
    const value = await decryptJson(masterKey, blob);
    return typeof value === 'string' ? value : undefined;
  } catch {
    return undefined;
  }
}

export async function listMembers(
  input: ShareContext,
): Promise<{ members: FamilyMember[]; invites: ShareInvite[] }> {
  const ctx = await context(input);
  if (!ctx) return { members: [], invites: [] };
  try {
    const listed = await ctx.api.members(ctx.token);
    const members: FamilyMember[] = [];
    for (const member of listed.members) {
      if (member.status === 'revoked') continue;
      const name = await label(input.masterKey, member.label);
      members.push({
        id: member.id,
        status: member.status,
        ...(name ? { label: name } : {}),
        code: await verificationCode(member.publicKey),
        publicKey: member.publicKey,
        hasKey: member.wrappedVersion === listed.keyVersion,
        createdAt: member.createdAt,
        ...(member.lastSeenAt ? { lastSeenAt: member.lastSeenAt } : {}),
      });
    }
    const invites: ShareInvite[] = [];
    for (const invite of listed.invites) {
      const name = await label(input.masterKey, invite.label);
      invites.push({
        id: invite.id,
        ...(name ? { label: name } : {}),
        expiresAt: invite.expiresAt,
      });
    }
    return { members, invites };
  } catch (error) {
    fromShareHttp(error);
  }
}

/** A new invite for someone named `name` (kept encrypted for the owner only). */
export async function createInvite(
  input: ShareContext & { name: string; origin: string },
): Promise<{ link: string; expiresAt: string }> {
  const ctx = await context(input);
  if (!ctx) throw new ShareError('gone');
  try {
    const name = input.name.trim();
    const invite = await ctx.api.invite(
      ctx.token,
      name ? await encryptJson(input.masterKey, name) : undefined,
    );
    return {
      link: inviteLink(input.origin, invite.code, ctx.share.serverUrl),
      expiresAt: invite.expiresAt,
    };
  } catch (error) {
    if (error instanceof SyncHttpError && error.status === 409) {
      throw new ShareError('full');
    }
    fromShareHttp(error);
  }
}

export async function cancelInvite(input: ShareContext & { inviteId: string }): Promise<void> {
  const ctx = await context(input);
  if (!ctx) return;
  try {
    await ctx.api.cancelInvite(ctx.token, input.inviteId);
  } catch (error) {
    fromShareHttp(error);
  }
}

/**
 * Approves a request (after the owner compared the codes), or gives a member the current
 * key: the share key wrapped for that member's public key, on this device.
 */
export async function approveMember(
  input: ShareContext & { member: Pick<FamilyMember, 'id' | 'publicKey'> },
): Promise<void> {
  const ctx = await context(input);
  if (!ctx) throw new ShareError('gone');
  const { share } = ctx;
  try {
    const wrapped = await wrapShareKey(await importShareKey(share.key), input.member.publicKey, {
      shareId: share.shareId,
      keyVersion: share.keyVersion,
    });
    await ctx.api.approve(ctx.token, input.member.id, share.keyVersion, wrapped);
  } catch (error) {
    fromShareHttp(error);
  }
}

/**
 * Refuses a request, or takes the access away: the member's token stops working. A member
 * who had the key also makes the share change key, so what changes from now on is out of
 * their reach even with a copy of the old one.
 */
export async function revokeMember(input: ShareContext & { memberId: string }): Promise<void> {
  const ctx = await context(input);
  if (!ctx) return;
  try {
    const listed = await ctx.api.members(ctx.token);
    const target = listed.members.find((member) => member.id === input.memberId);
    await ctx.api.revoke(ctx.token, input.memberId);
    if (target?.wrappedVersion !== undefined) await rotateShareKey(input);
  } catch (error) {
    fromShareHttp(error);
  }
}

/**
 * A new share key (version + 1). Kept in the settings first, so a rotation cut short (no
 * connection, the app closed) is finished by `settleShareKey` on the next send; then the
 * server, the members who stay, and everything shared again with the new key.
 */
export async function rotateShareKey(input: ShareContext): Promise<void> {
  const share = (await getSettings(input.repos)).familyShare;
  if (!share) return;
  await updateSettings(input.repos, {
    familyShare: {
      ...share,
      keyVersion: share.keyVersion + 1,
      key: await exportShareKey(await generateShareKey()),
    },
  });
  await settleShareKey(input);
  await pushShare(input);
}

/**
 * Brings the server and the approved members up to this device's share key: the version
 * on the server, and the key wrapped for each member who does not have it yet. Nothing to
 * do most of the time; it finishes a rotation left halfway.
 */
export async function settleShareKey(input: ShareContext): Promise<void> {
  const ctx = await context(input);
  if (!ctx) return;
  const { share, token, api } = ctx;
  try {
    let listed = await api.members(token);
    // Another device of the owner rotated already: its settings are on the way here.
    if (listed.keyVersion > share.keyVersion) throw new ShareError('key_changed');
    if (listed.keyVersion < share.keyVersion) {
      await api.rotate(token, share.keyVersion);
      listed = await api.members(token);
    }
    const key = await importShareKey(share.key);
    for (const member of listed.members) {
      if (member.status !== 'active' || member.wrappedVersion === share.keyVersion) continue;
      const wrapped = await wrapShareKey(key, member.publicKey, {
        shareId: share.shareId,
        keyVersion: share.keyVersion,
      });
      await api.approve(token, member.id, share.keyVersion, wrapped);
    }
  } catch (error) {
    if (error instanceof ShareError) throw error;
    fromShareHttp(error);
  }
}

/** Stops sharing: everything goes from the server, and the share leaves the settings. */
export async function stopSharing(input: ShareContext): Promise<Profile> {
  const ctx = await context(input);
  if (ctx) {
    try {
      await ctx.api.remove(ctx.token);
    } catch (error) {
      // Already gone (another device of the owner stopped it): go on here.
      if (!(error instanceof SyncHttpError && error.status === 404)) fromShareHttp(error);
    }
  }
  const settings = await getSettings(input.repos);
  if (settings.familyShare) {
    const rest = { ...settings };
    delete rest.familyShare;
    await input.repos.settings.put({ ...rest, id: 'settings' });
  }
  await input.repos.shareSent.clear();
  return saveLink(input.profile, undefined);
}
