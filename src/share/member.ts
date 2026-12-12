/**
 * The family member's side of the read-only share (design: docs/superpowers/specs/
 * 2026-12-12-household-items-and-family-sharing-design.md, part B): joining with an
 * invite into a profile of its own, waiting for the owner's approval, and receiving.
 *
 * The profile is a local account like any other (its own password and master key; what
 * arrives is kept encrypted with that key), marked `shared`. Its `email` holds the name
 * given to it here. It never syncs, and only the shared tables are ever written by it.
 */
import Dexie from 'dexie';
import { normalizeEmail, profilesDb, type Profile, type ProfileShared } from '../db/profiles';
import type { SharedDocumentMeta } from '../db/documents';
import type { Repositories } from '../db/repositories';
import { profileDbName } from '../db/schema';
import type { SyncMeta } from '../domain/types';
import { createAccountKeys, decryptJson, encryptJson, PBKDF2_ITERATIONS } from '../lib/crypto';
import { SyncHttpError } from '../sync/api';
import type { SyncedTable } from '../sync/engine';
import { ShareApi, type PulledShareRecord } from './api';
import {
  exportPrivateKey,
  exportPublicKey,
  generateMemberKeys,
  importPrivateKey,
  openRecord,
  unwrapShareKey,
  verificationCode,
} from './crypto';
import { fetchSharedFile, SHARED_FILES, sharedFileId } from './files';
import { SHARE_GROUPS } from './owner';

/** Every table a share can carry: nothing else is ever written from it. */
export const SHAREABLE_TABLES: ReadonlySet<string> = new Set(Object.values(SHARE_GROUPS).flat());

export type JoinErrorCode = 'name_taken' | 'invalid_name' | 'invalid_invite' | 'full' | 'offline';

export class JoinError extends Error {
  readonly code: JoinErrorCode;
  constructor(code: JoinErrorCode) {
    super(code);
    this.name = 'JoinError';
    this.code = code;
  }
}

/** The invite in a link's `#`: the code, and the server when it is not the default one. */
export function parseInvite(hash: string): { code: string; serverUrl?: string } | null {
  const params = new URLSearchParams(hash.replace(/^#/, ''));
  const code = params.get('c');
  if (!code || !/^[A-Za-z0-9_-]{20,64}$/.test(code)) return null;
  const server = params.get('s');
  return server ? { code, serverUrl: server } : { code };
}

/** The name of a shared profile, as kept in `email` (and typed to sign in). */
export function sharedProfileKey(name: string): string {
  return normalizeEmail(name);
}

/**
 * Joins a share with an invite: makes the local profile (its own password), a key pair,
 * and asks the owner for access. Returns the new profile, unlocked.
 */
export async function joinShare(input: {
  code: string;
  serverUrl: string;
  name: string;
  password: string;
  api?: ShareApi;
  iterations?: number;
}): Promise<{ profile: Profile; masterKey: CryptoKey }> {
  const name = input.name.trim();
  // Not an email: no account can ever take it.
  if (!name || name.includes('@') || name.length > 60) throw new JoinError('invalid_name');
  const key = sharedProfileKey(name);
  if (await profilesDb.profiles.where('email').equals(key).count()) {
    throw new JoinError('name_taken');
  }
  const api = input.api ?? new ShareApi(input.serverUrl);
  const memberKeys = await generateMemberKeys();
  const publicKey = await exportPublicKey(memberKeys.publicKey);
  let joined: Awaited<ReturnType<ShareApi['join']>>;
  try {
    joined = await api.join(input.code, publicKey);
  } catch (error) {
    if (error instanceof SyncHttpError && error.status === 404) {
      throw new JoinError('invalid_invite');
    }
    if (error instanceof SyncHttpError && error.status === 409) throw new JoinError('full');
    if (error instanceof TypeError) throw new JoinError('offline');
    throw error;
  }
  const { masterKey, wrapped } = await createAccountKeys(
    input.password,
    input.iterations ?? PBKDF2_ITERATIONS,
  );
  const shared: ProfileShared = {
    serverUrl: input.serverUrl,
    memberId: joined.memberId,
    readToken: await encryptJson(masterKey, joined.readToken),
    privateKey: await encryptJson(masterKey, await exportPrivateKey(memberKeys.privateKey)),
    publicKey,
    status: 'pending',
    lastPulledSeq: 0,
  };
  const profile: Profile = {
    id: crypto.randomUUID(),
    email: key,
    createdAt: new Date().toISOString(),
    wrappedKey: wrapped,
    shared,
  };
  await profilesDb.profiles.add(profile);
  return { profile, masterKey };
}

/** The code to show the owner while waiting. */
export function memberCode(shared: Pick<ProfileShared, 'publicKey'>): Promise<string> {
  return verificationCode(shared.publicKey);
}

export function isShared(profile: Pick<Profile, 'shared'>): boolean {
  return profile.shared !== undefined;
}

async function saveShared(profile: Profile, patch: Partial<ProfileShared>): Promise<Profile> {
  const stored = (await profilesDb.profiles.get(profile.id)) ?? profile;
  if (!stored.shared) return stored;
  const updated: Profile = { ...stored, shared: { ...stored.shared, ...patch } };
  await profilesDb.profiles.put(updated);
  return updated;
}

export interface ReceiveResult {
  profile: Profile;
  received: number;
}

/**
 * Asks the server how things stand and receives what changed: pending (nothing yet),
 * active (records, opened with the share key), revoked (nothing more ever).
 */
export async function receiveShare(input: {
  profile: Profile;
  masterKey: CryptoKey;
  repos: Repositories;
  api?: ShareApi;
}): Promise<ReceiveResult> {
  let profile = input.profile;
  const shared = profile.shared;
  if (!shared) return { profile, received: 0 };
  const api = input.api ?? new ShareApi(shared.serverUrl);
  const token = (await decryptJson(input.masterKey, shared.readToken)) as string;

  let me: Awaited<ReturnType<ShareApi['me']>>;
  try {
    me = await api.me(token);
  } catch (error) {
    // The share was stopped (its members are gone with it): as revoked.
    if (error instanceof SyncHttpError && error.status === 401) {
      return { profile: await revoked(profile), received: 0 };
    }
    throw error;
  }
  if (me.status === 'revoked') return { profile: await revoked(profile), received: 0 };
  const keys = { ...shared.keys };
  if (me.wrappedKey && me.wrappedVersion !== undefined) {
    keys[String(me.wrappedVersion)] = me.wrappedKey;
  }
  profile = await saveShared(profile, { status: me.status, shareId: me.shareId, keys });
  if (me.status !== 'active') return { profile, received: 0 };

  const keyFor = await shareKeys(input.masterKey, { ...shared, keys }, me.shareId);

  let since = profile.shared?.lastPulledSeq ?? 0;
  let received = 0;
  for (;;) {
    let page: Awaited<ReturnType<ShareApi['pull']>>;
    try {
      page = await api.pull(token, since);
    } catch (error) {
      if (error instanceof SyncHttpError && error.status === 403) {
        return { profile: await revoked(profile), received };
      }
      throw error;
    }
    let last = since;
    for (const record of page.records) {
      // A record under a key not given yet (a rotation in progress): stop here, go on later.
      if (!(await applyShared(input.repos, record, keyFor))) break;
      last = record.seq;
      received++;
    }
    const stopped = last !== page.latest;
    since = last;
    profile = await saveShared(profile, {
      lastPulledSeq: since,
      lastPulledAt: new Date().toISOString(),
    });
    if (stopped || !page.more) break;
  }
  return { profile, received };
}

/** The share key of each version, unwrapped with this profile's private key when asked. */
async function shareKeys(
  masterKey: CryptoKey,
  shared: ProfileShared,
  shareId: string,
): Promise<(version: number) => Promise<CryptoKey | null>> {
  const privateKey = await importPrivateKey(
    (await decryptJson(masterKey, shared.privateKey)) as JsonWebKey,
  );
  const opened = new Map<number, CryptoKey>();
  return async (version) => {
    const cached = opened.get(version);
    if (cached) return cached;
    const wrapped = shared.keys?.[String(version)];
    if (!wrapped) return null;
    const key = await unwrapShareKey(wrapped, privateKey, { shareId, keyVersion: version });
    opened.set(version, key);
    return key;
  };
}

/** Fetches a shared photo or original when it is opened; false when it cannot be had. */
export async function openSharedFile(input: {
  profile: Profile;
  masterKey: CryptoKey;
  repos: Repositories;
  fileHash: string;
  api?: ShareApi;
}): Promise<boolean> {
  const shared = input.profile.shared;
  if (!shared?.shareId || shared.status !== 'active') return false;
  return fetchSharedFile({
    repos: input.repos,
    api: input.api ?? new ShareApi(shared.serverUrl),
    readToken: (await decryptJson(input.masterKey, shared.readToken)) as string,
    fileHash: input.fileHash,
    keyFor: await shareKeys(input.masterKey, shared, shared.shareId),
  });
}

async function revoked(profile: Profile): Promise<Profile> {
  if (profile.shared?.status === 'revoked') return profile;
  return saveShared(profile, { status: 'revoked', revokedAt: new Date().toISOString() });
}

/**
 * Writes one record as the server has it (the owner's devices already chose the last
 * write): a deletion, or the record opened with the share key. Records of tables a share
 * does not carry are skipped; false when the key for the record is not here yet.
 */
async function applyShared(
  repos: Repositories,
  record: PulledShareRecord,
  keyFor: (version: number) => Promise<CryptoKey | null>,
): Promise<boolean> {
  if (record.table === SHARED_FILES) return applySharedFile(repos, record, keyFor);
  if (!SHAREABLE_TABLES.has(record.table)) return true;
  const repo = repos[record.table as SyncedTable];
  if (record.deletedAt) {
    await repo.overwrite({
      id: record.id,
      updatedAt: record.updatedAt,
      deletedAt: record.deletedAt,
    } as SyncMeta & { id: string } as never);
    return true;
  }
  if (!record.enc) return true;
  const key = await keyFor(record.keyVersion);
  if (!key) return false;
  const value = (await openRecord(
    key,
    { table: record.table, id: record.id, keyVersion: record.keyVersion },
    record.enc,
  )) as { id?: unknown } | null;
  // Sealed for this id (checked by the key); the contents must say the same.
  if (!value || typeof value !== 'object' || value.id !== record.id) return true;
  await repo.overwrite({ ...value, updatedAt: record.updatedAt } as never);
  return true;
}

/** Where a shared file is (its contents come when it is opened), or that it went. */
async function applySharedFile(
  repos: Repositories,
  record: PulledShareRecord,
  keyFor: (version: number) => Promise<CryptoKey | null>,
): Promise<boolean> {
  if (record.deletedAt) {
    await repos.documents.applyRemoteDeletion(record.id, record.updatedAt, record.deletedAt);
    return true;
  }
  if (!record.enc) return true;
  const key = await keyFor(record.keyVersion);
  if (!key) return false;
  const meta = (await openRecord(
    key,
    { table: record.table, id: record.id, keyVersion: record.keyVersion },
    record.enc,
  )) as SharedDocumentMeta | null;
  if (
    !meta ||
    meta.id !== record.id ||
    meta.keyVersion !== record.keyVersion ||
    meta.fileId !== sharedFileId(record.id, record.keyVersion) ||
    typeof meta.fileHash !== 'string' ||
    !Number.isInteger(meta.chunks)
  ) {
    return true;
  }
  await repos.documents.applyShared(meta, record.updatedAt);
  return true;
}

/** A profile whose access was taken away is deleted by itself after this many days. */
export const REVOKED_PROFILE_DAYS = 30;

/** When a revoked shared profile goes by itself (ISO date), or undefined while it has access. */
export function sharedProfileEnd(shared: ProfileShared): string | undefined {
  if (shared.status !== 'revoked' || !shared.revokedAt) return undefined;
  const end = new Date(Date.parse(shared.revokedAt) + REVOKED_PROFILE_DAYS * 86_400_000);
  return end.toISOString().slice(0, 10);
}

/** Deletes a shared profile and its data from this device (someone else's data: no copy). */
export async function deleteSharedProfile(profileId: string): Promise<void> {
  const profile = await profilesDb.profiles.get(profileId);
  if (!profile?.shared) return;
  await Dexie.delete(profileDbName(profileId));
  await profilesDb.profiles.delete(profileId);
}

/** Deletes the shared profiles whose access ended more than 30 days ago; how many. */
export async function purgeEndedSharedProfiles(now = new Date()): Promise<number> {
  const today = now.toISOString().slice(0, 10);
  let deleted = 0;
  for (const profile of await profilesDb.profiles.toArray()) {
    const end = profile.shared ? sharedProfileEnd(profile.shared) : undefined;
    if (end && end <= today) {
      await deleteSharedProfile(profile.id);
      deleted++;
    }
  }
  return deleted;
}
