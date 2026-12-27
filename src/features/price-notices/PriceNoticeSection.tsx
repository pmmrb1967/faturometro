import { useLiveQuery } from 'dexie-react-hooks';
import { checkNotice, invoiceUnderNotice } from '../../domain/price-notice';
import type { Contract, Invoice } from '../../domain/types';
import { t } from '../../i18n/pt-PT';
import { formatIsoDate } from '../../lib/dates';
import { useSession } from '../auth/session-context';
import { useReadOnly } from '../share/read-only';
import { checkText, noticePrices } from './notice-view';

const copy = t.priceNotices;

/** The latest prices the supplier announced, checked against the last invoice under them. */
export function PriceNoticeSection({
  contract,
  invoices,
}: {
  contract: Contract;
  invoices: Invoice[];
}) {
  const { session } = useSession();
  const readOnly = useReadOnly();
  const notices = contract.priceNotices ?? [];
  const latest = notices.at(-1);
  const invoice = latest && invoiceUnderNotice(latest, notices, invoices);
  const lines = useLiveQuery(
    async () =>
      session && invoice ? session.repos.invoiceLines.findBy('invoiceId', invoice.id) : [],
    [session, invoice?.id],
  );
  if (!session || !latest || !lines) return null;
  const items = invoice ? checkNotice(latest, lines) : [];
  const differs = items.some(
    (item) => item.billed !== undefined && Number(item.billed) !== Number(item.announced),
  );

  async function remove() {
    if (!session || !latest) return;
    const next = { ...contract };
    const rest = notices.filter((notice) => notice !== latest);
    if (rest.length > 0) next.priceNotices = rest;
    else delete next.priceNotices;
    await session.repos.contracts.put(next);
  }

  return (
    <section aria-labelledby="price-notice-title">
      <h2 id="price-notice-title" className="section-title">
        {copy.sectionTitle}
      </h2>
      <p className="muted">{copy.since(formatIsoDate(latest.effectiveDate))}</p>
      {invoice ? (
        <>
          <p>{copy.checked(formatIsoDate(invoice.issueDate))}</p>
          <ul>
            {items.map((item) => (
              <li key={item.what}>{checkText(item, contract.sector)}</li>
            ))}
          </ul>
          {differs && <p className="muted">{copy.networkNote}</p>}
        </>
      ) : (
        <>
          <p>{noticePrices(latest, contract.sector)}</p>
          <p className="muted">{copy.waiting}</p>
        </>
      )}
      {!readOnly && (
        <button
          type="button"
          className="action-secondary action-compact"
          onClick={() => void remove()}
        >
          {copy.remove}
        </button>
      )}
    </section>
  );
}
