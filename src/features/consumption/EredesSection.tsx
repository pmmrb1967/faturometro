import { useLiveQuery } from 'dexie-react-hooks';
import { useRef, useState, type ChangeEvent } from 'react';
import { useReadOnly } from '../share/read-only';
import {
  buildProfile,
  PROFILE_MIN_DAYS,
  profileSummary,
  sameSupplyPoint,
} from '../../domain/consumption-profile';
import { checkInvoices, periods2027Notice } from '../../domain/eredes-check';
import type { Contract } from '../../domain/types';
import { t } from '../../i18n/pt-PT';
import { formatIsoDate } from '../../lib/dates';
import { today } from '../alerts/refresh';
import { useSession } from '../auth/session-context';
import { parseEredesXlsx, type EredesError } from './eredes';
import './eredes.css';

const copy = t.contracts.eredes;
const kwh = new Intl.NumberFormat('pt-PT', { maximumFractionDigits: 0 });
const percent = new Intl.NumberFormat('pt-PT', { maximumFractionDigits: 1 });
const signedKwh = new Intl.NumberFormat('pt-PT', {
  maximumFractionDigits: 0,
  signDisplay: 'exceptZero',
});

function errorText(error: EredesError, row = 0): string {
  const text = copy.errors[error];
  return typeof text === 'function' ? text(row) : text;
}

/**
 * Electricity contract → the 15-minute export of the E-Redes Balcão Digital:
 * how to get it, import (read on the device, kept as daily sums) and removal.
 */
export function EredesSection({ contract }: { contract: Contract }) {
  const { session } = useSession();
  const readOnly = useReadOnly();
  const fileInput = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ text: string; problem: boolean } | null>(null);
  const profile = useLiveQuery(async () => {
    if (!session || !contract.supplyPointId) return null;
    const profiles = await session.repos.consumptionProfiles.list();
    return profiles.find((item) => sameSupplyPoint(item.supplyPointId, contract.supplyPointId));
  }, [session, contract.supplyPointId]);
  const checks = useLiveQuery(async () => {
    if (!session || !profile) return [];
    const invoices = await session.repos.invoices.findBy('contractId', contract.id);
    const readings = await session.repos.readings.findBy('contractId', contract.id);
    const lines = (
      await Promise.all(
        invoices.map((invoice) => session.repos.invoiceLines.findBy('invoiceId', invoice.id)),
      )
    ).flat();
    return checkInvoices(invoices, readings, lines, profile);
  }, [session, profile, contract.id]);
  if (!session) return null;
  const notice = periods2027Notice(contract, profile ?? undefined, today());
  // Read only: what was imported and the 2027 notice, if any; no import.
  if (readOnly && !profile && !notice) return null;
  const { repos } = session;

  async function importFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setBusy(true);
    setMessage({ text: copy.reading, problem: false });
    try {
      const result = parseEredesXlsx(new Uint8Array(await file.arrayBuffer()));
      if (!result.ok) {
        setMessage({ text: errorText(result.error, result.row), problem: true });
        return;
      }
      if (
        contract.supplyPointId &&
        !sameSupplyPoint(result.supplyPointId, contract.supplyPointId)
      ) {
        setMessage({ text: copy.errors.otherSupplyPoint(result.supplyPointId), problem: true });
        return;
      }
      const existing = (await repos.consumptionProfiles.list()).find((item) =>
        sameSupplyPoint(item.supplyPointId, result.supplyPointId),
      );
      await repos.consumptionProfiles.put({
        id: existing?.id ?? crypto.randomUUID(),
        ...buildProfile(result.supplyPointId, result.quarters, result.missing),
        importedAt: new Date().toISOString(),
      });
      if (!contract.supplyPointId) {
        await repos.contracts.put({ ...contract, supplyPointId: result.supplyPointId });
      }
      setMessage({ text: copy.imported, problem: false });
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    if (!profile || !window.confirm(copy.removeConfirm)) return;
    await repos.consumptionProfiles.remove(profile.id);
    setMessage({ text: copy.removed, problem: false });
  }

  const summary = profile ? profileSummary(profile, today()) : null;
  return (
    <section className="eredes-card" aria-labelledby="eredes-title">
      <h2 id="eredes-title" className="section-title">
        {copy.title}
      </h2>
      {profile && summary ? (
        <>
          <p>
            <strong>
              {copy.stored(formatIsoDate(profile.dateFrom), formatIsoDate(profile.dateTo))}
            </strong>
          </p>
          <p>{copy.storedDetail(kwh.format(summary.kwh), summary.days)}</p>
          <p>
            {copy.emptyShare(
              percent.format(summary.emptyShare['pre-2027'] * 100),
              percent.format(summary.emptyShare['2027'] * 100),
            )}
          </p>
          {summary.estimatedShare > 0 && (
            <p className="muted">{copy.estimated(percent.format(summary.estimatedShare * 100))}</p>
          )}
          {summary.daysInLastYear >= PROFILE_MIN_DAYS ? (
            <p className="muted">{copy.used}</p>
          ) : (
            <p className="ingest-problem">{copy.stale(summary.daysInLastYear)}</p>
          )}
        </>
      ) : (
        <>
          <p>{copy.intro}</p>
          <h3>{copy.stepsTitle}</h3>
          <ol className="eredes-steps">
            {copy.steps.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>
        </>
      )}
      {checks && checks.length > 0 && (
        <>
          <h3>{copy.invoicesTitle}</h3>
          <div className="eredes-scroll">
            <table className="eredes-table">
              <thead>
                <tr>
                  <th scope="col">{copy.columns.period}</th>
                  <th scope="col">{copy.columns.billed}</th>
                  <th scope="col">{copy.columns.eredes}</th>
                  <th scope="col">{copy.columns.difference}</th>
                </tr>
              </thead>
              <tbody>
                {checks.map((check) => (
                  <tr key={check.invoiceId}>
                    <th scope="row">
                      {formatIsoDate(check.periodStart)} – {formatIsoDate(check.periodEnd)}
                      {check.estimated && <span className="muted">{copy.estimatedMark}</span>}
                      {check.overbilled && (
                        <span className="ingest-problem">{copy.overbilled}</span>
                      )}
                      {check.underbilled && (
                        <span className="muted">
                          {copy.catchUp(kwh.format(Math.abs(check.differenceKwh)))}
                        </span>
                      )}
                    </th>
                    <td>{kwh.format(check.billedKwh)} kWh</td>
                    <td>{kwh.format(check.eredesKwh)} kWh</td>
                    <td>{signedKwh.format(check.differenceKwh)} kWh</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="muted">{copy.invoicesNote}</p>
        </>
      )}
      {notice && (
        <>
          <h3>{copy.periods2027Title}</h3>
          <p>
            {notice.cycleType === 'weekly' ? copy.periods2027Weekly : copy.periods2027Daily}
            {notice.tri &&
              ` ${notice.cycleType === 'weekly' ? copy.periods2027PeakWeekly : copy.periods2027PeakDaily}`}
          </p>
          {notice.kwhLeavingEmpty !== undefined && (
            <p>{copy.periods2027Kwh(kwh.format(notice.kwhLeavingEmpty))}</p>
          )}
        </>
      )}
      {!readOnly && (
        <>
          <p className="muted">{profile ? copy.replaceHint : copy.privacy}</p>

          <input
            ref={fileInput}
            type="file"
            accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
            hidden
            onChange={(event) => void importFile(event)}
          />
          <div className="ingest-actions">
            <button
              type="button"
              className={profile ? 'action-secondary' : 'action-primary'}
              disabled={busy}
              onClick={() => fileInput.current?.click()}
            >
              {profile ? copy.chooseAgain : copy.choose}
            </button>
            {profile && (
              <button
                type="button"
                className="action-secondary"
                disabled={busy}
                onClick={() => void remove()}
              >
                {copy.remove}
              </button>
            )}
          </div>
        </>
      )}
      {message && (
        <p className={message.problem ? 'ingest-problem' : 'doc-saved'} role="status">
          {message.text}
        </p>
      )}
    </section>
  );
}
