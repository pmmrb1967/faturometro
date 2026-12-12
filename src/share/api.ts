/**
 * Client of the family share routes (server/src/shares.ts). The owner calls with the
 * account's session token; a family member with the read token it got when joining.
 * Every answer is checked with zod.
 */
import { z } from 'zod';
import type { EncryptedBlob } from '../lib/crypto';
import { SyncHttpError } from '../sync/api';
import type { SharePublicKey, WrappedShareKey } from './crypto';

const blob = z.object({ iv: z.string(), data: z.string() });
const publicKey = z.object({
  kty: z.literal('EC'),
  crv: z.literal('P-256'),
  x: z.string(),
  y: z.string(),
});
const wrappedKey = z.object({ epk: publicKey, data: z.string() });
const memberStatus = z.enum(['pending', 'active', 'revoked']);

const schemas = {
  share: z.object({ id: z.string(), keyVersion: z.number().int() }),
  latest: z.object({ latest: z.number().int() }),
  invite: z.object({ id: z.string(), code: z.string(), expiresAt: z.string() }),
  members: z.object({
    keyVersion: z.number().int(),
    members: z.array(
      z.object({
        id: z.string(),
        status: memberStatus,
        publicKey,
        label: blob.optional(),
        wrappedVersion: z.number().int().optional(),
        createdAt: z.string(),
        lastSeenAt: z.string().optional(),
      }),
    ),
    invites: z.array(z.object({ id: z.string(), label: blob.optional(), expiresAt: z.string() })),
  }),
  joined: z.object({ memberId: z.string(), readToken: z.string() }),
  me: z.object({
    status: memberStatus,
    shareId: z.string(),
    keyVersion: z.number().int(),
    wrappedKey: wrappedKey.optional(),
    wrappedVersion: z.number().int().optional(),
  }),
  pull: z.object({
    records: z.array(
      z.object({
        id: z.string(),
        table: z.string(),
        updatedAt: z.string(),
        deletedAt: z.string().optional(),
        keyVersion: z.number().int(),
        enc: blob.optional(),
        seq: z.number().int(),
      }),
    ),
    latest: z.number().int(),
    more: z.boolean(),
  }),
};

export type ShareMembers = z.infer<typeof schemas.members>;
export type ShareMember = ShareMembers['members'][number];
export type ShareMe = z.infer<typeof schemas.me>;
export type PulledShareRecord = z.infer<typeof schemas.pull>['records'][number];

/** A record as the owner's device sends it: sealed with the share key, or a deletion. */
export interface OutgoingShareRecord {
  id: string;
  table: string;
  updatedAt: string;
  deletedAt?: string;
  keyVersion: number;
  enc: EncryptedBlob;
}

export class ShareApi {
  private readonly baseUrl: string;
  private readonly fetchImpl: typeof fetch;

  constructor(baseUrl: string, fetchImpl: typeof fetch = (...args) => fetch(...args)) {
    this.baseUrl = baseUrl.replace(/\/+$/, '');
    this.fetchImpl = fetchImpl;
  }

  private async request(
    method: string,
    path: string,
    token: string | undefined,
    body?: { json: unknown } | { text: string },
  ): Promise<Response> {
    const headers: Record<string, string> = {};
    if (token) headers.Authorization = `Bearer ${token}`;
    let content: string | undefined;
    if (body && 'json' in body) {
      headers['Content-Type'] = 'application/json';
      content = JSON.stringify(body.json);
    } else if (body) {
      headers['Content-Type'] = 'text/plain';
      content = body.text;
    }
    const response = await this.fetchImpl(`${this.baseUrl}${path}`, {
      method,
      headers,
      ...(content !== undefined ? { body: content } : {}),
    });
    if (!response.ok) throw new SyncHttpError(response.status);
    return response;
  }

  private async call<T>(
    method: string,
    path: string,
    schema: z.ZodType<T>,
    token: string | undefined,
    body?: unknown,
  ): Promise<T> {
    const response = await this.request(
      method,
      path,
      token,
      body === undefined ? undefined : { json: body },
    );
    return schema.parse(await response.json());
  }

  private async send(method: string, path: string, token: string, body?: unknown) {
    await this.request(method, path, token, body === undefined ? undefined : { json: body });
  }

  // ------------------------------------------------------------ owner

  /** Creates the account's share, or returns the one there is. */
  create(token: string) {
    return this.call('POST', '/v1/shares', schemas.share, token);
  }

  /** Stops sharing: everything goes from the server, files included. */
  remove(token: string) {
    return this.send('DELETE', '/v1/shares', token);
  }

  members(token: string) {
    return this.call('GET', '/v1/shares/members', schemas.members, token);
  }

  push(token: string, records: OutgoingShareRecord[]) {
    return this.call('POST', '/v1/shares/changes', schemas.latest, token, { records });
  }

  /** A table leaves the share: the members receive its records as deletions. */
  removeTable(token: string, table: string) {
    return this.send('DELETE', `/v1/shares/tables/${encodeURIComponent(table)}`, token);
  }

  rotate(token: string, keyVersion: number) {
    return this.send('POST', '/v1/shares/rotate', token, { keyVersion });
  }

  /** `label`: the name the owner gave, encrypted with the owner's master key. */
  invite(token: string, label?: EncryptedBlob) {
    return this.call('POST', '/v1/shares/invites', schemas.invite, token, label ? { label } : {});
  }

  cancelInvite(token: string, id: string) {
    return this.send('DELETE', `/v1/shares/invites/${encodeURIComponent(id)}`, token);
  }

  /** Approves a member (or gives it the key after a rotation). */
  approve(token: string, memberId: string, keyVersion: number, key: WrappedShareKey) {
    return this.send('PUT', `/v1/shares/members/${encodeURIComponent(memberId)}`, token, {
      keyVersion,
      wrappedKey: key,
    });
  }

  /** Refuses a request or revokes a member: its read token stops working. */
  revoke(token: string, memberId: string) {
    return this.send('DELETE', `/v1/shares/members/${encodeURIComponent(memberId)}`, token);
  }

  async putFileChunk(token: string, fileId: string, n: number, total: number, data: string) {
    await this.request(
      'PUT',
      `/v1/shares/files/${encodeURIComponent(fileId)}/${n}?total=${total}`,
      token,
      { text: data },
    );
  }

  deleteFile(token: string, fileId: string) {
    return this.send('DELETE', `/v1/shares/files/${encodeURIComponent(fileId)}`, token);
  }

  // ------------------------------------------------------------ family member

  join(code: string, key: SharePublicKey) {
    return this.call('POST', '/v1/shares/join', schemas.joined, undefined, {
      code,
      publicKey: key,
    });
  }

  me(readToken: string) {
    return this.call('GET', '/v1/shares/me', schemas.me, readToken);
  }

  pull(readToken: string, since: number) {
    return this.call('GET', `/v1/shares/pull?since=${since}`, schemas.pull, readToken);
  }

  /** One chunk of a shared file, and how many there are. */
  async getFileChunk(
    readToken: string,
    fileId: string,
    n: number,
  ): Promise<{ data: string; total: number }> {
    const response = await this.request(
      'GET',
      `/v1/shares/files/${encodeURIComponent(fileId)}/${n}`,
      readToken,
    );
    const total = Number(response.headers.get('X-Chunks'));
    if (!Number.isInteger(total) || total < 1) throw new SyncHttpError(502);
    return { data: await response.text(), total };
  }
}
