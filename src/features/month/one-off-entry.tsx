import { useRef, useState, type ChangeEvent, type ReactNode } from 'react';
import { documentText, invoiceSource } from '../../ai/document';
import { useReadOnly } from '../share/read-only';
import type { InvoiceSource } from '../../ai/provider';
import { monthOf } from '../../domain/month';
import { productFromLines, storeFromText } from '../../domain/purchase-reading';
import { t } from '../../i18n/pt-PT';
import type { FoundQr } from '../../qr/scan';
import { today } from '../alerts/refresh';
import { AiExtractPanel } from '../ai/AiExtractPanel';
import { useSession } from '../auth/session-context';
import { canUseLiveCamera } from '../spending/camera';
import { LiveReceiptScanner } from '../spending/LiveReceiptScanner';
import { readReceipt, type TransactionDraft } from '../spending/receipt';
import { SpendingHelp } from '../spending/SpendingHelp';
import { TransactionForm, type PurchaseSuggestion } from '../spending/TransactionForm';
import { saveOneOff } from './one-off-save';
import { SectionHelp } from './SectionHelp';

const copy = t.spending;

function isPdf(file: File): boolean {
  return file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
}

/** The photo or PDF a purchase was read from: kept with its warranty, and what the AI may read. */
interface ReadFile {
  file: File;
  /** Undefined when it cannot be sent (protected PDF, image the AI does not read). */
  source: InvoiceSource | undefined;
  pdfPages: number;
}

/** Shown only in the month it is about, so it goes away with the arrows. */
type Notice = { text: string; month: string; problem?: boolean };

/** Camera and paper clip, for the buttons of the card that show only an icon. */
const ICONS = {
  scan: 'M2.5 5.5h2.2l1.3-2h4l1.3 2h2.2v8h-11zM8 11.5a2.3 2.3 0 1 0 0-4.6 2.3 2.3 0 0 0 0 4.6z',
  pickFile:
    'M10.5 4.5 5.4 9.6a1.6 1.6 0 0 0 2.3 2.3l5.4-5.4a3 3 0 0 0-4.3-4.3L3.4 7.6a4.4 4.4 0 0 0 6.2 6.2l4-4',
};

/** A plain function, not a component: this file exports a hook. */
function buttonIcon(path: string) {
  return (
    <svg viewBox="0 0 16 16" width="18" height="18" aria-hidden="true" focusable="false">
      <path
        d={path}
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/**
 * Adding a one-off expense: typed, or read from the QR code of a receipt.
 * The buttons can be in two places (the card at the top of "Este mês" and the
 * block of one-off expenses) and the file inputs live with the card, always
 * rendered, so that a tap opens the camera or the file picker at once (Safari
 * refuses it a render later). What is being added shows in the block (`panel`);
 * `onStart` opens it. Changing one is done in its line of the month.
 */
export function useOneOffEntry({
  month,
  onMonth,
  onStart,
}: {
  month: string;
  onMonth: (month: string) => void;
  /** Something is being added: the block opens and comes into view. */
  onStart: () => void;
}) {
  const { session } = useSession();
  const readOnly = useReadOnly();
  const [editing, setEditing] = useState<TransactionDraft | null>(null);
  /** The photo or PDF the purchase being added was read from. */
  const [readFile, setReadFile] = useState<ReadFile | null>(null);
  /** What the file says beyond its QR code (the store; with AI, the product too). */
  const [suggestion, setSuggestion] = useState<PurchaseSuggestion>({});
  const [reading, setReading] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [shownMonth, setShownMonth] = useState(month);
  if (month !== shownMonth) {
    setShownMonth(month);
    setEditing(null);
  }
  const photoInput = useRef<HTMLInputElement>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const repos = session?.repos;

  function newDraft(): TransactionDraft {
    const now = today();
    return {
      id: crypto.randomUUID(),
      date: monthOf(now) === month ? now : `${month}-01`,
      amountCents: 0,
      category: 'other',
      description: '',
      source: 'manual',
    };
  }

  function startNew() {
    onStart();
    setNotice(null);
    setReadFile(null);
    setSuggestion({});
    setEditing(newDraft());
  }

  function startScan() {
    setNotice(null);
    if (canUseLiveCamera()) setScanning(true);
    else photoInput.current?.click();
  }

  function scanByPhoto() {
    setScanning(false);
    photoInput.current?.click();
  }

  /** A photo from the camera, or a photo or PDF chosen from the device (kept for the warranty). */
  async function onFile(event: ChangeEvent<HTMLInputElement>, keep: boolean) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    let store = '';
    await showReceipt(
      async () => {
        // pdf.js and zxing are loaded only when a receipt is read.
        const { readImage, readPdf } = await import('../../pdf/browser');
        const bytes = new Uint8Array(await file.arrayBuffer());
        const pdf = isPdf(file);
        let pages: Awaited<ReturnType<typeof readPdf>>['pages'] = [];
        let qrs: FoundQr[];
        let protectedPdf = false;
        if (pdf) {
          try {
            ({ pages, qrs } = await readPdf(bytes));
          } catch {
            // A PDF with a password: kept, but neither read here nor sent.
            protectedPdf = true;
            qrs = [];
          }
        } else {
          qrs = await readImage(bytes, file.type);
        }
        if (keep) {
          store = storeFromText(documentText(pages));
          setReadFile({
            file,
            source: invoiceSource({
              pages,
              bytes,
              mime: file.type,
              fileKind: pdf ? 'pdf' : 'image',
              protectedPdf,
            }),
            pdfPages: Math.max(1, pages.length),
          });
          setSuggestion(store ? { seller: store } : {});
        }
        return qrs;
      },
      () => store,
    );
  }

  /** `store`: the store's name read from the file, once it was read. */
  async function showReceipt(read: () => Promise<FoundQr[]>, store: () => string = () => '') {
    if (!repos) return;
    onStart();
    setNotice(null);
    setReadFile(null);
    setSuggestion({});
    setEditing(null);
    setReading(true);
    const problem = (text: string) => setNotice({ text, month, problem: true });
    try {
      const outcome = await readReceipt(await read(), {
        findInvoiceIdByDocKey: async (docKey) =>
          (await repos.invoices.findBy('docKey', docKey))[0]?.id,
        getTransaction: (id) => repos.transactions.get(id),
        listTransactions: () => repos.transactions.list(),
        issuerName: async (nif) => (await repos.providers.findBy('nif', nif))[0]?.name,
      });
      if (outcome.kind === 'read') {
        setNotice({ text: copy.receipt.read, month });
        setEditing({
          ...outcome.draft,
          description: outcome.draft.description || store(),
        });
      } else if (outcome.kind === 'invoice') {
        problem(copy.receipt.invoice);
      } else if (outcome.kind === 'known') {
        problem(copy.receipt.known);
      } else {
        problem(copy.receipt.noQr);
        setEditing({ ...newDraft(), description: store() });
      }
    } catch {
      problem(copy.receipt.noQr);
      setEditing(newDraft());
    } finally {
      setReading(false);
    }
  }

  function pickFile() {
    setNotice(null);
    fileInput.current?.click();
  }

  /** The three ways to add one: on the card, the scan and the file as icons above the button. */
  const actions = (place: 'card' | 'block'): ReactNode =>
    readOnly ? null : place === 'card' ? (
      <>
        {/* The icons above, so that "+ Gasto" lines up with the other cards' buttons. */}
        <div className="month-card-icons">
          <button
            type="button"
            className="action-secondary action-compact"
            disabled={reading}
            aria-label={copy.scan}
            title={copy.scan}
            onClick={startScan}
          >
            {buttonIcon(ICONS.scan)}
          </button>
          <button
            type="button"
            className="action-secondary action-compact"
            disabled={reading}
            aria-label={copy.pickFile}
            title={copy.pickFile}
            onClick={pickFile}
          >
            {buttonIcon(ICONS.pickFile)}
          </button>
        </div>
        <button type="button" className="action-secondary action-compact" onClick={startNew}>
          {t.month.cards.addOneOff}
        </button>
      </>
    ) : (
      <div className="month-actions">
        <button type="button" className="action-primary" onClick={startNew}>
          {copy.add}
        </button>
        <button type="button" className="action-secondary" disabled={reading} onClick={startScan}>
          {copy.scan}
        </button>
        <button type="button" className="action-secondary" disabled={reading} onClick={pickFile}>
          {copy.pickFile}
        </button>
      </div>
    );

  /** Rendered once and always: the file inputs and the live scanner. */
  const inputs: ReactNode = readOnly ? null : (
    <>
      <input
        ref={photoInput}
        type="file"
        accept="image/*"
        capture="environment"
        hidden
        onChange={(event) => void onFile(event, false)}
      />
      <input
        ref={fileInput}
        type="file"
        accept="application/pdf,image/*"
        hidden
        onChange={(event) => void onFile(event, true)}
      />
      {scanning && (
        <LiveReceiptScanner
          onFound={(found) => {
            setScanning(false);
            void showReceipt(async () => found);
          }}
          onPhoto={scanByPhoto}
          onClose={() => setScanning(false)}
        />
      )}
    </>
  );

  /** In the block of one-off expenses: what is being read or added, then the month's list. */
  const panel = (children?: ReactNode): ReactNode => (
    <>
      {actions('block')}
      {reading && <p role="status">{copy.receipt.reading}</p>}
      {notice?.month === month && (
        <p role="status" className={notice.problem ? 'ingest-problem' : 'doc-saved'}>
          {notice.text}
        </p>
      )}
      {editing && readFile && !suggestion.product && (
        <AiExtractPanel
          source={readFile.source}
          pdfPages={readFile.pdfPages}
          intro={t.month.oneOff.aiIntro}
          unavailable={t.month.oneOff.aiOff}
          onResult={(parsed) => {
            const seller = parsed.providerName || parsed.extraction.issuerName?.value || '';
            const product = productFromLines(parsed.extraction.lines);
            setSuggestion((previous) => ({
              ...previous,
              ...(seller ? { seller } : {}),
              ...(product ? { product } : {}),
            }));
            setNotice({
              text: product ? t.month.oneOff.aiDone : t.month.oneOff.aiNothing,
              month,
              problem: !product,
            });
          }}
        />
      )}
      {editing && repos && (
        <TransactionForm
          key={editing.id}
          initial={editing}
          suggestion={suggestion}
          {...(readFile ? { file: readFile.file } : {})}
          onDone={async (draft, warranty) => {
            if (!draft) {
              setEditing(null);
              setReadFile(null);
              setSuggestion({});
              setNotice(null);
              return;
            }
            await saveOneOff(repos, draft, warranty, undefined);
            setEditing(null);
            setReadFile(null);
            setSuggestion({});
            // An old receipt is shown where it landed.
            setNotice({ text: copy.saved, month: monthOf(draft.date) });
            onMonth(monthOf(draft.date));
          }}
        />
      )}
      <SectionHelp>
        <p className="muted">{t.month.oneOff.intro}</p>
        <p className="muted">{copy.scanHint}</p>
      </SectionHelp>
      <SpendingHelp />
      {children}
    </>
  );

  return { actions, inputs, panel };
}
