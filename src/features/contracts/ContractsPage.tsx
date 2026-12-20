import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import { Link } from 'react-router';
import { GroupBlock, GroupControls } from '../../components/GroupBlock';
import { useOpenGroups } from '../../components/group-state';
import { byGroup } from '../../domain/grouping';
import {
  linesByInvoiceId,
  socialTariffState,
  socialTariffSuggestions,
} from '../../domain/social-tariff';
import { t } from '../../i18n/pt-PT';
import { formatIsoDate } from '../../lib/dates';
import type { Invoice } from '../../domain/types';
import { formatCents } from '../../lib/money';
import { statementBills } from '../../domain/statements';
import { useSession } from '../auth/session-context';
import { WarrantiesView } from '../warranties/WarrantiesView';
import { CalendarExport } from './CalendarExport';
import { ContractsSummary } from './ContractsSummary';
import '../compare/compare.css';
import '../invoices/invoices.css';

/** Per-device choice: which blocks of the list are open. */
const OPEN_GROUPS_KEY = 'faturometro.contracts.openGroups';
/** Per-device choice: the tab the page opens on. */
const TAB_KEY = 'faturometro.contracts.tab';

type Tab = 'contracts' | 'warranties';

/** A link can ask for a tab (the warranty alert opens "Garantias"); otherwise, the last one. */
function firstTab(): Tab {
  const asked = new URLSearchParams(window.location.search).get('separador');
  if (asked === 'garantias') return 'warranties';
  if (asked === 'contratos') return 'contracts';
  try {
    return localStorage.getItem(TAB_KEY) === 'warranties' ? 'warranties' : 'contracts';
  } catch {
    return 'contracts';
  }
}

/** "Contratos": the contracts and, in their own tab, the warranties of purchases. */
export function ContractsPage() {
  const [tab, setTab] = useState<Tab>(firstTab);

  function choose(next: Tab) {
    setTab(next);
    try {
      localStorage.setItem(TAB_KEY, next);
    } catch {
      // Not remembered on this device; the choice still applies now.
    }
  }

  return (
    <>
      <h1>{t.warranties.pageTitle}</h1>
      <ContractsSummary onItems={() => choose('warranties')} />
      <div className="compare-tabs" role="tablist" aria-label={t.warranties.pageTitle}>
        {(['contracts', 'warranties'] as const).map((item) => (
          <button
            key={item}
            type="button"
            role="tab"
            aria-selected={tab === item}
            className="compare-tab"
            onClick={() => choose(item)}
          >
            {t.warranties.tabs[item]}
          </button>
        ))}
      </div>
      {tab === 'warranties' ? <WarrantiesView /> : <ContractList />}
    </>
  );
}

function ContractList() {
  const { session } = useSession();
  const groupsOpen = useOpenGroups(OPEN_GROUPS_KEY);
  const rows = useLiveQuery(async () => {
    if (!session) return null;
    const [contracts, providers, invoices, lines] = await Promise.all([
      session.repos.contracts.list(),
      session.repos.providers.list(),
      session.repos.invoices.list(),
      session.repos.invoiceLines.list(),
    ]);
    const linesByInvoice = linesByInvoiceId(lines);
    const linesOf = (invoice: Invoice) => linesByInvoice.get(invoice.id) ?? [];
    const providerById = new Map(providers.map((provider) => [provider.id, provider]));
    const withSocialTariff = new Set(
      contracts
        .filter(
          (contract) =>
            socialTariffState(
              contract,
              invoices.filter((invoice) => invoice.contractId === contract.id),
              linesOf,
            )?.state === 'active',
        )
        .map((contract) => contract.id),
    );
    const suggested = new Set(
      socialTariffSuggestions(contracts, withSocialTariff).map(({ contractId }) => contractId),
    );
    return (
      contracts
        .map((contract) => {
          const own = invoices
            .filter((invoice) => invoice.contractId === contract.id)
            .sort((a, b) => b.issueDate.localeCompare(a.issueDate));
          return {
            contract,
            provider: providerById.get(contract.providerId),
            count: own.length,
            // Tolls: the latest statement, all its invoices (one per issuer) added up.
            last: contract.usageBased ? statementBills(own).at(-1) : own[0],
            social:
              socialTariffState(contract, own, linesOf)?.state ??
              (suggested.has(contract.id) ? ('suggested' as const) : undefined),
          };
        })
        // Active contracts first, then by latest invoice.
        .sort(
          (a, b) =>
            Number(b.contract.active) - Number(a.contract.active) ||
            (b.last?.issueDate ?? '').localeCompare(a.last?.issueDate ?? ''),
        )
    );
  }, [session]);
  const groups = rows ? byGroup(rows, (row) => row.contract.sector) : [];

  return (
    <>
      {rows?.length === 0 && <p className="muted">{t.contracts.empty}</p>}
      {groups.length > 1 && (
        <GroupControls
          onAll={(open) =>
            groupsOpen.setAll(
              groups.map(({ group }) => group),
              open,
            )
          }
        />
      )}
      {groups.map(({ group, items }) => (
        <GroupBlock
          key={group}
          title={t.groups[group]}
          open={groupsOpen.isOpen(group)}
          onToggle={(open) => groupsOpen.setOpen(group, open)}
          summary={t.groups.contracts(items.length)}
        >
          <ul className="list">
            {items.map(({ contract, provider, count, last, social }) => (
              <li key={contract.id} className="list-item">
                <Link to={`/app/contratos/${contract.id}`} className="list-link">
                  {contract.label} — {provider?.name}
                </Link>
                <span className="amount">{last ? formatCents(last.totalCents) : '—'}</span>
                <span className="meta">
                  {t.sectors[contract.sector]} · {t.contracts.invoiceCount(count)}
                  {contract.endedAt &&
                    ` · ${t.contracts.switch.listEnded(formatIsoDate(contract.endedAt))}`}
                  {last && ` · ${t.contracts.lastInvoice} ${formatIsoDate(last.issueDate)}`}
                </span>
                {social && (
                  <span
                    className={`list-badge${social === 'lost' ? ' is-warning' : ''}${social === 'suggested' ? ' is-question' : ''}`}
                  >
                    {social === 'active'
                      ? t.contracts.socialBadge
                      : social === 'lost'
                        ? t.contracts.socialLostBadge
                        : t.socialTariff.badge}
                  </span>
                )}
              </li>
            ))}
          </ul>
        </GroupBlock>
      ))}
      {rows && rows.length > 0 && <CalendarExport />}
    </>
  );
}
