import { useSession } from '../auth/session-context';

/**
 * A profile with someone else's data (a family share): the screens hide what would
 * add, change, delete, import or send. The repositories refuse those writes anyway.
 */
export function useReadOnly(): boolean {
  const { session } = useSession();
  return Boolean(session?.profile.shared);
}
