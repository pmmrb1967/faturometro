import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router';
import { t } from '../../i18n/pt-PT';
import { joinShare, JoinError, parseInvite } from '../../share/member';
import { DEFAULT_SYNC_URL } from '../../sync/config';
import { AuthLayout, Field, FormError } from '../auth/AuthLayout';
import { useSession } from '../auth/session-context';
import { validateNewPassword, type FieldErrors } from '../auth/validation';

const copy = t.sharedProfile;

/** `/app/partilha#c=…`: a family member opens the owner's invite and asks for access. */
export function JoinSharePage() {
  const { signIn } = useSession();
  const navigate = useNavigate();
  // Read without side effects (React may call this twice); taken off the address once shown.
  const [invite] = useState(() => parseInvite(window.location.hash));
  useEffect(() => {
    // The code is single use and needs no place in the history.
    if (window.location.hash) {
      window.history.replaceState(null, '', window.location.pathname + window.location.search);
    }
  }, []);
  const [name, setName] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [errors, setErrors] = useState<FieldErrors<'name' | 'password' | 'confirm'>>({});
  const [formError, setFormError] = useState<string>();
  const [busy, setBusy] = useState(false);

  if (!invite) {
    return (
      <AuthLayout title={copy.joinTitle} intro={copy.noInvite}>
        <p className="auth-alt">
          <Link to="/">{copy.openApp}</Link>
        </p>
      </AuthLayout>
    );
  }
  const found = invite;

  async function submit(event: FormEvent) {
    event.preventDefault();
    const fieldErrors: FieldErrors<'name' | 'password' | 'confirm'> = {
      ...validateNewPassword(password, confirm),
    };
    if (!name.trim()) fieldErrors.name = t.auth.errors.required;
    setErrors(fieldErrors);
    setFormError(undefined);
    if (Object.keys(fieldErrors).length > 0) return;
    setBusy(true);
    try {
      const account = await joinShare({
        code: found.code,
        serverUrl: found.serverUrl ?? DEFAULT_SYNC_URL,
        name,
        password,
      });
      signIn(account);
      navigate('/app', { replace: true });
    } catch (error) {
      setFormError(error instanceof JoinError ? copy.errors[error.code] : copy.errors.unexpected);
      setBusy(false);
    }
  }

  return (
    <AuthLayout title={copy.joinTitle} intro={copy.joinIntro}>
      <ul className="auth-facts">
        {copy.joinFacts.map((fact) => (
          <li key={fact}>{fact}</li>
        ))}
      </ul>
      <form onSubmit={submit} noValidate>
        <Field
          id="share-name"
          label={copy.name}
          hint={copy.nameHint}
          autoComplete="username"
          maxLength={60}
          value={name}
          onChange={(event) => setName(event.target.value)}
          error={errors.name}
        />
        <Field
          id="password"
          label={copy.password}
          hint={t.auth.passwordHint}
          type="password"
          autoComplete="new-password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          error={errors.password}
        />
        <Field
          id="confirm"
          label={t.auth.confirmPassword}
          type="password"
          autoComplete="new-password"
          value={confirm}
          onChange={(event) => setConfirm(event.target.value)}
          error={errors.confirm}
        />
        <FormError message={formError} />
        <button type="submit" className="action-primary action-wide" disabled={busy}>
          {busy ? copy.joining : copy.join}
        </button>
      </form>
    </AuthLayout>
  );
}
