import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useMemo } from 'react';
import { openSharedFile } from '../../share/member';
import { useSession } from '../auth/session-context';

/** Shared photos asked for in this visit (one try each; a failure may try again). */
const tried = new Set<string>();

/** An object URL for bytes, revoked when they change or the component goes. */
export function useBytesUrl(
  bytes: Uint8Array<ArrayBuffer> | undefined,
  mime = 'image/jpeg',
): string | undefined {
  const url = useMemo(
    () => (bytes ? URL.createObjectURL(new Blob([bytes], { type: mime })) : undefined),
    [bytes, mime],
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
  // A shared profile fetches the owner's photo the first time it is shown.
  const fetchShared = file === null && Boolean(session?.profile.shared) && fileHash !== '';
  useEffect(() => {
    if (!fetchShared || !session || tried.has(fileHash)) return;
    tried.add(fileHash);
    void openSharedFile({ ...session, fileHash }).catch(() => tried.delete(fileHash));
  }, [fetchShared, session, fileHash]);
  // The type as kept: photos are JPEG, the demonstration's drawings SVG.
  const url = useBytesUrl(file ? file.bytes : undefined, file ? file.mime : undefined);
  if (file === undefined) return undefined;
  return file === null ? null : (url ?? null);
}
