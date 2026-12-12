/**
 * The words of the inventory: an item's warranty state as a sentence, and the
 * CSV file. Kept apart from the page so they can be tested.
 */
import { roomOf } from '../../domain/inventory';
import type { HouseholdItem } from '../../domain/types';
import { hasWarranty, warrantyStatus } from '../../domain/warranty';
import { t } from '../../i18n/pt-PT';
import { toCsv } from '../../lib/csv';
import { formatIsoDate } from '../../lib/dates';
import { centsToPtInput } from '../../lib/money';

const copy = t.inventory;
const items = t.warranties;

/** "Até 12-12-2029.", "Terminou a …", "Sem garantia registada", "Retirado a … (avariou)." */
export function warrantyText(item: HouseholdItem, today: string): string {
  if (item.retiredOn) {
    return items.retiredOn(
      formatIsoDate(item.retiredOn),
      item.retiredReason ? items.reasons[item.retiredReason] : undefined,
    );
  }
  if (!hasWarranty(item)) return items.states.none;
  const status = warrantyStatus(item, today);
  const end = formatIsoDate(status.endDate);
  return status.state === 'ended' ? items.endedOn(end) : items.until(end);
}

/** The group's heading: the room or category, or "Sem divisão"/"Sem categoria". */
export function groupTitle(key: string, groupBy: 'room' | 'category'): string {
  if (groupBy === 'room') return key || copy.noRoom;
  return key ? items.categories[key as keyof typeof items.categories] : copy.noCategory;
}

/** One line per item, in the order given, for a spreadsheet. */
export function inventoryCsv(list: readonly HouseholdItem[], today: string): string {
  const rows = list.map((item) => [
    roomOf(item),
    item.category ? items.categories[item.category] : '',
    item.product,
    item.brand ?? '',
    item.model ?? '',
    item.serialNumber ?? '',
    item.seller ?? '',
    item.purchaseDate ? formatIsoDate(item.purchaseDate) : '',
    item.priceCents !== undefined ? centsToPtInput(item.priceCents) : '',
    item.currentValueCents !== undefined ? centsToPtInput(item.currentValueCents) : '',
    warrantyText(item, today),
    String(item.photos?.length ?? 0),
    item.notes ?? '',
  ]);
  return toCsv([copy.csvHeaders, ...rows]);
}
