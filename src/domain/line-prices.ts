/**
 * Unit prices of invoice lines: which one was in force, and when it changed.
 * A price that changes mid-invoice splits the charge into two lines; only their
 * dates (or, failing that, their order) say which price is the current one.
 */
import type { InvoiceLine, IsoDate } from './types';

export type PricedLine = Pick<
  InvoiceLine,
  | 'kind'
  | 'description'
  | 'amountCents'
  | 'quantity'
  | 'unit'
  | 'unitPrice'
  | 'period'
  | 'dateFrom'
  | 'dateTo'
  | 'position'
>;

type Priced = PricedLine & { unitPrice: string };
type Dated = Priced & { dateFrom: IsoDate; dateTo: IsoDate };

export interface PriceChange {
  before: string;
  after: string;
  /** First day of the new price, when the change falls inside an invoice with dated lines. */
  since?: IsoDate;
  /** The change was already on the previous invoice, which billed both prices. */
  duringPrevious?: true;
}

/** Same line on two invoices: kind, period and description without numbers or dates. */
export function lineKey(line: Pick<PricedLine, 'kind' | 'period' | 'description'>): string {
  const text = line.description
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    // Tiers ("1º escalão") stay apart; other numbers (dates, amounts) are dropped.
    .replace(/(\d+)\s*[ºª]/g, (_, n: string) => ` tier${'abcdefghij'[Number(n) % 10]} `)
    .replace(/[\d.,/%€:-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return `${line.kind}|${line.period ?? ''}|${text}`;
}

/**
 * The lines as printed. The database returns them by id (random); lines saved
 * without a position keep the order they come in.
 */
export function inInvoiceOrder<T extends Pick<InvoiceLine, 'position'>>(lines: readonly T[]): T[] {
  return [...lines].sort((a, b) => (a.position ?? 0) - (b.position ?? 0));
}

/** Lines with a price that count (corrections have negative quantities). */
function priced(lines: readonly PricedLine[]): Priced[] {
  return lines.filter(
    (line): line is Priced => line.unitPrice !== undefined && (line.quantity ?? 1) > 0,
  );
}

function allDated(lines: readonly Priced[]): lines is Dated[] {
  return lines.every((line) => line.dateFrom !== undefined && line.dateTo !== undefined);
}

const byDate = (a: Dated, b: Dated) =>
  a.dateTo.localeCompare(b.dateTo) || a.dateFrom.localeCompare(b.dateFrom);

const samePrice = (a: Priced, b: Priced) => Number(a.unitPrice) === Number(b.unitPrice);

/**
 * The line with the price in force at the end of the invoice. Undefined without
 * priced lines, or with several prices and no dates to tell them apart.
 */
export function lineInForce(lines: readonly PricedLine[]): PricedLine | undefined {
  const all = priced(lines);
  if (allDated(all)) return [...all].sort(byDate).at(-1);
  return all.every((line) => samePrice(line, all[0]!)) ? all.at(-1) : undefined;
}

/**
 * Compares the prices of the same charge on two invoices (lines in invoice
 * order). Null when either has no price; 'same' when nothing changed.
 */
export function comparePrices(
  previousLines: readonly PricedLine[],
  currentLines: readonly PricedLine[],
  options: { previousStart?: IsoDate; singlePrice?: boolean } = {},
): PriceChange | 'same' | null {
  const old = priced(previousLines);
  const now = priced(currentLines);
  if (old.length === 0 || now.length === 0) return null;

  if (allDated(old) && allDated(now)) {
    const oldByDate = [...old].sort(byDate);
    const before = oldByDate.at(-1)!;
    const nowByDate = [...now].sort(byDate);
    const after = nowByDate.at(-1)!;
    if (!samePrice(before, after)) {
      const start = nowByDate.find((line) => samePrice(line, after))!.dateFrom;
      const midInvoice = nowByDate.some((line) => line.dateTo < start);
      return {
        before: before.unitPrice,
        after: after.unitPrice,
        ...(midInvoice ? { since: start } : {}),
      };
    }
    // Same price at the end of both: did it change within the previous invoice?
    const start = oldByDate.find((line) => samePrice(line, after))!.dateFrom;
    const earlier = oldByDate.filter((line) => line.dateTo < start).at(-1);
    // Corrections of older periods bring back prices from before the invoice.
    const older = options.previousStart !== undefined && start <= options.previousStart;
    if (!earlier || older) return 'same';
    return {
      before: earlier.unitPrice,
      after: after.unitPrice,
      since: start,
      duringPrevious: true,
    };
  }

  // Without dates: what matters is which prices are new and which are gone.
  const added = now.filter((line) => !old.some((other) => samePrice(line, other)));
  const removed = old.filter((line) => !now.some((other) => samePrice(line, other)));
  if (added.length > 0) {
    return {
      before: (removed.at(-1) ?? old.at(-1)!).unitPrice,
      after: added.at(-1)!.unitPrice,
    };
  }
  if (removed.length > 0 && options.singlePrice) {
    return {
      before: removed.at(-1)!.unitPrice,
      after: now.at(-1)!.unitPrice,
      duringPrevious: true,
    };
  }
  return 'same';
}
