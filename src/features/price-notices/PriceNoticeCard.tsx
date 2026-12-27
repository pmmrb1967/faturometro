import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import { noticeForContract, withNotice } from '../../domain/price-notice';
import { t } from '../../i18n/pt-PT';
import { formatIsoDate } from '../../lib/dates';
import type { PriceNoticeDocument } from '../../parsers/price-notices';
import { useSession } from '../auth/session-context';
import { noticePrices } from './notice-view';

const copy = t.priceNotices;

/** A letter with new prices: shows those of the user's contracts and keeps them there. */
export function PriceNoticeCard({ document }: { document: PriceNoticeDocument }) {
  const { session } = useSession();
  const matches = useLiveQuery(async () => {
    if (!session) return undefined;
    const { repos } = session;
    const providers = await repos.providers.findBy('nif', document.issuerNif);
    const ids = new Set(providers.map((provider) => provider.id));
    return (await repos.contracts.list())
      .filter((contract) => contract.active && ids.has(contract.providerId))
      .flatMap((contract) => {
        const notice = noticeForContract(document.prices, contract);
        return notice ? [{ contract, notice }] : [];
      });
  }, [session, document]);
  const [excluded, setExcluded] = useState<ReadonlySet<string>>(new Set());
  const [saved, setSaved] = useState<string[]>();
  if (!session || !matches) return null;
  const chosen = matches.filter(({ contract }) => !excluded.has(contract.id));

  async function save() {
    if (!session) return;
    for (const { contract, notice } of chosen) {
      await session.repos.contracts.put({
        ...contract,
        priceNotices: withNotice(contract.priceNotices, notice),
      });
    }
    setSaved(chosen.map(({ contract }) => contract.label));
  }

  return (
    <article className="doc-card">
      <h3>{copy.cardTitle(formatIsoDate(document.prices.effectiveDate))}</h3>
      <p className="muted">{copy.notInvoice(document.issuerName)}</p>
      {saved ? (
        <p role="status" className="doc-saved">
          {copy.saved(saved.join(', '))}
        </p>
      ) : matches.length === 0 ? (
        <p>{copy.noContract(document.issuerName)}</p>
      ) : (
        <>
          {matches.map(({ contract, notice }) => (
            <label key={contract.id} className="direct-debit-check">
              <input
                type="checkbox"
                checked={!excluded.has(contract.id)}
                onChange={() =>
                  setExcluded((current) => {
                    const next = new Set(current);
                    if (!next.delete(contract.id)) next.add(contract.id);
                    return next;
                  })
                }
              />
              <span>
                {contract.label}
                <span className="field-hint">{noticePrices(notice, contract.sector)}</span>
              </span>
            </label>
          ))}
          <div className="ingest-actions">
            <button
              type="button"
              className="action-primary"
              disabled={chosen.length === 0}
              onClick={() => void save()}
            >
              {copy.save}
            </button>
          </div>
        </>
      )}
    </article>
  );
}
