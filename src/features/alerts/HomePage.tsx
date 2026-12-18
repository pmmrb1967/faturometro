import { useState } from 'react';
import { Link } from 'react-router';
import { t } from '../../i18n/pt-PT';
import { formatIsoDate } from '../../lib/dates';
import { isDemo, isGuest } from '../../db/profiles';
import { useSession } from '../auth/session-context';
import { useBackupStatus } from '../backup/use-backup-status';
import { AlertsPanel } from '../home/AlertsPanel';
import { AlertsStrip } from '../home/AlertsStrip';
import { HomeCards } from '../home/HomeCards';
import { HomeListsProvider } from '../home/HomeListsProvider';
import { useStripItems } from '../home/use-strip-items';
import { HouseholdSection } from '../household/HouseholdSection';
import { GuestHomeNotice } from './GuestHomeNotice';
import '../home/home.css';
import './alerts.css';

/**
 * Início on one screen: the alerts strip (opens every alert), the summary
 * cards, and below them the household detail with its periods and choices.
 */
export function HomePage() {
  const { session } = useSession();
  const items = useStripItems();
  const backup = useBackupStatus();
  const [panelOpen, setPanelOpen] = useState(false);

  if (!session) return null;
  return (
    <div className="home-page">
      {/* The menu already says where you are; screen readers still get the page title. */}
      <h1 className="visually-hidden">{t.nav.home}</h1>
      {isGuest(session.profile) && !isDemo(session.profile) && <GuestHomeNotice />}
      {items && <AlertsStrip items={items} onOpen={() => setPanelOpen(true)} />}
      <AlertsPanel
        open={panelOpen}
        items={items ?? []}
        {...(backup?.kind === 'recent' && {
          footer: t.alerts.backup.recent(formatIsoDate(backup.lastBackupAt)),
        })}
        onClose={() => setPanelOpen(false)}
      />
      <HomeListsProvider>
        <HomeCards />
        <HouseholdSection />
      </HomeListsProvider>
      {/* Phones: the year card leaves it out to fit the first screen. */}
      <p className="home-social-tariff">
        <Link to="/app/tarifa-social">{t.socialTariff.homeLink}</Link>
      </p>
    </div>
  );
}
