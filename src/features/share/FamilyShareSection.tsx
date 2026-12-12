import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useState, type FormEvent } from 'react';
import { Field } from '../../components/Field';
import { isDemo, isGuest } from '../../db/profiles';
import type { ShareGroup } from '../../domain/types';
import { t } from '../../i18n/pt-PT';
import { formatIsoDate } from '../../lib/dates';
import { submittedPassword } from '../../lib/submitted-password';
import {
  approveMember,
  cancelInvite,
  createInvite,
  enableShare,
  isShared,
  linkShareAccount,
  listMembers,
  revokeMember,
  SHARE_GROUP_ORDER,
  setShareGroups,
  ShareError,
  stopSharing,
  type FamilyMember,
} from '../../share/owner';
import { SyncError } from '../../sync/account';
import { useSession, type Session } from '../auth/session-context';
import { SettingsBlock } from '../settings/SettingsBlock';
import { getSettings } from '../settings/settings';
import { SHARE_ANCHOR } from './anchor';
import { runSharePush, useShareStatus } from './share-store';
import './share.css';

const copy = t.familyShare;

function errorText(error: unknown): string {
  const code = error instanceof ShareError || error instanceof SyncError ? error.code : undefined;
  return (code && (copy.errors as Record<string, string>)[code]) || copy.errors.unexpected;
}

function time(iso: string): string {
  return new Date(iso).toLocaleTimeString('pt-PT', { hour: '2-digit', minute: '2-digit' });
}

/** Definições → "Partilhar com a família": the owner's side of the read-only share. */
export function FamilyShareSection() {
  const { session, updateProfile } = useSession();
  const status = useShareStatus();
  const share = useLiveQuery(
    async () => (session ? ((await getSettings(session.repos)).familyShare ?? null) : null),
    [session],
  );
  const linked = Boolean(session?.profile.sync || session?.profile.shareLink);
  const [refresh, setRefresh] = useState(0);
  const people = useLiveQuery(async () => {
    if (!session || !share || !linked) return null;
    try {
      return await listMembers(session);
    } catch (error) {
      return { error: errorText(error) };
    }
  }, [session, share?.shareId, share?.keyVersion, linked, refresh]);

  if (!session) return null;
  const reload = () => setRefresh((value) => value + 1);
  const members = people && 'members' in people ? people.members : [];
  const requests = members.filter((member) => member.status === 'pending');
  const active = members.filter((member) => member.status === 'active');
  const blockProps = {
    id: SHARE_ANCHOR,
    title: copy.title,
    status: !share
      ? copy.statusOff
      : requests.length > 0
        ? copy.statusRequests(requests.length)
        : copy.statusOn(active.length),
    attention: requests.length > 0,
  };

  if (isDemo(session.profile)) {
    return (
      <SettingsBlock {...blockProps} status={copy.statusOff}>
        <p>{copy.demo}</p>
      </SettingsBlock>
    );
  }
  if (isGuest(session.profile)) {
    return (
      <SettingsBlock {...blockProps} status={copy.statusOff}>
        <p>{copy.guest}</p>
      </SettingsBlock>
    );
  }
  if (share === undefined) return <SettingsBlock {...blockProps}>{null}</SettingsBlock>;

  return (
    <SettingsBlock {...blockProps}>
      <p>{copy.intro}</p>
      <ul className="share-facts">
        {copy.howItWorks.map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ul>

      {!share && <EnableShare session={session} onProfile={updateProfile} />}
      {share && !linked && (
        <LinkDevice session={session} serverUrl={share.serverUrl} onProfile={updateProfile} />
      )}

      {share && linked && (
        <>
          <ShareGroups session={session} groups={share.groups} />
          <p className="muted" role="status">
            {status.running
              ? copy.sending
              : status.error
                ? ((copy.errors as Record<string, string>)[status.error] ?? copy.errors.unexpected)
                : status.lastSentAt
                  ? copy.lastSent(time(status.lastSentAt))
                  : null}{' '}
            <button
              type="button"
              className="action-secondary action-compact"
              disabled={status.running}
              onClick={() => void runSharePush(session).then(reload)}
            >
              {copy.sendNow}
            </button>
          </p>

          {people && 'error' in people && (
            <p className="ingest-problem" role="alert">
              {people.error}
            </p>
          )}
          {requests.length > 0 && (
            <Requests session={session} requests={requests} onChange={reload} />
          )}
          <Members session={session} members={active} onChange={reload} />
          <Invite session={session} onChange={reload} />
          {people && 'invites' in people && people.invites.length > 0 && (
            <section className="share-part">
              <h3>{copy.openInvites}</h3>
              <ul className="share-list">
                {people.invites.map((invite) => (
                  <li key={invite.id}>
                    <span>
                      {invite.label || copy.noName}
                      <span className="muted">
                        {' '}
                        · {copy.expires(formatIsoDate(invite.expiresAt.slice(0, 10)))}
                      </span>
                    </span>
                    <button
                      type="button"
                      className="action-secondary action-compact"
                      onClick={() =>
                        void cancelInvite({ ...session, inviteId: invite.id }).then(reload)
                      }
                    >
                      {copy.cancelInvite}
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          )}
          <StopSharing session={session} onProfile={updateProfile} />
        </>
      )}
    </SettingsBlock>
  );
}

type ProfileUpdate = (profile: Session['profile']) => void;

/** The password, unless this device already has a session on the server (sync). */
function PasswordForm({
  session,
  intro,
  submit,
  busyLabel,
  onSubmit,
}: {
  session: Session;
  intro?: string;
  submit: string;
  busyLabel: string;
  onSubmit: (password: string) => Promise<void>;
}) {
  const needsPassword = !session.profile.sync;
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();

  async function handle(event: FormEvent) {
    event.preventDefault();
    const entered = needsPassword ? submittedPassword(event, password) : '';
    if (needsPassword && !entered) return;
    setBusy(true);
    setError(undefined);
    try {
      await onSubmit(entered);
      setPassword('');
    } catch (caught) {
      setError(errorText(caught));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={handle} noValidate className="share-part">
      {intro && <p>{intro}</p>}
      {needsPassword && (
        <Field
          id="share-password"
          label={copy.password}
          hint={copy.passwordHint}
          type="password"
          autoComplete="current-password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
        />
      )}
      {error && (
        <p className="ingest-problem" role="alert">
          {error}
        </p>
      )}
      <button type="submit" className="action-primary" disabled={busy}>
        {busy ? busyLabel : submit}
      </button>
    </form>
  );
}

function EnableShare({ session, onProfile }: { session: Session; onProfile: ProfileUpdate }) {
  return (
    <PasswordForm
      session={session}
      submit={copy.enable}
      busyLabel={copy.enabling}
      onSubmit={async (password) => {
        const profile = session.profile.sync
          ? session.profile
          : await linkShareAccount({
              profile: session.profile,
              masterKey: session.masterKey,
              password,
            });
        onProfile(profile);
        await enableShare({ ...session, profile });
        await runSharePush({ ...session, profile });
      }}
    />
  );
}

function LinkDevice({
  session,
  serverUrl,
  onProfile,
}: {
  session: Session;
  serverUrl: string;
  onProfile: ProfileUpdate;
}) {
  return (
    <PasswordForm
      session={session}
      intro={copy.linkIntro}
      submit={copy.link}
      busyLabel={copy.enabling}
      onSubmit={async (password) => {
        onProfile(
          await linkShareAccount({
            profile: session.profile,
            masterKey: session.masterKey,
            password,
            serverUrl,
          }),
        );
      }}
    />
  );
}

function ShareGroups({
  session,
  groups,
}: {
  session: Session;
  groups: Partial<Record<ShareGroup, boolean>>;
}) {
  async function toggle(group: ShareGroup, on: boolean) {
    await setShareGroups(session.repos, { [group]: on });
    await runSharePush(session);
  }
  return (
    <fieldset className="share-part share-groups">
      <legend>{copy.whatTitle}</legend>
      {SHARE_GROUP_ORDER.map((group) => (
        <label key={group} className="check settings-check">
          <input
            type="checkbox"
            checked={isShared({ groups }, group)}
            onChange={(event) => void toggle(group, event.target.checked)}
          />
          {copy.groups[group]}
        </label>
      ))}
      <p className="muted">{copy.groupsHint}</p>
    </fieldset>
  );
}

function Requests({
  session,
  requests,
  onChange,
}: {
  session: Session;
  requests: FamilyMember[];
  onChange: () => void;
}) {
  const [error, setError] = useState<string>();
  async function act(run: () => Promise<void>) {
    setError(undefined);
    try {
      await run();
      onChange();
    } catch (caught) {
      setError(errorText(caught));
    }
  }
  return (
    <section className="share-part share-requests" aria-labelledby="share-requests-title">
      <h3 id="share-requests-title">{copy.requestsTitle}</h3>
      {error && (
        <p className="ingest-problem" role="alert">
          {error}
        </p>
      )}
      <ul className="share-list">
        {requests.map((member) => (
          <li key={member.id} className="share-request">
            <p>{member.label ? copy.requestCode(member.label) : copy.requestCodeNoName}</p>
            <p className="share-code">{member.code}</p>
            <div className="share-actions">
              <button
                type="button"
                className="action-primary"
                onClick={() => void act(() => approveMember({ ...session, member }))}
              >
                {copy.approve}
              </button>
              <button
                type="button"
                className="action-secondary danger"
                onClick={() => void act(() => revokeMember({ ...session, memberId: member.id }))}
              >
                {copy.refuse}
              </button>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Members({
  session,
  members,
  onChange,
}: {
  session: Session;
  members: FamilyMember[];
  onChange: () => void;
}) {
  const [confirming, setConfirming] = useState<string | null>(null);
  return (
    <section className="share-part">
      <h3>{copy.membersTitle}</h3>
      {members.length === 0 && <p className="muted">{copy.noMembers}</p>}
      <ul className="share-list">
        {members.map((member) => {
          const name = member.label || copy.noName;
          return (
            <li key={member.id}>
              <span>
                {name}
                <span className="muted">
                  {' '}
                  ·{' '}
                  {member.lastSeenAt
                    ? copy.lastSeen(formatIsoDate(member.lastSeenAt))
                    : copy.neverSeen}
                </span>
              </span>
              {confirming === member.id ? (
                <span className="share-confirm">
                  <span>{copy.revokeConfirm(name)}</span>
                  <span className="share-actions">
                    <button
                      type="button"
                      className="action-secondary danger"
                      onClick={() =>
                        void revokeMember({ ...session, memberId: member.id }).then(() => {
                          setConfirming(null);
                          onChange();
                        })
                      }
                    >
                      {copy.revokeYes}
                    </button>
                    <button
                      type="button"
                      className="action-secondary"
                      onClick={() => setConfirming(null)}
                    >
                      {copy.keep}
                    </button>
                  </span>
                </span>
              ) : (
                <button
                  type="button"
                  className="action-secondary action-compact"
                  onClick={() => setConfirming(member.id)}
                >
                  {copy.revoke}
                </button>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function Invite({ session, onChange }: { session: Session; onChange: () => void }) {
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const [made, setMade] = useState<{ name: string; link: string; expiresAt: string } | null>(null);

  async function invite(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(undefined);
    try {
      const created = await createInvite({ ...session, name, origin: window.location.origin });
      setMade({ name: name.trim(), ...created });
      setName('');
      onChange();
    } catch (caught) {
      setError(errorText(caught));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="share-part">
      <h3>{copy.inviteTitle}</h3>
      <form onSubmit={invite} noValidate>
        <Field
          id="share-invite-name"
          label={copy.inviteName}
          hint={copy.inviteNameHint}
          value={name}
          maxLength={60}
          autoComplete="off"
          onChange={(event) => setName(event.target.value)}
        />
        {error && (
          <p className="ingest-problem" role="alert">
            {error}
          </p>
        )}
        <button type="submit" className="action-secondary" disabled={busy}>
          {busy ? copy.inviting : copy.invite}
        </button>
      </form>
      {made && <InviteCard {...made} />}
    </section>
  );
}

function InviteCard({ name, link, expiresAt }: { name: string; link: string; expiresAt: string }) {
  const [svg, setSvg] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    let current = true;
    import('../../qr/write')
      .then(({ qrSvg }) => qrSvg(link))
      .then((markup) => {
        if (current) setSvg(markup);
      })
      .catch(() => undefined);
    return () => {
      current = false;
    };
  }, [link]);

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }

  return (
    <div className="share-invite" role="status">
      <h4>{copy.inviteReady(name)}</h4>
      <p>{copy.inviteHowTo}</p>
      {svg && (
        <img
          className="share-qr"
          alt={copy.qrAlt}
          src={`data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`}
        />
      )}
      <p className="share-link">
        <code>{link}</code>
      </p>
      <p className="share-actions">
        <button type="button" className="action-primary" onClick={() => void copyLink()}>
          {copy.copyLink}
        </button>
        {copied && <span className="muted">{copy.copied}</span>}
      </p>
      <p className="muted">{copy.expires(formatIsoDate(expiresAt.slice(0, 10)))}</p>
    </div>
  );
}

function StopSharing({ session, onProfile }: { session: Session; onProfile: ProfileUpdate }) {
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string>();
  async function stop() {
    setError(undefined);
    try {
      onProfile(await stopSharing(session));
      setConfirming(false);
    } catch (caught) {
      setError(errorText(caught));
    }
  }
  return (
    <section className="share-part">
      <h3>{copy.stopTitle}</h3>
      {error && (
        <p className="ingest-problem" role="alert">
          {error}
        </p>
      )}
      {confirming ? (
        <>
          <p>{copy.stopConfirm}</p>
          <p className="share-actions">
            <button type="button" className="action-secondary danger" onClick={() => void stop()}>
              {copy.stopYes}
            </button>
            <button type="button" className="action-secondary" onClick={() => setConfirming(false)}>
              {copy.keep}
            </button>
          </p>
        </>
      ) : (
        <button
          type="button"
          className="action-secondary danger"
          onClick={() => setConfirming(true)}
        >
          {copy.stop}
        </button>
      )}
    </section>
  );
}
