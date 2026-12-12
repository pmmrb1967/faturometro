/**
 * A profile with someone else's data (a family share) is read only: its repositories
 * refuse every write but receiving the share and the tables that only live on this
 * device. This is the guarantee; the screens also hide what would write (useReadOnly).
 */
export class ReadOnlyError extends Error {
  constructor(what: string) {
    super(`Read-only profile: cannot write ${what}`);
    this.name = 'ReadOnlyError';
  }
}
