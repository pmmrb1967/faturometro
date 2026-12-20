import Dexie, { type Table } from 'dexie';
import type { CloudSyncState } from '../cloud/sync-protocol';
import type { AutoBackupEvery, AutoBackupKeep } from '../domain/auto-backup';
import type { EncryptedBlob, WrappedMasterKey } from '../lib/crypto';

/**
 * One local profile: an account (email + wrapped key, the only fields in clear) or the
 * guest (no password: the raw master key is stored, unprotected).
 */
export interface Profile {
  id: string;
  /** Empty for the guest (the unique index then allows only one guest). */
  email: string;
  createdAt: string;
  /** Accounts: the master key wrapped by the password and the recovery key. */
  wrappedKey?: WrappedMasterKey;
  /** Guest only: the raw master key in base64. */
  guestKey?: string;
  /**
   * The demonstration with example data: a guest of its own (email {@link DEMO_EMAIL}),
   * made again at each visit, never synced, backed up or sent to the AI.
   */
  demo?: true;
  /** Present when this profile syncs with a server (device-local state). Never with `cloud`. */
  sync?: ProfileSync;
  /** Present when this profile syncs through the user's own cloud. Never with `sync`. */
  cloud?: ProfileCloud;
  /** Administrators who do not sync through the server: their link to it (badge, contributions). */
  adminLink?: AdminLink;
  /**
   * The owner of a family share who does not sync through the server: this device's
   * session there, to send to the share and manage it (device-local).
   */
  shareLink?: ShareLink;
  /**
   * A profile with someone else's data, read only (a family share this device joined).
   * Its `email` holds the name given to it on this device, not an email.
   */
  shared?: ProfileShared;
}

/** Device-local state of a joined family share (src/share/member.ts). */
export interface ProfileShared {
  serverUrl: string;
  memberId: string;
  /** The read token, encrypted with this profile's master key. */
  readToken: EncryptedBlob;
  /** This member's ECDH private key (JWK), encrypted with this profile's master key. */
  privateKey: EncryptedBlob;
  /** Its public key, for the verification code shown while waiting. */
  publicKey: { kty: 'EC'; crv: 'P-256'; x: string; y: string };
  status: 'pending' | 'active' | 'revoked';
  shareId?: string;
  /** The share key wrapped for this member, by key version (opened with the private key). */
  keys?: Record<string, { epk: { kty: 'EC'; crv: 'P-256'; x: string; y: string }; data: string }>;
  lastPulledSeq: number;
  lastPulledAt?: string;
  /** When the owner took the access away (the profile deletes itself 30 days later). */
  revokedAt?: string;
}

export interface ShareLink {
  serverUrl: string;
  /** Session token on the server, encrypted with the master key. */
  token: EncryptedBlob;
}

export type CloudProvider = 'onedrive' | 'dropbox' | 'gdrive';

/** Device-local state of the sync through the user's cloud. */
export interface ProfileCloud extends CloudSyncState {
  provider: CloudProvider;
  /** The cloud account's name, only to show which one is linked. */
  accountLabel?: string;
  lastSyncAt?: string;
  /** Also sync original files (PDF, photos) on this device. */
  files?: boolean;
  /** Which signed-in cloud account this profile uses (MSAL `homeAccountId`). */
  accountId?: string;
  /** Tables this version reads; a newer version reads the others' files again from the start. */
  pulledTables?: string[];
  /** Dropbox and Google Drive: the lasting link to the account, encrypted with the master key. */
  refreshToken?: EncryptedBlob;
}

export interface AdminLink {
  serverUrl: string;
  /** Session token on the server, encrypted with the master key. */
  token: EncryptedBlob;
  contributions?: number;
  checkedAt?: string;
  /**
   * The server no longer knows the session (it lasts 30 days, not renewed): the
   * admin tools ask for the password again. Cleared by linking again.
   */
  expired?: boolean;
}

export interface ProfileSync {
  serverUrl: string;
  /** Server account id: after a 401, tells a removed account from an ended session. */
  accountId?: string;
  /** The server says this account is an administrator (shown in the header). */
  admin?: boolean;
  /** Administrators: layout contributions waiting on the server, at the last sync. */
  contributions?: number;
  /** Session token, encrypted with the master key. */
  token: EncryptedBlob;
  /** Last server sequence number received. */
  lastPulledSeq: number;
  /**
   * Tables this device knew at its last pull. An older version skips tables it does not
   * know yet but still moves `lastPulledSeq` on; missing ones here mean pulling from the start.
   */
  pulledTables?: string[];
  /** The server has this account's owner proof (older accounts send it on their next sync). */
  ownerProofSent?: boolean;
  /** Latest local `updatedAt` already sent. */
  lastPushedAt: string;
  lastSyncAt?: string;
  /** Also sync original files (PDF, photos) on this device. */
  files?: boolean;
}

export type AutoBackupErrorCode =
  'permission_denied' | 'write_failed' | 'folder_missing' | 'cloud_full' | 'cloud_unavailable';

/**
 * Automatic backup of one profile on this device: each device has its own folder, so
 * this never syncs. Kept here, in clear, because the folder handle cannot be encrypted.
 */
export interface AutoBackupConfig {
  profileId: string;
  /** Saved before cloud backups: missing means a folder. */
  target?: 'folder' | 'cloud';
  /** The folder (target folder only). */
  dir?: FileSystemDirectoryHandle;
  /** The browser gives only the folder's name, not its path. */
  dirName: string;
  every: AutoBackupEvery;
  keep: AutoBackupKeep;
  /** Always false for the guest, who has no password. */
  encrypted: boolean;
  lastRunAt?: string;
  lastError?: AutoBackupErrorCode;
}

export const DEFAULT_AUTO_BACKUP = { every: 'week', keep: 5, encrypted: true } as const;

export class ProfilesDb extends Dexie {
  profiles!: Table<Profile, string>;
  autoBackups!: Table<AutoBackupConfig, string>;

  constructor(name = 'faturometro-profiles') {
    super(name);
    this.version(1).stores({ profiles: 'id, &email' });
    // v2: automatic backups to a folder (one row per profile). New table only.
    this.version(2).stores({ profiles: 'id, &email', autoBackups: 'profileId' });
  }
}

export const profilesDb = new ProfilesDb();

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export const GUEST_EMAIL = '';

export function isGuest(profile: Profile): boolean {
  return profile.guestKey !== undefined;
}

/** Not an email, so no account can take it; unique like the guest's. */
export const DEMO_EMAIL = '#demo';

export function isDemo(profile: Pick<Profile, 'demo'>): boolean {
  return profile.demo === true;
}

/** The password-wrapped key of an account; a guest has none (sync never runs for it). */
export function wrappedKeyOf(profile: Profile): WrappedMasterKey {
  if (!profile.wrappedKey) throw new Error('Profile has no password');
  return profile.wrappedKey;
}
