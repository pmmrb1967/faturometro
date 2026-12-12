import type { Repositories } from '../../db/repositories';
import type { HouseholdItem, ItemCategory, RetiredReason, Warranty } from '../../domain/types';
import { WARRANTY_MONTHS } from '../../domain/warranty';
import { sha256Hex } from '../../lib/crypto';
import { refreshAlerts } from '../alerts/refresh';
import { releaseDocuments } from '../documents/release';

export type WarrantyTerm = 'new' | 'usedAgreed' | 'other';

/** What the warranty fields hold while the user writes. */
export interface WarrantyFieldsValue {
  product: string;
  seller: string;
  deliveryDate: string;
  term: WarrantyTerm;
  /** Months typed for "Outro prazo". */
  otherMonths: string;
  notes: string;
  /** A new invoice or receipt (replaces the one kept, if any). */
  file: File | null;
}

export type WarrantyFieldErrors = Partial<
  Record<'product' | 'deliveryDate' | 'otherMonths' | 'file', string>
>;

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const MAX_MONTHS = 600;

export function emptyWarrantyFields(
  product: string,
  deliveryDate: string,
  existing?: Warranty,
): WarrantyFieldsValue {
  if (!existing) {
    return {
      product,
      seller: '',
      deliveryDate,
      term: 'new',
      otherMonths: '',
      notes: '',
      file: null,
    };
  }
  const term: WarrantyTerm =
    existing.months === WARRANTY_MONTHS.new
      ? 'new'
      : existing.months === WARRANTY_MONTHS.usedAgreed
        ? 'usedAgreed'
        : 'other';
  return {
    product: existing.product,
    seller: existing.seller ?? '',
    deliveryDate: existing.deliveryDate ?? existing.purchaseDate ?? deliveryDate,
    term,
    otherMonths: term === 'other' ? String(existing.months) : '',
    notes: existing.notes ?? '',
    file: null,
  };
}

/** Months of the chosen term, or null when "Outro prazo" is not a whole number in range. */
export function termMonths(
  value: Pick<WarrantyFieldsValue, 'term' | 'otherMonths'>,
): number | null {
  if (value.term !== 'other') return WARRANTY_MONTHS[value.term];
  const months = Number(value.otherMonths.trim());
  return Number.isInteger(months) && months >= 1 && months <= MAX_MONTHS ? months : null;
}

export function validateWarrantyFields(
  value: WarrantyFieldsValue,
  purchaseDate: string,
  messages: {
    product: string;
    date: string;
    deliveryBefore: string;
    months: string;
  },
): WarrantyFieldErrors {
  const errors: WarrantyFieldErrors = {};
  if (!value.product.trim()) errors.product = messages.product;
  if (!DATE.test(value.deliveryDate)) errors.deliveryDate = messages.date;
  else if (DATE.test(purchaseDate) && value.deliveryDate < purchaseDate) {
    errors.deliveryDate = messages.deliveryBefore;
  }
  if (termMonths(value) === null) errors.otherMonths = messages.months;
  return errors;
}

/** What the item form says about the item itself (all optional but the name). */
export interface ItemDetails {
  product: string;
  category?: ItemCategory;
  brand?: string;
  model?: string;
  serialNumber?: string;
  room?: string;
  seller?: string;
  purchaseDate?: string;
  priceCents?: number;
  currentValueCents?: number;
  notes?: string;
}

/** Fields the item form owns: everything else of the stored item is kept as it was. */
const DETAIL_KEYS = [
  'product',
  'category',
  'brand',
  'model',
  'serialNumber',
  'room',
  'seller',
  'purchaseDate',
  'priceCents',
  'currentValueCents',
  'notes',
  'deliveryDate',
  'months',
] as const satisfies readonly (keyof HouseholdItem)[];

/** Drops empty text and keys whose value is undefined. */
function compact(details: ItemDetails): ItemDetails {
  const result: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(details)) {
    if (value === undefined) continue;
    if (typeof value === 'string') {
      const trimmed = value.trim();
      if (trimmed) result[key] = trimmed;
    } else result[key] = value;
  }
  return result as unknown as ItemDetails;
}

/**
 * Stores a household item (and its new invoice or receipt, encrypted like the
 * originals of the invoices), then refreshes the alerts. `warranty` null: no
 * warranty recorded. What the form does not own (photos, retirement, the
 * purchase it came from) is kept as it was.
 */
export async function saveItem(
  repos: Repositories,
  input: {
    existing?: HouseholdItem;
    details: ItemDetails;
    warranty: { deliveryDate: string; months: number } | null;
    file?: File | null;
    transactionId?: string;
  },
): Promise<HouseholdItem> {
  const { existing } = input;
  let fileHash = existing?.fileHash;
  if (input.file) {
    const bytes = new Uint8Array(await input.file.arrayBuffer());
    fileHash = await sha256Hex(bytes);
    await repos.documents.put({
      fileHash,
      mime: input.file.type || 'application/octet-stream',
      bytes,
    });
  }
  const kept: Partial<HouseholdItem> = { ...existing };
  for (const key of DETAIL_KEYS) delete kept[key];
  delete kept.updatedAt;
  const details = compact(input.details);
  const transactionId = input.transactionId ?? existing?.transactionId;
  const saved = await repos.warranties.put({
    ...kept,
    id: existing?.id ?? crypto.randomUUID(),
    ...details,
    ...(details.priceCents !== undefined && details.priceCents <= 0
      ? { priceCents: undefined }
      : {}),
    ...(input.warranty ?? {}),
    ...(fileHash ? { fileHash } : {}),
    ...(transactionId ? { transactionId } : {}),
    createdAt: existing?.createdAt ?? new Date().toISOString(),
  } as HouseholdItem);
  // A new invoice or receipt replaced the one kept: that one goes if nothing else uses it.
  if (existing?.fileHash && existing.fileHash !== fileHash) {
    await releaseDocuments(repos, [existing.fileHash]);
  }
  await refreshAlerts(repos);
  return saved;
}

/** The fields of a stored item the purchase form does not show, to keep them. */
function detailsOf(existing: HouseholdItem | undefined): Omit<ItemDetails, 'product'> {
  if (!existing) return {};
  const { category, brand, model, serialNumber, room, currentValueCents } = existing;
  return { category, brand, model, serialNumber, room, currentValueCents };
}

/**
 * Stores the warranty chosen in the purchase form ("Este mês"): the item with
 * the purchase's day and amount; its other details (brand, room…) stay.
 */
export async function saveWarranty(
  repos: Repositories,
  input: {
    existing?: Warranty;
    value: WarrantyFieldsValue;
    purchaseDate: string;
    priceCents?: number;
    transactionId?: string;
  },
): Promise<Warranty> {
  const { existing, value } = input;
  return saveItem(repos, {
    ...(existing ? { existing } : {}),
    details: {
      ...detailsOf(existing),
      product: value.product,
      seller: value.seller,
      purchaseDate: input.purchaseDate,
      ...(input.priceCents !== undefined ? { priceCents: input.priceCents } : {}),
      notes: value.notes,
    },
    warranty: {
      deliveryDate: value.deliveryDate,
      months: termMonths(value) ?? WARRANTY_MONTHS.new,
    },
    file: value.file,
    ...(input.transactionId ? { transactionId: input.transactionId } : {}),
  });
}

/** No longer in use (broken, sold, given away): kept, out of the alerts. */
export async function retireItem(
  repos: Repositories,
  item: HouseholdItem,
  retiredOn: string,
  retiredReason: RetiredReason,
): Promise<void> {
  await repos.warranties.put({ ...item, retiredOn, retiredReason });
  await refreshAlerts(repos);
}

/** Back in use. */
export async function restoreItem(repos: Repositories, item: HouseholdItem): Promise<void> {
  const restored = { ...item };
  delete restored.retiredOn;
  delete restored.retiredReason;
  await repos.warranties.put(restored);
  await refreshAlerts(repos);
}

/** Deletes an item, and its invoice and photos when nothing else uses them. */
export async function removeWarranty(repos: Repositories, id: string): Promise<void> {
  const item = await repos.warranties.get(id);
  await repos.warranties.remove(id);
  if (item) {
    await releaseDocuments(repos, [item.fileHash, ...(item.photos ?? []).map((p) => p.fileHash)]);
  }
  await refreshAlerts(repos);
}
