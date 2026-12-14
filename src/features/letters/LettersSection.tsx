import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router';
import { PRESCRIPTION_SOURCES } from '../../domain/prescription';
import type { Contract } from '../../domain/types';
import { t } from '../../i18n/pt-PT';
import { today } from '../alerts/refresh';
import { useSession } from '../auth/session-context';
import { buildLetter, letterKinds, loadLetterData, type LetterKind } from './letters';
import '../ingest/ingest.css';
import './letters.css';

const copy = t.contracts.letters;

/** Letter templates filled with the contract's data, without AI (CLAUDE.md rule 4). */
export function LettersSection({ contract }: { contract: Contract }) {
  const { session } = useSession();
  const [letter, setLetter] = useState<{ kind: LetterKind; subject: string; text: string }>();
  const [copied, setCopied] = useState(false);
  const [recipient, setRecipient] = useState('');
  const sectionRef = useRef<HTMLElement>(null);
  // An alert's link (`?carta=estimated_reading&fatura=…`) opens that letter once.
  const [searchParams] = useSearchParams();
  const linkedKind = searchParams.get('carta');
  const linkedInvoice = searchParams.get('fatura') ?? undefined;
  const openedFromLink = useRef(false);
  const scrollPending = useRef(false);

  async function open(kind: LetterKind, invoiceId?: string) {
    if (!session) return;
    const data = await loadLetterData(session.repos, contract, invoiceId);
    setLetter({ kind, ...buildLetter(kind, { ...data, recipient: recipient.trim() }, today()) });
    setCopied(false);
  }

  useEffect(() => {
    if (openedFromLink.current || !session || !linkedKind) return;
    const kind = letterKinds(contract).find((item) => item === linkedKind);
    if (!kind) return;
    openedFromLink.current = true;
    void loadLetterData(session.repos, contract, linkedInvoice).then((data) => {
      setLetter({ kind, ...buildLetter(kind, data, today()) });
      scrollPending.current = true;
    });
  }, [session, linkedKind, linkedInvoice, contract]);

  // The sections above load on their own and push this one down: scroll once they settle.
  useEffect(() => {
    if (!letter || !scrollPending.current) return;
    scrollPending.current = false;
    const timer = window.setTimeout(
      () => sectionRef.current?.scrollIntoView({ block: 'start' }),
      400,
    );
    return () => window.clearTimeout(timer);
  }, [letter]);

  if (!session) return null;

  /** The recipient's line in the header; whatever else the user edited stays. */
  function changeRecipient(next: string) {
    if (letter) {
      const before = recipient.trim() || copy.placeholders.provider;
      const after = next.trim() || copy.placeholders.provider;
      setLetter({ ...letter, text: letter.text.replace(`\n\n${before}\n`, `\n\n${after}\n`) });
    }
    setRecipient(next);
  }

  async function copyText() {
    if (!letter) return;
    await navigator.clipboard.writeText(letter.text);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2000);
  }

  const mailto = letter
    ? `mailto:?subject=${encodeURIComponent(letter.subject)}&body=${encodeURIComponent(letter.text)}`
    : undefined;

  return (
    <section ref={sectionRef} className="letters" aria-labelledby="letters-title">
      <h2 id="letters-title" className="section-title">
        {copy.title}
      </h2>
      <p className="muted">{copy.intro}</p>
      <div className="ingest-actions">
        {letterKinds(contract).map((kind) => (
          <button
            key={kind}
            type="button"
            className="action-secondary"
            aria-pressed={letter?.kind === kind}
            onClick={() => void open(kind)}
          >
            {copy.kinds[kind]}
          </button>
        ))}
      </div>
      {letter && (
        <div className="letter">
          {letter.kind === 'request_quote' && (
            <div className="letter-recipient">
              <label htmlFor="letter-recipient">{copy.recipient}</label>
              <input
                id="letter-recipient"
                type="text"
                value={recipient}
                aria-describedby="letter-recipient-hint"
                onChange={(event) => changeRecipient(event.target.value)}
              />
              <p id="letter-recipient-hint" className="muted">
                {copy.recipientHint}
              </p>
            </div>
          )}
          <label htmlFor="letter-text">{copy.textLabel}</label>
          <textarea
            id="letter-text"
            rows={18}
            value={letter.text}
            onChange={(event) => setLetter({ ...letter, text: event.target.value })}
          />
          <p className="muted">{copy.placeholdersNote}</p>
          {letter.kind === 'request_quote' && (
            <p className="muted">
              {copy.quoteNote}
              {contract.sector === 'insurance' && ` ${copy.quoteInsuranceNote}`}
            </p>
          )}
          {letter.kind === 'prescription' && PRESCRIPTION_SOURCES[contract.sector] && (
            <p className="letter-warning">
              {copy.prescriptionNote}{' '}
              <a
                href={PRESCRIPTION_SOURCES[contract.sector]}
                target="_blank"
                rel="noopener noreferrer"
              >
                {contract.sector === 'telecom' ? copy.regulators.telecom : copy.regulators.energy}
              </a>
            </p>
          )}
          <div className="ingest-actions">
            <button type="button" className="action-primary" onClick={() => void copyText()}>
              {copied ? copy.copied : copy.copy}
            </button>
            <a className="action-secondary" href={mailto}>
              {copy.email}
            </a>
          </div>
          <p className="muted">
            {copy.complaint}{' '}
            <a href={copy.complaintUrl} target="_blank" rel="noopener noreferrer">
              {copy.complaintLink}
            </a>
          </p>
        </div>
      )}
    </section>
  );
}
