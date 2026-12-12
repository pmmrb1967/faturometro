import { describe, expect, it } from 'vitest';
import {
  exportPrivateKey,
  exportPublicKey,
  exportShareKey,
  generateMemberKeys,
  generateShareKey,
  importPrivateKey,
  importShareKey,
  openBytes,
  openRecord,
  sealBytes,
  sealRecord,
  ShareKeyError,
  unwrapShareKey,
  verificationCode,
  wrapShareKey,
} from './crypto';

const context = { shareId: 'share-1', keyVersion: 1 };
const ref = { table: 'invoices', id: 'i1', keyVersion: 1 };

/** As the key reaches the owner: through the server's JSON. */
const viaServer = <T>(value: T) => JSON.parse(JSON.stringify(value)) as T;

describe('member keys and the verification code', () => {
  it('gives the same code on both screens, and another code for another key', async () => {
    const member = await generateMemberKeys();
    const publicKey = await exportPublicKey(member.publicKey);
    expect(Object.keys(publicKey).sort()).toEqual(['crv', 'kty', 'x', 'y']);
    const onMember = await verificationCode(publicKey);
    expect(onMember).toMatch(/^\d{4}-\d{4}-\d{4}$/);
    expect(await verificationCode(viaServer(publicKey))).toBe(onMember);

    const other = await exportPublicKey((await generateMemberKeys()).publicKey);
    expect(await verificationCode(other)).not.toBe(onMember);
  });
});

describe('wrapping the share key', () => {
  it('only the member it was wrapped for opens it, for this share and version', async () => {
    const shareKey = await generateShareKey();
    const member = await generateMemberKeys();
    const wrapped = await wrapShareKey(
      shareKey,
      viaServer(await exportPublicKey(member.publicKey)),
      context,
    );
    expect(JSON.stringify(wrapped)).not.toContain(await exportShareKey(shareKey));

    // The private key as kept in the member's profile, then read back.
    const kept = await importPrivateKey(
      JSON.parse(JSON.stringify(await exportPrivateKey(member.privateKey))) as JsonWebKey,
    );
    const opened = await unwrapShareKey(viaServer(wrapped), kept, context);
    const sealed = await sealRecord(shareKey, ref, { total: 1562 });
    expect(await openRecord(opened, ref, sealed)).toEqual({ total: 1562 });

    const stranger = await generateMemberKeys();
    await expect(unwrapShareKey(wrapped, stranger.privateKey, context)).rejects.toBeInstanceOf(
      ShareKeyError,
    );
    await expect(
      unwrapShareKey(wrapped, member.privateKey, { ...context, keyVersion: 2 }),
    ).rejects.toBeInstanceOf(ShareKeyError);
    await expect(
      unwrapShareKey(wrapped, member.privateKey, { ...context, shareId: 'share-2' }),
    ).rejects.toBeInstanceOf(ShareKeyError);
  });

  it('after a rotation, the member who left cannot read what is sealed with the new key', async () => {
    const oldKey = await generateShareKey();
    const stays = await generateMemberKeys();
    const leaves = await generateMemberKeys();
    const leavesKey = await unwrapShareKey(
      await wrapShareKey(oldKey, await exportPublicKey(leaves.publicKey), context),
      leaves.privateKey,
      context,
    );

    const next = { ...context, keyVersion: 2 };
    const newKey = await generateShareKey();
    const staysKey = await unwrapShareKey(
      await wrapShareKey(newKey, await exportPublicKey(stays.publicKey), next),
      stays.privateKey,
      next,
    );
    const newRef = { ...ref, keyVersion: 2 };
    const sealed = await sealRecord(newKey, newRef, { total: 2000 });
    expect(await openRecord(staysKey, newRef, sealed)).toEqual({ total: 2000 });
    await expect(openRecord(leavesKey, newRef, sealed)).rejects.toBeInstanceOf(ShareKeyError);
  });
});

describe('shared records and files', () => {
  it('a record opens only for the table, id and key version it was sealed for', async () => {
    const key = await importShareKey(await exportShareKey(await generateShareKey()));
    const sealed = await sealRecord(key, ref, { id: 'i1', note: 'Fatura de dezembro' });
    expect(JSON.stringify(sealed)).not.toContain('dezembro');
    expect(await openRecord(key, ref, sealed)).toEqual({ id: 'i1', note: 'Fatura de dezembro' });
    for (const moved of [
      { ...ref, id: 'i2' },
      { ...ref, table: 'expenses' },
      { ...ref, keyVersion: 2 },
    ]) {
      await expect(openRecord(key, moved, sealed)).rejects.toBeInstanceOf(ShareKeyError);
    }
    await expect(openRecord(await generateShareKey(), ref, sealed)).rejects.toBeInstanceOf(
      ShareKeyError,
    );
  });

  it('a file opens only under its own id', async () => {
    const key = await generateShareKey();
    const bytes = new TextEncoder().encode('%PDF-1.7 sintético');
    const sealed = await sealBytes(key, 'f1', bytes);
    expect(await openBytes(key, 'f1', sealed)).toEqual(bytes);
    await expect(openBytes(key, 'f2', sealed)).rejects.toBeInstanceOf(ShareKeyError);
  });
});
