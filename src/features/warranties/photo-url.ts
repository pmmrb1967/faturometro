import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useMemo } from 'react';
import { useSession } from '../auth/session-context';

/** An object URL for bytes, revoked when they change or the component goes. */
export function useBytesUrl(bytes: Uint8Array<ArrayBuffer> | undefined): string | undefined {
  const url = useMemo(
    () => (bytes ? URL.createObjectURL(new Blob([bytes], { type: 'image/jpeg' })) : undefined),
    [bytes],
  );
  useEffect(() => () => (url ? URL.revokeObjectURL(url) : undefined), [url]);
  return url;
}

/** The photo's URL when it is on this device; null when it is not (yet). */
export function usePhotoUrl(fileHash: string): string | null | undefined {
  const { session } = useSession();
  const file = useLiveQuery(
    async () =>
      session ? ((await session.repos.documents.getByFileHash(fileHash)) ?? null) : null,
    [session, fileHash],
  );
  const url = useBytesUrl(file ? file.bytes : undefined);
  if (file === undefined) return undefined;
  return file === null ? null : (url ?? null);
}
