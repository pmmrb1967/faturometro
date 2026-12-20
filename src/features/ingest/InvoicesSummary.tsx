import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import '../../components/summary-cards.css';
import { invoicesOverview } from '../../domain/overview';
import { t } from '../../i18n/pt-PT';
import { formatIsoDate } from '../../lib/dates';
import { formatCents } from '../../lib/money';
import { today } from '../alerts/refresh';
import { useSession } from '../auth/session-context';

const copy = t.overview.invoices;

/**
 * The top of "Faturas": how many invoices this year, the one added last and
 * the ones forecast for this month or the previous one that have not arrived
 * (listed on demand).
 */
export function InvoicesSummary() {
  const { session } = useSession();
  const [showMissing, setShowMissing] = useState(false);
  const data = useLiveQuery(async () => {
    if (!session) return null;
    const repos = session.repos;
    const [contracts, providers, invoices] = await Promise.all([
      repos.contracts.list(),
      repos.providers.list(),
      repos.invoices.list(),
    ]);
    return { contracts, providers, invoices };
  }, [session]);
  if (!data) return null;

  const date = today();
  const { yearCount, last, missing } = invoicesOverview(data.contracts, data.invoices, date);
  const providerName = (id: string | undefined) =>
    data.providers.find((provider) => provider.id === id)?.name ?? '';
  const contractName = (contractId: string) => {
    const contract = data.contracts.find((entry) => entry.id === contractId);
    return [providerName(contract?.providerId), contract?.label].filter(Boolean).join(' — ');
  };

  return (
    <div className="summary-cards" role="group" aria-label={copy.label}>
      <section className="summary-card">
        <span className="summary-card-label">{copy.year(date.slice(0, 4))}</span>
        <strong className="summary-card-value">{copy.count(yearCount)}</strong>
        <p className="summary-card-detail">{copy.yearHint}</p>
      </section>

      <section className="summary-card">
        <span className="summary-card-label">{copy.last}</span>
        <strong className="summary-card-value">
          {last ? providerName(last.providerId) || formatIsoDate(last.issueDate) : copy.lastNone}
        </strong>
        {last && (
          <p className="summary-card-detail">
            {copy.lastOn(formatIsoDate(last.createdAt.slice(0, 10)))}
          </p>
        )}
      </section>

      <section className={`summary-card${missing.length > 0 ? ' is-attention' : ''}`}>
        <span className="summary-card-label">{copy.missing}</span>
        <strong className="summary-card-value">
          {missing.length === 0 ? copy.missingNone : copy.count(missing.length)}
        </strong>
        <p className="summary-card-detail">
          {missing.length === 0 ? copy.missingNoneHint : copy.missingHint}
        </p>
        {missing.length > 0 && (
          <>
            {showMissing && (
              <ul>
                {missing.map((forecast) => (
                  <li key={`${forecast.contractId}-${forecast.issueDate}`}>
                    {copy.missingItem(
                      contractName(forecast.contractId),
                      formatIsoDate(forecast.issueDate),
                      formatCents(forecast.amountCents),
                    )}
                  </li>
                ))}
              </ul>
            )}
            <p className="summary-card-action">
              <button
                type="button"
                className="link-button"
                aria-expanded={showMissing}
                onClick={() => setShowMissing(!showMissing)}
              >
                {showMissing ? copy.hide : copy.show}
              </button>
            </p>
          </>
        )}
      </section>
    </div>
  );
}
