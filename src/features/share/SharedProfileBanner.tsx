import { useEffect, useState } from 'react';
import { t } from '../../i18n/pt-PT';
import { useNavigate } from 'react-router';
import { formatIsoDate } from '../../lib/dates';
import { deleteSharedProfile, memberCode, sharedProfileEnd } from '../../share/member';
import { useSession } from '../auth/session-context';
import { runReceive, useReceiving } from './member-store';
import './share.css';

const copy = t.sharedProfile;

function updatedWhen(iso: string, now: number): string {
  const minutes = Math.floor((now - Date.parse(iso)) / 60_000);
  if (minutes < 1) return copy.justNow;
  if (minutes < 60) return copy.minutesAgo(minutes);
  return copy.at(new Date(iso).toLocaleTimeString('pt-PT', { hour: '2-digit', minute: '2-digit' }));
}

/** Always on top of a shared profile: read only, whose data, how fresh; or waiting, or ended. */
export function SharedProfileBanner() {
  const { session, updateProfile, lock } = useSession();
  const navigate = useNavigate();
  const [deleting, setDeleting] = useState(false);
  const receiving = useReceiving();
  const shared = session?.profile.shared;
  const [code, setCode] = useState<string | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const publicKey = shared?.publicKey;

  useEffect(() => {
    if (!publicKey) return;
    let current = true;
    void memberCode({ publicKey }).then((value) => {
      if (current) setCode(value);
    });
    return () => {
      current = false;
    };
  }, [publicKey]);

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 60_000);
    return () => window.clearInterval(timer);
  }, []);

  if (!session || !shared) return null;

  async function remove() {
    if (!session || !window.confirm(copy.deleteConfirm)) return;
    setDeleting(true);
    session.db.close();
    await deleteSharedProfile(session.profile.id).catch(() => undefined);
    lock();
    navigate('/', { replace: true });
  }

  const end = sharedProfileEnd(shared);
  const text =
    shared.status === 'revoked'
      ? copy.revoked(end ? formatIsoDate(end) : '')
      : shared.status === 'pending'
        ? copy.pending(code ?? '…')
        : receiving
          ? copy.receiving
          : shared.lastPulledAt
            ? copy.active(updatedWhen(shared.lastPulledAt, now))
            : copy.neverReceived;

  return (
    <div
      className={
        shared.status === 'active' ? 'shared-banner' : 'shared-banner shared-banner-attention'
      }
      role="status"
    >
      <span>{text}</span>
      {shared.status === 'revoked' && (
        <button
          type="button"
          className="action-secondary danger action-compact"
          disabled={deleting}
          onClick={() => void remove()}
        >
          {deleting ? copy.deleting : copy.deleteProfile}
        </button>
      )}
      {shared.status === 'pending' && (
        <button
          type="button"
          className="action-secondary action-compact"
          disabled={receiving}
          onClick={() => void runReceive(session, updateProfile)}
        >
          {t.familyShare.sendNow}
        </button>
      )}
    </div>
  );
}
