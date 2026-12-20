import { useState, type FormEvent } from 'react';
import { Field } from '../../components/Field';
import { t } from '../../i18n/pt-PT';
import { submittedPassword } from '../../lib/submitted-password';
import { linkAdmin } from '../../sync/admin-link';
import { DEFAULT_SYNC_URL } from '../../sync/config';
import { useSession } from '../auth/session-context';
import { cloudErrorText } from './cloud-errors';

const copy = t.sync.cloud.admin;

/**
 * Administrators syncing through their cloud: link to the server for the admin
 * tools, or link again once the link's session has ended (it lasts 30 days).
 * In a closed block in Sincronização; `open` shows the form at once (the usage
 * totals in Definições, when the link has expired).
 */
export function AdminLinkForm({ open = false }: { open?: boolean }) {
  const { session, updateProfile } = useSession();
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  if (!session) return null;
  const expired = session.profile.adminLink?.expired === true;

  async function link(event: FormEvent) {
    event.preventDefault();
    const entered = submittedPassword(event, password);
    if (!session || !entered) return;
    setBusy(true);
    setError(undefined);
    try {
      updateProfile(
        await linkAdmin({
          profile: session.profile,
          masterKey: session.masterKey,
          password: entered,
          serverUrl: DEFAULT_SYNC_URL,
        }),
      );
      setPassword('');
    } catch (caught) {
      setError(cloudErrorText(caught));
    } finally {
      setBusy(false);
    }
  }

  const form = (
    <form onSubmit={link} noValidate>
      <p className={expired ? 'ingest-problem' : 'muted'}>{expired ? copy.expired : copy.intro}</p>
      <Field
        id={open ? 'admin-relink-password' : 'admin-link-password'}
        label={copy.password}
        type="password"
        autoComplete="current-password"
        value={password}
        onChange={(event) => setPassword(event.target.value)}
      />
      {error && (
        <p className="ingest-problem" role="alert">
          {error}
        </p>
      )}
      <button type="submit" className="action-secondary" disabled={busy}>
        {busy ? copy.working : expired ? copy.relink : copy.submit}
      </button>
    </form>
  );

  return open ? (
    form
  ) : (
    <details open={expired}>
      <summary>{copy.summary}</summary>
      {form}
    </details>
  );
}
