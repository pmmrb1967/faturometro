/**
 * Letters that announce new prices: not invoices (no fiscal QR code). They are
 * kept with the contract, to check the next invoices against.
 *
 * Layout studied on Repsol's "Atualização das Condições Contratuais" (2026):
 * one table by contracted power (electricity) and one by tier (natural gas).
 */
import type { AnnouncedPrices } from '../domain/price-notice';
import type { PageText, TextItem } from '../pdf/text';
import { NIF as REPSOL_NIF } from './repsol';
import { date, decimalString, findItem, normalize, quantity, rows } from './utils';

export interface PriceNoticeDocument {
  issuerName: string;
  issuerNif: string;
  prices: AnnouncedPrices;
}

const PRICE = /^\d+,\d{4,6}$/;
const POWER = /^\d{1,2},\d{2}$/;
const center = (item: TextItem) => item.x + item.width / 2;

function readRepsol(pages: readonly PageText[]): AnnouncedPrices | null {
  const text = normalize(pages.flatMap((page) => page.items.map((item) => item.str)).join(' '));
  const effectiveDate = date(/atualizado a partir de (\d{2}\/\d{2}\/\d{4})/.exec(text)?.[1]);
  const page = pages.find((candidate) => findItem(candidate, /^ELETRICIDADE$/));
  if (!effectiveDate || !page) return null;

  const gasTitle = findItem(page, /^GÁS NATURAL$/);
  const gasTop = gasTitle?.y ?? Infinity;
  const power: { kva: number; perDay: string }[] = [];
  const gas: NonNullable<AnnouncedPrices['gas']> = [];
  for (const row of rows(page)) {
    // Only numbers: the vertical text of the margin can fall on a table row.
    const cells = row.items
      .map((item) => normalize(item.str))
      .filter((cell) => /^[\d,]+$/.test(cell));
    if (row.y < gasTop) {
      const kva = quantity(cells.find((cell) => POWER.test(cell)) ?? '');
      const perDay = decimalString(cells.find((cell) => PRICE.test(cell)) ?? '');
      if (kva !== null && perDay) power.push({ kva, perDay });
    } else if (cells.length === 3 && /^[1-4]$/.test(cells[0] ?? '')) {
      const [perDay, perKwh] = cells
        .slice(1)
        .map((cell) => (PRICE.test(cell) ? decimalString(cell) : null));
      if (perDay && perKwh) gas.push({ escalao: Number(cells[0]), perDay, perKwh });
    }
  }

  // One energy price per column, vertically centred: found by its column heading.
  const under = (heading: RegExp): string | undefined => {
    const title = findItem(page, heading);
    const value =
      title &&
      page.items.find(
        (item) =>
          item.y > title.y &&
          item.y < gasTop &&
          PRICE.test(normalize(item.str)) &&
          Math.abs(center(item) - center(title)) <= 10,
      );
    return (value && decimalString(value.str)) ?? undefined;
  };
  const simple = under(/^SIMPLES$/);
  const offEmpty = under(/^FORA DE VAZIO$/);
  const empty = under(/^VAZIO$/);

  if (power.length === 0 && gas.length === 0) return null;
  return {
    effectiveDate,
    ...(power.length > 0
      ? {
          electricity: {
            power,
            energy: {
              ...(simple ? { simple } : {}),
              ...(offEmpty ? { off_empty: offEmpty } : {}),
              ...(empty ? { empty } : {}),
            },
          },
        }
      : {}),
    ...(gas.length > 0 ? { gas } : {}),
  };
}

/** A price letter of a known supplier; null otherwise. */
export function readPriceNotice(pages: readonly PageText[]): PriceNoticeDocument | null {
  const has = (pattern: RegExp) => pages.some((page) => findItem(page, pattern));
  if (!has(/^Repsol Portuguesa/) || !has(/^Atualização das Condições Contratuais$/)) return null;
  const prices = readRepsol(pages);
  return prices ? { issuerName: 'Repsol', issuerNif: REPSOL_NIF, prices } : null;
}
