import { Link, useLocation } from 'react-router';
import { t } from '../../i18n/pt-PT';
import { SHARE_ANCHOR } from './anchor';
import { useShareStatus } from './share-store';

const copy = t.familyShare;

/** Someone asked to see the shared data: the owner approves in Definições, after the code. */
export function ShareBanner() {
  const { pathname } = useLocation();
  const { requests } = useShareStatus();
  if (!requests || pathname === '/app/definicoes') return null;
  return (
    <div className="update-banner backup-banner" role="status">
      <span>{copy.banner(requests)}</span>
      <Link to={`/app/definicoes#${SHARE_ANCHOR}`} className="action-secondary action-compact">
        {copy.bannerAction}
      </Link>
    </div>
  );
}
