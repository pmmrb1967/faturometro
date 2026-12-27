import type { AnnouncedRise, NoticeCheckItem } from '../../domain/price-notice';
import type { PriceNotice, Sector } from '../../domain/types';
import { t } from '../../i18n/pt-PT';
import { formatIsoDate } from '../../lib/dates';
import { formatCents } from '../../lib/money';
import { unitPrice } from '../contracts/audit-view';

const copy = t.priceNotices;

function name(what: NoticeCheckItem['what'], sector: Sector): string {
  if (what === 'fixed') return sector === 'gas' ? copy.items.fixedGas : copy.items.power;
  return copy.items[what];
}

/** Without the zeros that only come from adding up ("0.603600" → "0.6036"). */
const trim = (value: string) => value.replace(/(\.\d{4}\d*?)0+$/, '$1');

const price = (what: NoticeCheckItem['what'], value: string) =>
  unitPrice(trim(value), what === 'fixed' ? 'day' : 'kWh');

/** "Potência: 0,5986 €/dia · Energia: 0,193650 €/kWh". */
export function noticePrices(notice: PriceNotice, sector: Sector): string {
  const parts: string[] = [];
  if (notice.fixedPerDay)
    parts.push(`${name('fixed', sector)}: ${price('fixed', notice.fixedPerDay)}`);
  for (const what of ['simple', 'off_empty', 'empty'] as const) {
    const value = notice.energy[what];
    if (value) parts.push(`${name(what, sector)}: ${price(what, value)}`);
  }
  return parts.join(' · ');
}

/** What to say below an audit whose price rises were announced by letter. */
export function announcedText(rise: AnnouncedRise, sector: Sector): string {
  const names = rise.above.map((what) => name(what, sector)).join(', ');
  return [
    copy.announced(formatIsoDate(rise.effectiveDate)),
    ...(names ? [copy.aboveAnnounced(names)] : []),
    ...(rise.others ? [copy.checkOthers] : []),
  ].join(' ');
}

/** One sentence per price: what was announced and what the invoice charges. */
export function checkText(item: NoticeCheckItem, sector: Sector): string {
  const label = name(item.what, sector);
  const announced = price(item.what, item.announced);
  if (item.billed === undefined) return copy.unknown(label, announced);
  const billed = price(item.what, item.billed);
  const difference = Number(item.billed) - Number(item.announced);
  if (Math.abs(difference) < 0.000001) return copy.same(label, announced);
  const cents = Math.abs(item.differenceCents ?? 0);
  return copy.different(
    label,
    announced,
    billed,
    difference > 0,
    cents > 0 ? formatCents(cents) : undefined,
  );
}
