import { useState } from 'react';
import { Link } from 'react-router';
import { SelectField } from '../../components/Field';
import {
  buildInventory,
  mainPhoto,
  roomOf,
  type InventoryGroupBy,
  type InventoryTotals,
} from '../../domain/inventory';
import type { HouseholdItem } from '../../domain/types';
import { t } from '../../i18n/pt-PT';
import { formatIsoDate } from '../../lib/dates';
import { formatCents } from '../../lib/money';
import { today } from '../alerts/refresh';
import { groupTitle, inventoryCsv, warrantyText } from './inventory-text';
import './inventory.css';
import { usePhotoUrl } from './photo-url';
import { photoDate } from './photos';
import { useWarranties } from './use-warranties';

const copy = t.inventory;
const itemsCopy = t.warranties;

function download(text: string, name: string) {
  const url = URL.createObjectURL(new Blob([text], { type: 'text/csv;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

/** "/app/contratos/inventario": the home contents inventory, to print or save as PDF. */
export function InventoryPage() {
  const data = useWarranties();
  const [groupBy, setGroupBy] = useState<InventoryGroupBy>('room');
  const [includeRetired, setIncludeRetired] = useState(false);
  /** Rooms left out (lower case); all are in by default. */
  const [leftOut, setLeftOut] = useState<ReadonlySet<string>>(new Set());
  if (!data) return null;
  const date = today();
  const all = data.warranties;

  const roomNames = new Map<string, string>();
  for (const item of all) {
    if (!includeRetired && item.retiredOn) continue;
    const room = roomOf(item);
    if (!roomNames.has(room.toLocaleLowerCase('pt'))) {
      roomNames.set(room.toLocaleLowerCase('pt'), room);
    }
  }
  const rooms = [...roomNames.entries()].sort(([a], [b]) =>
    a === '' ? 1 : b === '' ? -1 : a.localeCompare(b, 'pt'),
  );
  const inventory = buildInventory(all, {
    groupBy,
    includeRetired,
    rooms: rooms.filter(([id]) => !leftOut.has(id)).map(([, name]) => name),
  });
  const listed = inventory.groups.flatMap((group) => group.items);

  return (
    <>
      <div className="no-print">
        <p>
          <Link to="/app/contratos?separador=garantias">{copy.back}</Link>
        </p>
        <h1>{copy.title}</h1>
        <p className="muted">{copy.intro}</p>
        <div className="inventory-options">
          <SelectField
            id="inventory-group"
            label={copy.groupBy}
            value={groupBy}
            onChange={(event) => setGroupBy(event.target.value as InventoryGroupBy)}
          >
            <option value="room">{copy.groupByOptions.room}</option>
            <option value="category">{copy.groupByOptions.category}</option>
          </SelectField>
          <label className="month-paid-before">
            <input
              type="checkbox"
              checked={includeRetired}
              onChange={(event) => setIncludeRetired(event.target.checked)}
            />
            {copy.includeRetired}
          </label>
          {rooms.length > 1 && (
            <fieldset className="inventory-rooms">
              <legend>{copy.roomsLegend}</legend>
              {rooms.map(([id, name]) => (
                <label key={id} className="month-paid-before">
                  <input
                    type="checkbox"
                    checked={!leftOut.has(id)}
                    onChange={(event) => {
                      const next = new Set(leftOut);
                      if (event.target.checked) next.delete(id);
                      else next.add(id);
                      setLeftOut(next);
                    }}
                  />
                  {name || copy.noRoom}
                </label>
              ))}
            </fieldset>
          )}
        </div>
        <div className="month-actions">
          <button
            type="button"
            className="action-primary"
            disabled={listed.length === 0}
            onClick={() => window.print()}
          >
            {copy.print}
          </button>
          <button
            type="button"
            className="action-secondary"
            disabled={listed.length === 0}
            onClick={() => download(inventoryCsv(listed, date), copy.fileName(date))}
          >
            {copy.csv}
          </button>
        </div>
        <p className="field-hint">
          {copy.printHint} {copy.csvHint}
        </p>
      </div>

      {listed.length === 0 ? (
        <p className="muted no-print">{copy.empty}</p>
      ) : (
        <article className="inventory-sheet" aria-label={copy.title}>
          <header className="inventory-sheet-head">
            <h2>{copy.title}</h2>
            <p className="meta">{copy.madeOn(formatIsoDate(date))}</p>
            <Totals totals={inventory} />
            <p className="muted">{copy.disclaimer}</p>
          </header>
          {inventory.groups.map((group) => (
            <section key={group.key} className="inventory-group">
              <h3>
                {groupTitle(group.key, groupBy)}{' '}
                <span className="meta">· {copy.count(group.count)}</span>
              </h3>
              <ul className="inventory-items">
                {group.items.map((item) => (
                  <InventoryItem key={item.id} item={item} today={date} />
                ))}
              </ul>
            </section>
          ))}
        </article>
      )}
    </>
  );
}

function TotalAmount({ cents, missing, count }: { cents: number; missing: number; count: number }) {
  if (missing === count) return <dd className="meta">{copy.noValues}</dd>;
  return (
    <dd>
      {formatCents(cents)}
      {missing > 0 && <span className="meta"> ({copy.missing(missing)})</span>}
    </dd>
  );
}

function Totals({ totals }: { totals: InventoryTotals }) {
  return (
    <dl className="inventory-totals">
      <dt>{copy.count(totals.count)}</dt>
      <dd />
      <dt>{copy.totalPrice}</dt>
      <TotalAmount cents={totals.priceCents} missing={totals.withoutPrice} count={totals.count} />
      <dt>{copy.totalValue}</dt>
      <TotalAmount
        cents={totals.currentValueCents}
        missing={totals.withoutCurrentValue}
        count={totals.count}
      />
    </dl>
  );
}

function InventoryPhoto({ item }: { item: HouseholdItem }) {
  const fileHash = mainPhoto(item);
  const url = usePhotoUrl(fileHash ?? '');
  const photo = item.photos?.find((one) => one.fileHash === fileHash);
  if (!fileHash || !photo) {
    return <div className="inventory-photo is-empty">{copy.noPhoto}</div>;
  }
  return (
    <figure className="inventory-photo">
      {url ? (
        <img src={url} alt={item.product} />
      ) : (
        <span className="is-empty">{url === null ? copy.photoElsewhere : ''}</span>
      )}
      <figcaption className="meta">{photoDate(photo)}</figcaption>
    </figure>
  );
}

function InventoryItem({ item, today: date }: { item: HouseholdItem; today: string }) {
  const brandModel = [item.brand, item.model].filter(Boolean).join(' ');
  const photos = item.photos?.length ?? 0;
  return (
    <li className="inventory-item">
      <InventoryPhoto item={item} />
      <div>
        <strong>{item.product}</strong>
        <dl className="inventory-details">
          {item.category && (
            <>
              <dt>{copy.fields.category}</dt>
              <dd>{itemsCopy.categories[item.category]}</dd>
            </>
          )}
          {brandModel && (
            <>
              <dt>{copy.fields.brandModel}</dt>
              <dd>{brandModel}</dd>
            </>
          )}
          {item.serialNumber && (
            <>
              <dt>{copy.fields.serial}</dt>
              <dd>{item.serialNumber}</dd>
            </>
          )}
          {item.seller && (
            <>
              <dt>{copy.fields.seller}</dt>
              <dd>{item.seller}</dd>
            </>
          )}
          {item.purchaseDate && (
            <>
              <dt>{copy.fields.purchase}</dt>
              <dd>{formatIsoDate(item.purchaseDate)}</dd>
            </>
          )}
          {item.priceCents !== undefined && (
            <>
              <dt>{copy.fields.price}</dt>
              <dd>{formatCents(item.priceCents)}</dd>
            </>
          )}
          {item.currentValueCents !== undefined && (
            <>
              <dt>{copy.fields.value}</dt>
              <dd>{formatCents(item.currentValueCents)}</dd>
            </>
          )}
          <dt>{copy.fields.warranty}</dt>
          <dd>{warrantyText(item, date)}</dd>
          {photos > 1 && (
            <>
              <dt>{copy.fields.photo}</dt>
              <dd>{copy.photos(photos)}</dd>
            </>
          )}
          {item.notes && (
            <>
              <dt>{copy.fields.notes}</dt>
              <dd>{item.notes}</dd>
            </>
          )}
        </dl>
      </div>
    </li>
  );
}
