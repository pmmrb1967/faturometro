import { useState, type FormEvent, type ReactNode } from 'react';
import { Link } from 'react-router';
import { useReadOnly } from '../share/read-only';
import { Field, SelectField } from '../../components/Field';
import type { DocumentSyncState } from '../../db/schema';
import {
  filterCounts,
  ITEM_CATEGORIES,
  ITEM_FILTERS,
  matchesFilter,
  RETIRED_REASONS,
  roomSuggestions,
  warrantyLikely,
  type ItemFilter,
} from '../../domain/household-items';
import type { HouseholdItem, ItemCategory, RetiredReason } from '../../domain/types';
import {
  hasWarranty,
  WARRANTY_MONTHS,
  warrantyMilestones,
  warrantyStatus,
  warrantyTerm,
} from '../../domain/warranty';
import { t } from '../../i18n/pt-PT';
import { formatIsoDate } from '../../lib/dates';
import { centsToPtInput, formatCents, parsePtAmount } from '../../lib/money';
import { today } from '../alerts/refresh';
import { useSession } from '../auth/session-context';
import { OriginalButton } from '../invoices/OriginalButton';
import '../invoices/invoices.css';
import '../month/month.css';
import './warranties.css';
import {
  emptyWarrantyFields,
  removeWarranty,
  restoreItem,
  retireItem,
  saveItem,
  termMonths,
  validateWarrantyFields,
  type WarrantyFieldErrors,
} from './save';
import { ItemPhotos, PendingPhotos } from './ItemPhotos';
import { addPhotos, type PreparedPhoto } from './photos';
import { useWarranties } from './use-warranties';
import { WarrantyTermFields } from './WarrantyFields';

const copy = t.warranties;
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const LAW_URL = 'https://diariodarepublica.pt/dr/detalhe/decreto-lei/84-2021-172938301';
/** Per-device choice: the filter the tab opens on. */
const FILTER_KEY = 'faturometro.items.filter';

function storedFilter(): ItemFilter {
  try {
    const stored = localStorage.getItem(FILTER_KEY);
    return ITEM_FILTERS.find((filter) => filter === stored) ?? 'inUse';
  } catch {
    return 'inUse';
  }
}

/** The tab "Bens e garantias" of Contratos: the household items, their warranties and invoices. */
export function WarrantiesView() {
  const data = useWarranties();
  const readOnly = useReadOnly();
  const [filter, setFilter] = useState<ItemFilter>(storedFilter);
  const [editing, setEditing] = useState<string | null>(null);
  const [notice, setNotice] = useState(false);
  if (!data) return null;
  const date = today();
  const items = data.warranties;
  const counts = filterCounts(items, date);
  const shown = items.filter((item) => matchesFilter(item, filter, date));
  const rooms = roomSuggestions(items);

  function chooseFilter(next: ItemFilter) {
    setFilter(next);
    try {
      localStorage.setItem(FILTER_KEY, next);
    } catch {
      // Not remembered: private browsing.
    }
  }

  const done = (saved: boolean) => {
    setEditing(null);
    setNotice(saved);
  };

  return (
    <>
      <p className="muted">{copy.itemsIntro}</p>
      <p className="muted">
        {copy.intro}{' '}
        <a href={LAW_URL} target="_blank" rel="noreferrer">
          {copy.source}
        </a>
      </p>
      {notice && (
        <p role="status" className="doc-saved">
          {copy.saved}
        </p>
      )}
      {editing === 'new' ? (
        <ItemForm rooms={rooms} onDone={done} />
      ) : (
        <div className="month-actions">
          {!readOnly && (
            <button
              type="button"
              className="action-primary"
              onClick={() => {
                setNotice(false);
                setEditing('new');
              }}
            >
              {copy.add}
            </button>
          )}
          {items.length > 0 && (
            <Link className="action-secondary" to="/app/contratos/inventario">
              {t.inventory.open}
            </Link>
          )}
        </div>
      )}
      {items.length === 0 ? (
        <p className="muted">{copy.empty}</p>
      ) : (
        <>
          <div className="compare-tabs item-filters" role="group" aria-label={copy.filterLabel}>
            {ITEM_FILTERS.map((item) => (
              <button
                key={item}
                type="button"
                className="compare-tab"
                aria-pressed={filter === item}
                onClick={() => chooseFilter(item)}
              >
                {copy.filters[item]} ({counts[item]})
              </button>
            ))}
          </div>
          {shown.length === 0 ? (
            <p className="muted">{copy.emptyFilter}</p>
          ) : (
            <ul className="list">
              {shown.map((item) =>
                editing === item.id ? (
                  <li key={item.id}>
                    <ItemForm initial={item} rooms={rooms} onDone={done} />
                  </li>
                ) : (
                  <ItemCard
                    key={item.id}
                    item={item}
                    state={item.fileHash ? data.states.get(item.fileHash) : undefined}
                    today={date}
                    onEdit={() => {
                      setNotice(false);
                      setEditing(item.id);
                    }}
                  />
                ),
              )}
            </ul>
          )}
        </>
      )}
    </>
  );
}

/** Brand and model, then the room and the shop: the line under the name. */
function itemMeta(item: HouseholdItem): string {
  const brandModel = [item.brand, item.model].filter(Boolean).join(' ');
  return [brandModel, item.room, item.seller].filter(Boolean).join(' · ');
}

type CardMode = 'view' | 'confirmRemove' | 'retire';

function ItemCard({
  item,
  state,
  today: date,
  onEdit,
}: {
  item: HouseholdItem;
  state: DocumentSyncState | undefined;
  today: string;
  onEdit: () => void;
}) {
  const { session } = useSession();
  const readOnly = useReadOnly();
  const [mode, setMode] = useState<CardMode>('view');
  if (!session) return null;
  const repos = session.repos;
  const meta = itemMeta(item);
  const status = !item.retiredOn && hasWarranty(item) ? warrantyStatus(item, date) : null;
  const cardState = item.retiredOn ? 'retired' : (status?.state ?? 'none');

  let actions: ReactNode;
  if (readOnly) {
    actions = null;
  } else if (mode === 'confirmRemove') {
    actions = (
      <div className="month-confirm" role="alert">
        <p>{copy.confirmRemove(item.product)}</p>
        <div className="month-actions">
          <button
            type="button"
            className="action-secondary danger"
            onClick={() => void removeWarranty(repos, item.id)}
          >
            {copy.confirm}
          </button>
          <button type="button" className="action-secondary" onClick={() => setMode('view')}>
            {copy.cancel}
          </button>
        </div>
      </div>
    );
  } else if (mode === 'retire') {
    actions = (
      <RetireForm
        item={item}
        onRetire={async (retiredOn, reason) => {
          await retireItem(repos, item, retiredOn, reason);
          setMode('view');
        }}
        onCancel={() => setMode('view')}
      />
    );
  } else {
    actions = (
      <div className="month-actions">
        <button type="button" className="action-secondary" onClick={onEdit}>
          {copy.edit}
        </button>
        {item.retiredOn ? (
          <button
            type="button"
            className="action-secondary"
            onClick={() => void restoreItem(repos, item)}
          >
            {copy.restore}
          </button>
        ) : (
          <button type="button" className="action-secondary" onClick={() => setMode('retire')}>
            {copy.retire}
          </button>
        )}
        <button
          type="button"
          className="action-secondary danger"
          aria-label={`${copy.remove}: ${item.product}`}
          onClick={() => setMode('confirmRemove')}
        >
          {copy.remove}
        </button>
      </div>
    );
  }

  return (
    <li className={`list-item warranty-card is-${cardState}`}>
      <div className="warranty-head">
        <strong>{item.product}</strong>
        {meta && <span className="meta">{meta}</span>}
      </div>
      <span className="list-badge warranty-badge">{copy.states[cardState]}</span>
      {/* Photos are not shared (yet): only the owner has them. */}
      {!readOnly && <ItemPhotos item={item} />}
      {item.retiredOn ? (
        <p className="warranty-when">
          {copy.retiredOn(
            formatIsoDate(item.retiredOn),
            item.retiredReason ? copy.reasons[item.retiredReason] : undefined,
          )}
        </p>
      ) : (
        status && <WarrantyProgress status={status} />
      )}
      {!item.fileHash && <span className="meta warranty-full">{copy.noDocument}</span>}
      <ItemDetailsBlock item={item} today={date} />
      {item.fileHash && state && state !== 'gone' && (
        <OriginalButton fileHash={item.fileHash} state={state} />
      )}
      {actions}
    </li>
  );
}

function WarrantyProgress({ status }: { status: ReturnType<typeof warrantyStatus> }) {
  const end = formatIsoDate(status.endDate);
  const percent = Math.round(status.progress * 100);
  return (
    <>
      <p className="warranty-when">
        {status.state === 'ended'
          ? copy.endedOn(end)
          : `${copy.until(end)} ${copy.daysLeft(status.daysLeft)}`}
      </p>
      <div className="warranty-bar" role="img" aria-label={copy.progressLabel(percent)}>
        <span style={{ width: `${percent}%` }} />
      </div>
    </>
  );
}

function Detail({ term, children }: { term: string; children: ReactNode }) {
  return (
    <>
      <dt>{term}</dt>
      <dd>{children}</dd>
    </>
  );
}

/** Opened: the dates that matter (with a warranty) and every detail written. */
function ItemDetailsBlock({ item, today: date }: { item: HouseholdItem; today: string }) {
  const warranty = hasWarranty(item) ? item : null;
  const term = warranty ? warrantyTerm(warranty) : null;
  return (
    <details className="warranty-more">
      <summary>{warranty ? copy.more : copy.details}</summary>
      {warranty && (
        <>
          <h3>{copy.datesTitle}</h3>
          <ul className="warranty-dates">
            {warrantyMilestones(warranty).map((milestone) => (
              <li key={milestone.kind} className={milestone.date < date ? 'is-past' : undefined}>
                <strong>{formatIsoDate(milestone.date)}</strong>
                {milestone.date < date && <span className="muted"> {copy.past}</span>}
                <p>
                  {milestone.kind === 'end' && term === 'other'
                    ? copy.milestones.endOther
                    : copy.milestones[milestone.kind]}
                </p>
              </li>
            ))}
          </ul>
          <h3>{copy.details}</h3>
        </>
      )}
      <dl className="warranty-details">
        {item.category && (
          <Detail term={copy.detailCategory}>{copy.categories[item.category]}</Detail>
        )}
        {item.brand && <Detail term={copy.detailBrand}>{item.brand}</Detail>}
        {item.model && <Detail term={copy.detailModel}>{item.model}</Detail>}
        {item.serialNumber && <Detail term={copy.detailSerial}>{item.serialNumber}</Detail>}
        {item.room && <Detail term={copy.detailRoom}>{item.room}</Detail>}
        {item.seller && <Detail term={copy.detailSeller}>{item.seller}</Detail>}
        {warranty && term && (
          <Detail term={copy.detailTerm}>
            {term === 'other' ? copy.termLabels.other(warranty.months) : copy.termLabels[term]}
          </Detail>
        )}
        {item.purchaseDate && (
          <Detail term={copy.detailPurchase}>{formatIsoDate(item.purchaseDate)}</Detail>
        )}
        {warranty && (
          <Detail term={copy.detailDelivery}>{formatIsoDate(warranty.deliveryDate)}</Detail>
        )}
        {item.priceCents !== undefined && (
          <Detail term={copy.detailPrice}>{formatCents(item.priceCents)}</Detail>
        )}
        {item.currentValueCents !== undefined && (
          <Detail term={copy.detailCurrentValue}>{formatCents(item.currentValueCents)}</Detail>
        )}
        {item.notes && <Detail term={copy.detailNotes}>{item.notes}</Detail>}
      </dl>
      {warranty && term !== 'other' && (
        <>
          <h3>{copy.sourcesTitle}</h3>
          <ul className="warranty-sources">
            {copy.sources.map((source) => (
              <li key={source}>{source}</li>
            ))}
          </ul>
          <p>
            <a href={LAW_URL} target="_blank" rel="noreferrer">
              {copy.sourceLink}
            </a>
          </p>
          <p className="muted">{copy.repairsNote}</p>
        </>
      )}
      {warranty && <p className="muted">{copy.disclaimer}</p>}
    </details>
  );
}

function RetireForm({
  item,
  onRetire,
  onCancel,
}: {
  item: HouseholdItem;
  onRetire: (retiredOn: string, reason: RetiredReason) => Promise<void>;
  onCancel: () => void;
}) {
  const [date, setDate] = useState(today());
  const [reason, setReason] = useState<RetiredReason>('broken');
  const [error, setError] = useState<string>();
  const [saving, setSaving] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!DATE.test(date)) {
      setError(copy.errors.date);
      return;
    }
    setSaving(true);
    try {
      await onRetire(date, reason);
    } finally {
      setSaving(false);
    }
  }

  return (
    <form className="month-form" onSubmit={(event) => void submit(event)} noValidate>
      <h3>{copy.retireTitle(item.product)}</h3>
      <p className="field-hint">{copy.retireHint}</p>
      <Field
        id={`retire-date-${item.id}`}
        label={copy.retiredDate}
        type="date"
        value={date}
        error={error}
        onChange={(event) => setDate(event.target.value)}
      />
      <SelectField
        id={`retire-reason-${item.id}`}
        label={copy.retiredReasonLabel}
        value={reason}
        onChange={(event) => setReason(event.target.value as RetiredReason)}
      >
        {RETIRED_REASONS.map((value) => (
          <option key={value} value={value}>
            {copy.reasons[value]}
          </option>
        ))}
      </SelectField>
      <div className="month-actions">
        <button type="submit" className="action-primary" disabled={saving}>
          {copy.retire}
        </button>
        <button type="button" className="action-secondary" onClick={onCancel}>
          {copy.cancel}
        </button>
      </div>
    </form>
  );
}

type ItemErrors = WarrantyFieldErrors & {
  purchaseDate?: string;
  price?: string;
  currentValue?: string;
};

/** Optional amount: undefined when empty, null when it does not read as euros. */
function optionalCents(text: string): number | undefined | null {
  if (!text.trim()) return undefined;
  const cents = parsePtAmount(text);
  return cents === null || cents < 0 ? null : cents;
}

/** An item typed on its own (not a purchase registered in "Este mês"), with or without a warranty. */
function ItemForm({
  initial,
  rooms,
  onDone,
}: {
  initial?: HouseholdItem;
  rooms: string[];
  onDone: (saved: boolean) => void;
}) {
  const { session } = useSession();
  const date = today();
  const id = initial?.id ?? 'new';
  const [product, setProduct] = useState(initial?.product ?? '');
  const [category, setCategory] = useState<ItemCategory | ''>(initial?.category ?? '');
  const [brand, setBrand] = useState(initial?.brand ?? '');
  const [model, setModel] = useState(initial?.model ?? '');
  const [serialNumber, setSerialNumber] = useState(initial?.serialNumber ?? '');
  const [room, setRoom] = useState(initial?.room ?? '');
  const [seller, setSeller] = useState(initial?.seller ?? '');
  const [purchaseDate, setPurchaseDate] = useState(initial ? (initial.purchaseDate ?? '') : date);
  const [price, setPrice] = useState(
    initial?.priceCents !== undefined ? centsToPtInput(initial.priceCents) : '',
  );
  const [currentValue, setCurrentValue] = useState(
    initial?.currentValueCents !== undefined ? centsToPtInput(initial.currentValueCents) : '',
  );
  const [notes, setNotes] = useState(initial?.notes ?? '');
  const [file, setFile] = useState<File | null>(null);
  const [photos, setPhotos] = useState<PreparedPhoto[]>([]);
  const [withWarranty, setWithWarranty] = useState(
    initial ? hasWarranty(initial) : warrantyLikely(date, date),
  );
  const [terms, setTerms] = useState(() => {
    const fields = emptyWarrantyFields('', purchaseDate || date, initial);
    return {
      deliveryDate: fields.deliveryDate,
      term: fields.term,
      otherMonths: fields.otherMonths,
    };
  });
  const [errors, setErrors] = useState<ItemErrors>({});
  const [saving, setSaving] = useState(false);
  if (!session) return null;
  const repos = session.repos;

  async function submit(event: FormEvent) {
    event.preventDefault();
    const found: ItemErrors = {};
    if (!product.trim()) found.product = copy.errors.itemProduct;
    if (purchaseDate && !DATE.test(purchaseDate)) found.purchaseDate = copy.errors.date;
    const priceCents = optionalCents(price);
    if (priceCents === null) found.price = copy.errors.price;
    const currentValueCents = optionalCents(currentValue);
    if (currentValueCents === null) found.currentValue = copy.errors.price;
    if (withWarranty) {
      const warrantyErrors = validateWarrantyFields(
        { ...emptyWarrantyFields(product, date), ...terms, product },
        purchaseDate,
        copy.errors,
      );
      delete warrantyErrors.product;
      Object.assign(found, warrantyErrors);
    }
    setErrors(found);
    if (Object.keys(found).length > 0 || priceCents === null || currentValueCents === null) return;
    setSaving(true);
    try {
      const saved = await saveItem(repos, {
        ...(initial ? { existing: initial } : {}),
        details: {
          product,
          ...(category ? { category } : {}),
          brand,
          model,
          serialNumber,
          room,
          seller,
          purchaseDate,
          ...(priceCents !== undefined ? { priceCents } : {}),
          ...(currentValueCents !== undefined ? { currentValueCents } : {}),
          notes,
        },
        warranty: withWarranty
          ? {
              deliveryDate: terms.deliveryDate,
              months: termMonths(terms) ?? WARRANTY_MONTHS.new,
            }
          : null,
        file,
      });
      if (photos.length > 0) await addPhotos(repos, saved, photos);
      onDone(true);
    } catch {
      setErrors({ ...found, file: copy.errors.file });
    } finally {
      setSaving(false);
    }
  }

  return (
    <form className="month-form" onSubmit={(event) => void submit(event)} noValidate>
      <Field
        id={`item-product-${id}`}
        label={copy.itemProduct}
        placeholder={copy.productPlaceholder}
        value={product}
        error={errors.product}
        onChange={(event) => setProduct(event.target.value)}
      />
      <SelectField
        id={`item-category-${id}`}
        label={copy.category}
        value={category}
        onChange={(event) => setCategory(event.target.value as ItemCategory | '')}
      >
        <option value="">{copy.noCategory}</option>
        {ITEM_CATEGORIES.map((value) => (
          <option key={value} value={value}>
            {copy.categories[value]}
          </option>
        ))}
      </SelectField>
      <Field
        id={`item-brand-${id}`}
        label={copy.brand}
        value={brand}
        onChange={(event) => setBrand(event.target.value)}
      />
      <Field
        id={`item-model-${id}`}
        label={copy.model}
        value={model}
        onChange={(event) => setModel(event.target.value)}
      />
      <Field
        id={`item-serial-${id}`}
        label={copy.serialNumber}
        hint={copy.serialHint}
        value={serialNumber}
        onChange={(event) => setSerialNumber(event.target.value)}
      />
      <Field
        id={`item-room-${id}`}
        label={copy.room}
        placeholder={copy.roomPlaceholder}
        list={`item-rooms-${id}`}
        value={room}
        onChange={(event) => setRoom(event.target.value)}
      />
      <datalist id={`item-rooms-${id}`}>
        {rooms.map((value) => (
          <option key={value} value={value} />
        ))}
      </datalist>
      <Field
        id={`item-seller-${id}`}
        label={copy.seller}
        value={seller}
        onChange={(event) => setSeller(event.target.value)}
      />
      <Field
        id={`item-purchase-${id}`}
        label={copy.purchaseDateOptional}
        type="date"
        value={purchaseDate}
        error={errors.purchaseDate}
        onChange={(event) => {
          const next = event.target.value;
          // Delivered the same day unless the user says otherwise.
          if (terms.deliveryDate === purchaseDate && next) {
            setTerms({ ...terms, deliveryDate: next });
          }
          // A new item: the warranty follows the date until the user chooses.
          if (!initial) setWithWarranty(warrantyLikely(next || undefined, date));
          setPurchaseDate(next);
        }}
      />
      <Field
        id={`item-price-${id}`}
        label={copy.price}
        inputMode="decimal"
        value={price}
        error={errors.price}
        onChange={(event) => setPrice(event.target.value)}
      />
      <Field
        id={`item-value-${id}`}
        label={copy.currentValue}
        hint={copy.currentValueHint}
        inputMode="decimal"
        value={currentValue}
        error={errors.currentValue}
        onChange={(event) => setCurrentValue(event.target.value)}
      />
      <label className="month-paid-before">
        <input
          type="checkbox"
          checked={withWarranty}
          aria-describedby={`item-warranty-${id}-hint`}
          onChange={(event) => setWithWarranty(event.target.checked)}
        />
        {copy.hasWarranty}
      </label>
      <p id={`item-warranty-${id}-hint`} className="field-hint">
        {copy.hasWarrantyHint}
      </p>
      {withWarranty && (
        <fieldset className="month-warranty">
          <legend>{copy.hasWarranty}</legend>
          <WarrantyTermFields id={id} value={terms} errors={errors} onChange={setTerms} />
        </fieldset>
      )}
      <Field
        id={`item-file-${id}`}
        label={copy.file}
        hint={initial?.fileHash ? copy.fileKept : copy.fileHint}
        type="file"
        accept="application/pdf,image/*"
        error={errors.file}
        onChange={(event) => setFile(event.target.files?.[0] ?? null)}
      />
      {!initial && <PendingPhotos id={id} photos={photos} onChange={setPhotos} />}
      <Field
        id={`item-notes-${id}`}
        label={copy.notes}
        value={notes}
        onChange={(event) => setNotes(event.target.value)}
      />
      <div className="month-actions">
        <button type="submit" className="action-primary" disabled={saving}>
          {copy.saveItem}
        </button>
        <button type="button" className="action-secondary" onClick={() => onDone(false)}>
          {copy.cancel}
        </button>
      </div>
    </form>
  );
}
