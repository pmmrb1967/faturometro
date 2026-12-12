/**
 * Keys of the read-only family share (design: docs/superpowers/specs/2026-12-12-household-items-and-family-sharing-design.md,
 * part B, "Chaves").
 *
 * - The share key (AES-GCM 256) is made by the owner and kept in the owner's synced
 *   settings, so every device of the owner can send. Records go out sealed with it, bound
 *   to their table, id and key version (AES-GCM additional data): the server cannot move a
 *   record to another id or pass an old one off as new.
 * - Each family member makes an ECDH P-256 key pair; the private key never leaves the
 *   member's profile (encrypted with its master key), the public one goes to the server.
 * - The owner approves after comparing the verification code (a fingerprint of the
 *   member's public key) on both screens, then wraps the share key for that member:
 *   ECDH with a fresh key of the owner's device, HKDF-SHA-256 bound to the share and the
 *   key version, AES-KW.
 */
import { fromBase64, toBase64, type EncryptedBlob } from '../lib/crypto';

const AES_GCM = 'AES-GCM';
const IV_BYTES = 12;
const ECDH = { name: 'ECDH', namedCurve: 'P-256' } as const;
const encoder = new TextEncoder();
const decoder = new TextDecoder();

/** An ECDH P-256 public key as JWK, only the fields that define it (as the server keeps it). */
export interface SharePublicKey {
  kty: 'EC';
  crv: 'P-256';
  x: string;
  y: string;
}

/** The share key wrapped for one member: the owner device's fresh public key, and the wrap. */
export interface WrappedShareKey {
  epk: SharePublicKey;
  data: string;
}

/** Which share and key version a wrap is for: a wrap for another one does not open. */
export interface ShareKeyContext {
  shareId: string;
  keyVersion: number;
}

export class ShareKeyError extends Error {
  constructor(message = 'The share key could not be opened') {
    super(message);
    this.name = 'ShareKeyError';
  }
}

// ---------------------------------------------------------------- share key

export async function generateShareKey(): Promise<CryptoKey> {
  return crypto.subtle.generateKey({ name: AES_GCM, length: 256 }, true, ['encrypt', 'decrypt']);
}

/** Raw share key in base64, to keep in the owner's settings (encrypted with the master key). */
export async function exportShareKey(key: CryptoKey): Promise<string> {
  return toBase64(new Uint8Array(await crypto.subtle.exportKey('raw', key)));
}

export async function importShareKey(raw: string): Promise<CryptoKey> {
  return crypto.subtle.importKey('raw', fromBase64(raw), { name: AES_GCM, length: 256 }, true, [
    'encrypt',
    'decrypt',
  ]);
}

/** What a shared record is bound to. */
export interface SharedRecordRef {
  table: string;
  id: string;
  keyVersion: number;
}

function recordAad(ref: SharedRecordRef): Uint8Array<ArrayBuffer> {
  return encoder.encode(`faturometro-share-record|${ref.table}|${ref.id}|${ref.keyVersion}`);
}

/** Seals a record for the share, bound to its table, id and key version. */
export async function sealRecord(
  key: CryptoKey,
  ref: SharedRecordRef,
  value: unknown,
): Promise<EncryptedBlob> {
  const iv = crypto.getRandomValues(new Uint8Array(IV_BYTES));
  const data = await crypto.subtle.encrypt(
    { name: AES_GCM, iv, additionalData: recordAad(ref) },
    key,
    encoder.encode(JSON.stringify(value)),
  );
  return { iv: toBase64(iv), data: toBase64(new Uint8Array(data)) };
}

/** Opens a shared record; throws if it was sealed for another table, id or key version. */
export async function openRecord(
  key: CryptoKey,
  ref: SharedRecordRef,
  blob: EncryptedBlob,
): Promise<unknown> {
  try {
    const data = await crypto.subtle.decrypt(
      { name: AES_GCM, iv: fromBase64(blob.iv), additionalData: recordAad(ref) },
      key,
      fromBase64(blob.data),
    );
    return JSON.parse(decoder.decode(data));
  } catch {
    throw new ShareKeyError('The shared record could not be opened');
  }
}

/** Shared original files (PDF, photos): the bytes, sealed with the share key. */
export async function sealBytes(
  key: CryptoKey,
  fileId: string,
  bytes: Uint8Array<ArrayBuffer>,
): Promise<EncryptedBlob> {
  const iv = crypto.getRandomValues(new Uint8Array(IV_BYTES));
  const data = await crypto.subtle.encrypt(
    { name: AES_GCM, iv, additionalData: encoder.encode(`faturometro-share-file|${fileId}`) },
    key,
    bytes,
  );
  return { iv: toBase64(iv), data: toBase64(new Uint8Array(data)) };
}

export async function openBytes(
  key: CryptoKey,
  fileId: string,
  blob: EncryptedBlob,
): Promise<Uint8Array<ArrayBuffer>> {
  try {
    const data = await crypto.subtle.decrypt(
      {
        name: AES_GCM,
        iv: fromBase64(blob.iv),
        additionalData: encoder.encode(`faturometro-share-file|${fileId}`),
      },
      key,
      fromBase64(blob.data),
    );
    return new Uint8Array(data);
  } catch {
    throw new ShareKeyError('The shared file could not be opened');
  }
}

// ---------------------------------------------------------------- member keys

/** The member's key pair, made when joining. */
export async function generateMemberKeys(): Promise<CryptoKeyPair> {
  return crypto.subtle.generateKey(ECDH, true, ['deriveBits']);
}

export async function exportPublicKey(key: CryptoKey): Promise<SharePublicKey> {
  const jwk = await crypto.subtle.exportKey('jwk', key);
  if (jwk.kty !== 'EC' || jwk.crv !== 'P-256' || !jwk.x || !jwk.y) {
    throw new ShareKeyError('Not a P-256 public key');
  }
  return { kty: 'EC', crv: 'P-256', x: jwk.x, y: jwk.y };
}

function importPublicKey(jwk: SharePublicKey): Promise<CryptoKey> {
  return crypto.subtle.importKey(
    'jwk',
    { kty: 'EC', crv: 'P-256', x: jwk.x, y: jwk.y, ext: true },
    ECDH,
    true,
    [],
  );
}

/** The private key as JWK, to keep in the member's profile (encrypted with its master key). */
export async function exportPrivateKey(key: CryptoKey): Promise<JsonWebKey> {
  return crypto.subtle.exportKey('jwk', key);
}

export async function importPrivateKey(jwk: JsonWebKey): Promise<CryptoKey> {
  return crypto.subtle.importKey('jwk', jwk, ECDH, false, ['deriveBits']);
}

/** Digits of the verification code: 12, so a key made to match one costs about 2^40 tries. */
export const CODE_DIGITS = 12;

/**
 * The verification code of a member's public key, e.g. "4821-0937-5520": shown on the
 * member's screen and next to the request on the owner's, which must match before approving.
 */
export async function verificationCode(key: SharePublicKey): Promise<string> {
  const digest = new Uint8Array(
    await crypto.subtle.digest(
      'SHA-256',
      encoder.encode(`faturometro-share-member|${key.crv}|${key.x}|${key.y}`),
    ),
  );
  // 64 bits as a number modulo 10^12: the bias is far below what matters here.
  let value = 0n;
  for (const byte of digest.slice(0, 8)) value = (value << 8n) | BigInt(byte);
  const digits = (value % 10n ** BigInt(CODE_DIGITS)).toString().padStart(CODE_DIGITS, '0');
  return digits.match(/.{4}/g)?.join('-') ?? digits;
}

async function wrappingKey(
  privateKey: CryptoKey,
  publicKey: CryptoKey,
  context: ShareKeyContext,
  usage: 'wrapKey' | 'unwrapKey',
): Promise<CryptoKey> {
  const shared = await crypto.subtle.deriveBits(
    { name: 'ECDH', public: publicKey },
    privateKey,
    256,
  );
  const hkdf = await crypto.subtle.importKey('raw', shared, 'HKDF', false, ['deriveKey']);
  return crypto.subtle.deriveKey(
    {
      name: 'HKDF',
      hash: 'SHA-256',
      salt: new Uint8Array(32),
      info: encoder.encode(`faturometro-share-key|${context.shareId}|${context.keyVersion}`),
    },
    hkdf,
    { name: 'AES-KW', length: 256 },
    false,
    [usage],
  );
}

/** On the owner's device: the share key wrapped for one member's public key. */
export async function wrapShareKey(
  shareKey: CryptoKey,
  member: SharePublicKey,
  context: ShareKeyContext,
): Promise<WrappedShareKey> {
  const ephemeral = await generateMemberKeys();
  const kek = await wrappingKey(
    ephemeral.privateKey,
    await importPublicKey(member),
    context,
    'wrapKey',
  );
  const wrapped = await crypto.subtle.wrapKey('raw', shareKey, kek, 'AES-KW');
  return {
    epk: await exportPublicKey(ephemeral.publicKey),
    data: toBase64(new Uint8Array(wrapped)),
  };
}

/** On the member's device: the share key, from the wrap the owner's device made. */
export async function unwrapShareKey(
  wrapped: WrappedShareKey,
  privateKey: CryptoKey,
  context: ShareKeyContext,
): Promise<CryptoKey> {
  try {
    const kek = await wrappingKey(
      privateKey,
      await importPublicKey(wrapped.epk),
      context,
      'unwrapKey',
    );
    return await crypto.subtle.unwrapKey(
      'raw',
      fromBase64(wrapped.data),
      kek,
      'AES-KW',
      { name: AES_GCM, length: 256 },
      false,
      ['decrypt'],
    );
  } catch {
    throw new ShareKeyError();
  }
}
