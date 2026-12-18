import { FeedbackLinks } from '../../components/FeedbackLinks';
import { useLiveQuery } from 'dexie-react-hooks';
import { useReadOnly } from '../share/read-only';
import { useState, type FormEvent } from 'react';
import { Link } from 'react-router';
import { Field } from '../../components/Field';
import { isDemo, isGuest, type ProfileSync } from '../../db/profiles';
import { t } from '../../i18n/pt-PT';
import {
  changeAccountPassword,
  disableSync,
  enableSync,
  fileUsage,
  reconnectSync,
  removeOriginalsFromServer,
  setFileSync,
  SyncError,
} from '../../sync/account';
import { DEFAULT_SYNC_URL } from '../../sync/config';
import { isValidServerUrl } from '../../sync/url';
import { InstallButton } from '../../components/InstallButton';
import { AiSettings } from '../ai/AiSettings';
import { AdminStatsSection } from './AdminStatsSection';
import { ComEscolhaCard, COMESCOLHA_ANCHOR } from './ComEscolhaCard';
import { FamilyShareSection } from '../share/FamilyShareSection';
import { SHARE_ANCHOR } from '../share/anchor';
import { formatMegabytes } from './format';
import { BackupSection } from '../backup/BackupSection';
import { useSession } from '../auth/session-context';
import { validateNewPassword, type FieldErrors } from '../auth/validation';
import { syncSession, useSyncStatus } from '../sync/sync-store';
import { getSettings, updateSettings } from './settings';
import './settings.css';
import { isAdmin } from '../../sync/admin-link';
import { submittedPassword } from '../../lib/submitted-password';
import { availableProviders } from '../../cloud/providers';
import { SYNC_ANCHOR } from '../sync/anchor';
import { CloudChoice, CloudPanel, MovedNotice, MoveToCloud } from '../sync/CloudSync';
import { useSignInBackToSettings } from '../sync/cloud-return';
import { BACKUP_ANCHOR } from '../backup/backup';
import { CategoriesSection } from '../categories/CategoriesSection';
import { SettingsBlock, SettingsBlocks } from './SettingsBlock';
import { useDemo } from '../../demo/use-demo';
import { syncStatus } from './section-status';

const copy = t.sync;
const DEFAULT_SERVER = DEFAULT_SYNC_URL;

function errorText(code: string | undefined): string | undefined {
  if (!code) return undefined;
  return (copy.errors as Record<string, string>)[code] ?? copy.errors.unexpected;
}

/** The page's blocks, for "Abrir todos" / "Fechar todos". */
const BLOCK_IDS = [
  'conta',
  SYNC_ANCHOR,
  SHARE_ANCHOR,
  'administrador',
  COMESCOLHA_ANCHOR,
  'ia',
  'preferencias',
  'categorias',
  'app',
  'sugestoes',
  BACKUP_ANCHOR,
] as const;

export function SettingsPage() {
  const readOnly = useReadOnly();
  if (readOnly) {
    // Someone else's data: only this profile's own password, and the app.
    return (
      <>
        <h1>{t.settings.title}</h1>
        <SettingsBlocks ids={BLOCK_IDS}>
          <AccountSection />
          <AppSection />
          <FeedbackSection />
        </SettingsBlocks>
      </>
    );
  }
  return (
    <>
      <h1>{t.settings.title}</h1>
      <SettingsBlocks ids={BLOCK_IDS}>
        <AccountSection />
        <SyncSection />
        <FamilyShareSection />
        <AdminStatsSection />
        <ComEscolhaCard />
        <AiSettings />
        <PreferencesSection />
        <CategoriesSection />
        <AppSection />
        <FeedbackSection />
        <BackupSection />
      </SettingsBlocks>
    </>
  );
}

function SyncSection() {
  const { session, updateProfile } = useSession();
  const status = useSyncStatus();
  const [serverUrl, setServerUrl] = useState(DEFAULT_SERVER);
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [notice, setNotice] = useState<string>();
  /** Just moved from the server to a cloud: what to do with the data there. */
  const [previous, setPrevious] = useState<ProfileSync | null>(null);
  const signInBack = useSignInBackToSettings();

  if (!session) return null;
  const sync = session.profile.sync;
  const cloud = session.profile.cloud;
  const offerCloud = availableProviders().length > 0;
  const line = syncStatus({
    guest: isGuest(session.profile),
    ...(cloud ? { cloud: cloud.provider } : {}),
    server: Boolean(sync),
    ...(status.error ? { error: status.error } : {}),
  });
  const blockProps = {
    id: SYNC_ANCHOR,
    title: copy.title,
    status: line.text,
    // Back from a cloud sign-in: the password is asked for in here.
    attention: line.attention || signInBack,
  };

  if (isDemo(session.profile)) {
    return (
      <SettingsBlock {...blockProps} status={t.demo.syncOff} attention={false}>
        <p>{t.demo.syncOff}</p>
      </SettingsBlock>
    );
  }

  if (isGuest(session.profile)) {
    return (
      <SettingsBlock {...blockProps}>
        {/* "Criar conta" is in the notice at the top of the page (GuestNotice). */}
        <p>{t.guest.syncNeedsAccount}</p>
      </SettingsBlock>
    );
  }

  if (cloud) {
    return (
      <SettingsBlock {...blockProps}>
        <CloudPanel previous={previous} onFinished={() => setPrevious(null)} />
      </SettingsBlock>
    );
  }

  async function enable(event: FormEvent) {
    event.preventDefault();
    const entered = submittedPassword(event, password);
    if (!session || !entered) return;
    setError(undefined);
    if (!isValidServerUrl(serverUrl.trim())) {
      setError(copy.errors.serverUrl);
      return;
    }
    setBusy(true);
    try {
      const profile = await enableSync({
        profile: session.profile,
        masterKey: session.masterKey,
        password: entered,
        serverUrl: serverUrl.trim(),
      });
      setPassword('');
      updateProfile(profile);
      await syncSession({ ...session, profile }, updateProfile);
    } catch (caught) {
      setError(errorText(caught instanceof SyncError ? caught.code : 'unexpected'));
    } finally {
      setBusy(false);
    }
  }

  async function disable(deleteRemote: boolean) {
    if (!session) return;
    setBusy(true);
    setError(undefined);
    try {
      updateProfile(
        await disableSync({
          profile: session.profile,
          masterKey: session.masterKey,
          repos: session.repos,
          deleteRemote,
        }),
      );
      setNotice(copy.disabled);
    } catch (caught) {
      setError(errorText(caught instanceof SyncError ? caught.code : 'unexpected'));
    } finally {
      setBusy(false);
    }
  }

  return (
    <SettingsBlock {...blockProps}>
      {notice && !sync && (
        <p role="status" className="doc-saved">
          {notice}
        </p>
      )}

      {!sync && offerCloud && <CloudChoice />}
      {!sync && (
        <form onSubmit={enable} noValidate>
          <p>{copy.offIntro}</p>
          {status.error === 'account_removed' && (
            <p className="ingest-problem" role="alert">
              {copy.errors.account_removed}
            </p>
          )}
          <p className="muted">{copy.serverSees}</p>
          {/* Tells password managers which account the password belongs to. */}
          <input
            type="text"
            name="username"
            autoComplete="username"
            value={session.profile.email}
            readOnly
            hidden
          />
          <Field
            id="sync-server"
            label={copy.serverUrl}
            type="url"
            inputMode="url"
            value={serverUrl}
            onChange={(event) => setServerUrl(event.target.value)}
          />
          <Field
            id="sync-password"
            label={copy.password}
            hint={copy.passwordHint}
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
          <button type="submit" className="action-primary" disabled={busy}>
            {busy ? copy.enabling : copy.enable}
          </button>
        </form>
      )}

      {sync && (
        <>
          <p>{copy.onIntro(new URL(sync.serverUrl).host)}</p>
          <p className="muted">
            {sync.lastSyncAt
              ? copy.lastSync(new Date(sync.lastSyncAt).toLocaleString('pt-PT'))
              : copy.never}
          </p>
          {status.running && <p role="status">{copy.syncing}</p>}
          {!status.running && status.lastReceived !== undefined && !status.error && (
            <p role="status">{copy.received(status.lastReceived)}</p>
          )}
          {!!status.lastConflicts && (
            <p className="ingest-problem">{copy.conflicts(status.lastConflicts)}</p>
          )}
          {(status.error || error) && (
            <p className="ingest-problem" role="alert">
              {error ?? errorText(status.error)}
            </p>
          )}
          {status.error === 'session_expired' && <ReconnectForm />}
          {status.error === 'moved_to_cloud' && offerCloud && <MovedNotice />}
          <FileSyncOption />
          <div className="ingest-actions">
            <button
              type="button"
              className="action-primary"
              disabled={status.running || busy}
              onClick={() => void syncSession(session, updateProfile)}
            >
              {copy.syncNow}
            </button>
          </div>

          {offerCloud && <MoveToCloud onMoved={setPrevious} />}

          <h3>{copy.disableTitle}</h3>
          <div className="ingest-actions">
            <button
              type="button"
              className="action-secondary"
              disabled={busy}
              onClick={() => void disable(false)}
            >
              {copy.disableLocal}
            </button>
          </div>
          <label className="check settings-check">
            <input
              type="checkbox"
              checked={confirmDelete}
              onChange={(event) => setConfirmDelete(event.target.checked)}
            />
            {copy.disableConfirm}
          </label>
          <button
            type="button"
            className="action-secondary danger"
            disabled={busy || !confirmDelete}
            onClick={() => void disable(true)}
          >
            {copy.disableDelete}
          </button>
        </>
      )}
    </SettingsBlock>
  );
}

function FileSyncOption() {
  const { session, updateProfile } = useSession();
  const status = useSyncStatus();
  const settings = useLiveQuery(
    async () => (session ? getSettings(session.repos) : null),
    [session],
  );
  // Shown at once; the saved value follows.
  const [pending, setPending] = useState<boolean>();
  const enabled = pending ?? Boolean(session?.profile.sync?.files);
  const [removal, setRemoval] = useState<
    | { step: 'confirm' | 'working' }
    | { step: 'done'; removed: number }
    | { step: 'error'; text: string | undefined }
  >();
  const usage = useLiveQuery(async () => {
    if (!session?.profile.sync) return null;
    try {
      return await fileUsage(session);
    } catch {
      return null;
    }
  }, [session, enabled, status.files?.uploaded, removal?.step]);
  if (!session?.profile.sync) return null;

  async function removeAll() {
    if (!session) return;
    setRemoval({ step: 'working' });
    try {
      const { removed } = await removeOriginalsFromServer(session);
      setRemoval({ step: 'done', removed });
    } catch (caught) {
      setRemoval({
        step: 'error',
        text: errorText(caught instanceof SyncError ? caught.code : 'unexpected'),
      });
    }
  }

  async function toggle(checked: boolean) {
    if (!session) return;
    setPending(checked);
    const profile = await setFileSync(session.profile, checked);
    updateProfile(profile);
    setPending(undefined);
    if (checked) await syncSession({ ...session, profile }, updateProfile);
  }

  const files = status.files;
  return (
    <div className="file-sync">
      <label className="check settings-check">
        <input
          type="checkbox"
          checked={enabled}
          onChange={(event) => void toggle(event.target.checked)}
        />
        {copy.files.label}
      </label>
      <p className="muted">{copy.files.hint}</p>
      {enabled && settings && !settings.keepOriginalFiles && (
        <p className="ingest-problem">{copy.files.needsKeep}</p>
      )}
      {enabled && usage && (
        <p className="muted">
          {copy.files.usage(formatMegabytes(usage.used), formatMegabytes(usage.quota))}
        </p>
      )}
      {enabled && usage && usage.keepMonths !== null && (
        <p className="muted">{copy.files.keep(usage.keepMonths)}</p>
      )}
      {enabled && files?.storageFull && <p className="ingest-problem">{copy.files.full}</p>}
      {enabled && !!files?.uploaded && <p role="status">{copy.files.sent(files.uploaded)}</p>}
      {enabled && !!files?.downloaded && (
        <p role="status">{copy.files.received(files.downloaded)}</p>
      )}
      {enabled && !!files?.pruned && <p role="status">{copy.files.pruned(files.pruned)}</p>}
      {!enabled && usage && usage.used > 0 && (
        <p className="muted">
          {copy.files.usage(formatMegabytes(usage.used), formatMegabytes(usage.quota))}
        </p>
      )}
      {usage && usage.used > 0 && !removal && (
        <button
          type="button"
          className="action-secondary"
          onClick={() => setRemoval({ step: 'confirm' })}
        >
          {copy.files.remove.button}
        </button>
      )}
      {(removal?.step === 'confirm' || removal?.step === 'working') && (
        <div className="file-sync-remove">
          <p>{copy.files.remove.confirm}</p>
          <button
            type="button"
            className="action-primary"
            disabled={removal.step === 'working'}
            onClick={() => void removeAll()}
          >
            {removal.step === 'working'
              ? copy.files.remove.working
              : copy.files.remove.confirmButton}
          </button>
          <button
            type="button"
            className="action-secondary"
            disabled={removal.step === 'working'}
            onClick={() => setRemoval(undefined)}
          >
            {copy.files.remove.cancel}
          </button>
        </div>
      )}
      {removal?.step === 'done' && <p role="status">{copy.files.remove.done(removal.removed)}</p>}
      {removal?.step === 'error' && <p className="ingest-problem">{removal.text}</p>}
    </div>
  );
}

/** Shown when the server session ended (e.g. password changed on another device). */
function ReconnectForm() {
  const { session, updateProfile } = useSession();
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);
  if (!session) return null;

  async function submit(event: FormEvent) {
    event.preventDefault();
    const entered = submittedPassword(event, password);
    if (!session || !entered) return;
    setBusy(true);
    setError(undefined);
    try {
      const profile = await reconnectSync({ ...session, password: entered });
      setPassword('');
      updateProfile(profile);
      await syncSession({ ...session, profile }, updateProfile);
    } catch (caught) {
      setError(errorText(caught instanceof SyncError ? caught.code : 'unexpected'));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} noValidate>
      <input
        type="text"
        name="username"
        autoComplete="username"
        value={session.profile.email}
        readOnly
        hidden
      />
      <Field
        id="reconnect-password"
        label={copy.reconnect.password}
        hint={copy.reconnect.hint}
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
      <button type="submit" className="action-primary" disabled={busy}>
        {busy ? copy.reconnect.working : copy.reconnect.submit}
      </button>
    </form>
  );
}

type PasswordFields = 'current' | 'password' | 'confirm';

function AccountSection() {
  const { session, updateProfile } = useSession();
  const [values, setValues] = useState<Record<PasswordFields, string>>({
    current: '',
    password: '',
    confirm: '',
  });
  const [errors, setErrors] = useState<FieldErrors<PasswordFields>>({});
  const [formError, setFormError] = useState<string>();
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);
  if (!session) return null;
  if (isDemo(session.profile)) return <DemoNotice />;
  if (isGuest(session.profile)) return <GuestNotice />;
  const accountCopy = t.settings.account;

  const set = (field: PasswordFields) => (event: { target: { value: string } }) => {
    setDone(false);
    setValues((current) => ({ ...current, [field]: event.target.value }));
  };

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!session) return;
    const found: FieldErrors<PasswordFields> = validateNewPassword(values.password, values.confirm);
    if (!values.current) found.current = t.auth.errors.required;
    setErrors(found);
    setFormError(undefined);
    if (Object.keys(found).length > 0) return;
    setBusy(true);
    try {
      const profile = await changeAccountPassword({
        ...session,
        currentPassword: values.current,
        newPassword: values.password,
      });
      updateProfile(profile);
      setValues({ current: '', password: '', confirm: '' });
      setDone(true);
    } catch (caught) {
      if (caught instanceof SyncError && caught.code === 'wrong_password') {
        setErrors({ current: copy.errors.wrong_password });
      } else {
        setFormError(errorText(caught instanceof SyncError ? caught.code : 'unexpected'));
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <SettingsBlock id="conta" title={accountCopy.title} status={session.profile.email}>
      {session.profile.shared ? (
        t.sharedProfile.settingsIntro.map((paragraph) => (
          <p key={paragraph} className="muted">
            {paragraph}
          </p>
        ))
      ) : (
        <p className="muted">{accountCopy.signedInAs(session.profile.email)}</p>
      )}
      {isAdmin(session.profile) && <p className="muted">{accountCopy.admin}</p>}
      <h3>{accountCopy.changePassword}</h3>
      {session.profile.sync && <p className="muted">{accountCopy.syncNote}</p>}
      <form onSubmit={submit} noValidate>
        <input
          type="text"
          name="username"
          autoComplete="username"
          value={session.profile.email}
          readOnly
          hidden
        />
        <Field
          id="account-current"
          label={accountCopy.current}
          type="password"
          autoComplete="current-password"
          value={values.current}
          onChange={set('current')}
          error={errors.current}
        />
        <Field
          id="account-new"
          label={accountCopy.next}
          hint={t.auth.passwordHint}
          type="password"
          autoComplete="new-password"
          value={values.password}
          onChange={set('password')}
          error={errors.password}
        />
        <Field
          id="account-confirm"
          label={accountCopy.confirm}
          type="password"
          autoComplete="new-password"
          value={values.confirm}
          onChange={set('confirm')}
          error={errors.confirm}
        />
        {formError && (
          <p className="ingest-problem" role="alert">
            {formError}
          </p>
        )}
        {done && (
          <p role="status" className="doc-saved">
            {accountCopy.done} {accountCopy.recoveryNote}
          </p>
        )}
        <button type="submit" className="action-primary" disabled={busy}>
          {busy ? accountCopy.working : accountCopy.submit}
        </button>
      </form>
    </SettingsBlock>
  );
}

function FeedbackSection() {
  return (
    <SettingsBlock id="sugestoes" title={t.feedback.title}>
      <p className="muted">{t.feedback.intro}</p>
      <FeedbackLinks />
    </SettingsBlock>
  );
}

function AppSection() {
  return (
    <SettingsBlock id="app" title={t.install.title}>
      <p>{t.install.intro}</p>
      <InstallButton />
      <p className="muted">{t.install.dataNote}</p>
    </SettingsBlock>
  );
}

function PreferencesSection() {
  const { session } = useSession();
  const settings = useLiveQuery(
    async () => (session ? getSettings(session.repos) : null),
    [session],
  );
  if (!session || !settings) return null;

  const toggle =
    (field: 'largeFamily' | 'keepOriginalFiles') => (event: { target: { checked: boolean } }) =>
      void updateSettings(session.repos, { [field]: event.target.checked });

  return (
    <SettingsBlock id="preferencias" title={t.settings.preferences}>
      <label className="check settings-check">
        <input type="checkbox" checked={settings.largeFamily} onChange={toggle('largeFamily')} />
        {t.settings.largeFamily}
      </label>
      <label className="check settings-check">
        <input
          type="checkbox"
          checked={settings.keepOriginalFiles}
          onChange={toggle('keepOriginalFiles')}
        />
        {t.settings.keepOriginalFiles}
      </label>
    </SettingsBlock>
  );
}

/** Instead of the account section, in the demonstration. */
function DemoNotice() {
  const { startOwn, busy } = useDemo();
  return (
    <section className="settings-section" aria-labelledby="demo-title">
      <h2 id="demo-title">{t.demo.noticeTitle}</h2>
      {t.demo.notice.map((paragraph) => (
        <p key={paragraph}>{paragraph}</p>
      ))}
      <button
        type="button"
        className="action-primary"
        disabled={busy}
        onClick={() => void startOwn()}
      >
        {t.demo.startOwn}
      </button>
    </section>
  );
}

/** Instead of the account section: what using the app without an account means. */
function GuestNotice() {
  return (
    <section className="settings-section" aria-labelledby="guest-title">
      <h2 id="guest-title">{t.guest.noticeTitle}</h2>
      {t.guest.notice.map((paragraph) => (
        <p key={paragraph}>{paragraph}</p>
      ))}
      <Link to="/criar-conta" className="action-primary">
        {t.guest.createAccount}
      </Link>
    </section>
  );
}
