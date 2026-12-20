import { useLiveQuery } from 'dexie-react-hooks';
import { Link } from 'react-router';
import '../../components/summary-cards.css';
import { contractsOverview } from '../../domain/overview';
import { t } from '../../i18n/pt-PT';
import { formatIsoDate } from '../../lib/dates';
import { formatCents } from '../../lib/money';
import { today } from '../alerts/refresh';
import { useSession } from '../auth/session-context';

const copy = t.overview.contracts;

/**
 * The top of "Contratos": the active contracts and what the invoices cost a
 * month, the loyalty that ends first and the warranty that ends first. Above
 * the tabs, the same in both.
 */
export function ContractsSummary({ onItems }: { onItems: () => void }) {
  const { session } = useSession();
  const data = useLiveQuery(async () => {
    if (!session) return null;
    const repos = session.repos;
    const [contracts, providers, invoices, items] = await Promise.all([
      repos.contracts.list(),
      repos.providers.list(),
      repos.invoices.list(),
      repos.warranties.list(),
    ]);
    return { contracts, providers, invoices, items };
  }, [session]);
  if (!data) return null;

  const date = today();
  const { activeCount, monthlyCents, loyalty, warranty } = contractsOverview(
    data.contracts,
    data.invoices,
    data.items,
    date,
  );
  const ends = (endDate: string, days: number) =>
    copy.ends(formatIsoDate(endDate), t.overview.remaining(days));
  const loyaltyContract =
    loyalty.kind === 'next'
      ? data.contracts.find((contract) => contract.id === loyalty.contractId)
      : undefined;
  const loyaltyName = loyaltyContract
    ? [
        data.providers.find((provider) => provider.id === loyaltyContract.providerId)?.name,
        loyaltyContract.label,
      ]
        .filter(Boolean)
        .join(' — ')
    : '';

  return (
    <div className="summary-cards" role="group" aria-label={copy.label}>
      <section className="summary-card">
        <span className="summary-card-label">{copy.active}</span>
        <strong className="summary-card-value">{copy.activeCount(activeCount)}</strong>
        <p className="summary-card-detail">
          {monthlyCents === null ? copy.noInvoices : copy.monthly(formatCents(monthlyCents))}
        </p>
      </section>

      <section className="summary-card">
        <span className="summary-card-label">{copy.loyalty}</span>
        {loyalty.kind === 'next' ? (
          <>
            <strong className="summary-card-value">{loyaltyName}</strong>
            <p className="summary-card-detail">{ends(loyalty.endDate, loyalty.days)}</p>
            <p className="summary-card-action">
              <Link to={`/app/contratos/${loyalty.contractId}`}>{copy.seeContract}</Link>
            </p>
          </>
        ) : (
          <>
            <strong className="summary-card-value">
              {loyalty.kind === 'ended' ? copy.loyaltyEnded : copy.loyaltyNone}
            </strong>
            <p className="summary-card-detail">
              {loyalty.kind === 'ended' ? copy.loyaltyEndedHint : copy.loyaltyNoneHint}
            </p>
          </>
        )}
      </section>

      <section className="summary-card">
        <span className="summary-card-label">{copy.warranty}</span>
        <strong className="summary-card-value">
          {warranty ? warranty.product : copy.warrantyNone}
        </strong>
        <p className="summary-card-detail">
          {warranty ? ends(warranty.endDate, warranty.days) : copy.warrantyNoneHint}
        </p>
        <p className="summary-card-action">
          <button type="button" className="link-button" onClick={onItems}>
            {copy.seeItems}
          </button>
        </p>
      </section>
    </div>
  );
}
