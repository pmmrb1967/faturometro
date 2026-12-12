import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useMemo, useRef, useState } from 'react';
import { SelectField } from '../../components/Field';
import type { HouseholdItem, ItemPhoto } from '../../domain/types';
import { t } from '../../i18n/pt-PT';
import { UnreadableImageError } from '../../lib/image';
import { useSession } from '../auth/session-context';
import {
  addPhotos,
  photoDate,
  preparePhoto,
  removePhoto,
  setPhotoKind,
  type PreparedPhoto,
} from './photos';

const copy = t.warranties.photos;
const KINDS: readonly ItemPhoto['kind'][] = ['item', 'label', 'other'];

/** An object URL for bytes, revoked when they change or the component goes. */
function useBytesUrl(bytes: Uint8Array<ArrayBuffer> | undefined): string | undefined {
  const url = useMemo(
    () => (bytes ? URL.createObjectURL(new Blob([bytes], { type: 'image/jpeg' })) : undefined),
    [bytes],
  );
  useEffect(() => () => (url ? URL.revokeObjectURL(url) : undefined), [url]);
  return url;
}

/** The photo's URL when it is on this device; null when it is not (yet). */
function usePhotoUrl(fileHash: string): string | null | undefined {
  const { session } = useSession();
  const file = useLiveQuery(
    async () =>
      session ? ((await session.repos.documents.getByFileHash(fileHash)) ?? null) : null,
    [session, fileHash],
  );
  const url = useBytesUrl(file ? file.bytes : undefined);
  if (file === undefined) return undefined;
  return file === null ? null : (url ?? null);
}

function Thumb({ photo, label, onOpen }: { photo: ItemPhoto; label: string; onOpen: () => void }) {
  const url = usePhotoUrl(photo.fileHash);
  return (
    <button type="button" className="item-photo-thumb" aria-label={label} onClick={onOpen}>
      {url ? (
        <img src={url} alt="" />
      ) : (
        <span className="item-photo-missing">{url === null ? copy.notHere : ''}</span>
      )}
    </button>
  );
}

/** Two ways in: the camera (phones) or photos already on the device, several at once. */
export function PhotoPicker({
  id,
  busy,
  onPicked,
}: {
  id: string;
  busy: boolean;
  onPicked: (files: File[], kind: ItemPhoto['kind']) => void;
}) {
  const [kind, setKind] = useState<ItemPhoto['kind']>('item');
  const camera = useRef<HTMLInputElement>(null);
  const gallery = useRef<HTMLInputElement>(null);
  const picked = (input: HTMLInputElement) => {
    const files = [...(input.files ?? [])];
    input.value = '';
    if (files.length > 0) onPicked(files, kind);
  };
  return (
    <div className="item-photo-picker">
      <SelectField
        id={`photo-kind-${id}`}
        label={copy.kindLabel}
        value={kind}
        onChange={(event) => setKind(event.target.value as ItemPhoto['kind'])}
      >
        {KINDS.map((value) => (
          <option key={value} value={value}>
            {copy.kinds[value]}
          </option>
        ))}
      </SelectField>
      <div className="month-actions">
        <button
          type="button"
          className="action-secondary"
          disabled={busy}
          onClick={() => camera.current?.click()}
        >
          {copy.take}
        </button>
        <button
          type="button"
          className="action-secondary"
          disabled={busy}
          onClick={() => gallery.current?.click()}
        >
          {copy.choose}
        </button>
      </div>
      <input
        ref={camera}
        type="file"
        accept="image/*"
        capture="environment"
        hidden
        onChange={(event) => picked(event.currentTarget)}
      />
      <input
        ref={gallery}
        type="file"
        accept="image/*"
        multiple
        hidden
        onChange={(event) => picked(event.currentTarget)}
      />
      <p className="field-hint">
        {copy.hint} {copy.quotaHint}
      </p>
    </div>
  );
}

/** Prepares the files one by one; an unreadable one stops with its message. */
async function prepareAll(files: File[], kind: ItemPhoto['kind']): Promise<PreparedPhoto[]> {
  const prepared: PreparedPhoto[] = [];
  for (const file of files) prepared.push(await preparePhoto(file, kind));
  return prepared;
}

function problemOf(error: unknown): string {
  return error instanceof UnreadableImageError ? copy.unreadable : copy.failed;
}

/** On an item's card: its photos, adding more, and the viewer. */
export function ItemPhotos({ item }: { item: HouseholdItem }) {
  const { session } = useSession();
  const [adding, setAdding] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string>();
  const [open, setOpen] = useState<number | null>(null);
  if (!session) return null;
  const repos = session.repos;
  const photos = item.photos ?? [];

  async function add(files: File[], kind: ItemPhoto['kind']) {
    setBusy(true);
    setProblem(undefined);
    try {
      await addPhotos(repos, item, await prepareAll(files, kind));
      setAdding(false);
    } catch (error) {
      setProblem(problemOf(error));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="item-photos">
      {photos.length > 0 && (
        <div className="item-photo-row">
          {photos.map((photo, index) => (
            <Thumb
              key={photo.fileHash}
              photo={photo}
              label={copy.open(index + 1, photos.length)}
              onOpen={() => setOpen(index)}
            />
          ))}
        </div>
      )}
      {adding ? (
        <>
          <PhotoPicker id={item.id} busy={busy} onPicked={(files, kind) => void add(files, kind)} />
          <button type="button" className="link-button" onClick={() => setAdding(false)}>
            {t.warranties.cancel}
          </button>
        </>
      ) : (
        <button
          type="button"
          className="action-secondary action-compact"
          onClick={() => setAdding(true)}
        >
          {copy.add}
        </button>
      )}
      {busy && <p role="status">{copy.preparing}</p>}
      {problem && (
        <p className="ingest-problem" role="alert">
          {problem}
        </p>
      )}
      {open !== null && photos[open] && (
        <PhotoViewer item={item} index={open} onIndex={setOpen} onClose={() => setOpen(null)} />
      )}
    </div>
  );
}

function PhotoViewer({
  item,
  index,
  onIndex,
  onClose,
}: {
  item: HouseholdItem;
  index: number;
  onIndex: (index: number) => void;
  onClose: () => void;
}) {
  const { session } = useSession();
  const dialog = useRef<HTMLDialogElement>(null);
  /** The photo whose removal waits for a yes (another photo shown cancels it). */
  const [confirming, setConfirming] = useState<string | null>(null);
  const photos = item.photos ?? [];
  const photo = photos[index]!;
  const url = usePhotoUrl(photo.fileHash);

  useEffect(() => {
    if (!dialog.current?.open) dialog.current?.showModal();
  }, []);
  if (!session) return null;
  const repos = session.repos;

  return (
    <dialog
      ref={dialog}
      className="photo-viewer"
      aria-label={copy.viewerTitle(item.product)}
      onClose={onClose}
      onKeyDown={(event) => {
        if (event.key === 'ArrowLeft' && index > 0) onIndex(index - 1);
        if (event.key === 'ArrowRight' && index < photos.length - 1) onIndex(index + 1);
      }}
    >
      <div className="photo-viewer-head">
        <strong>{item.product}</strong>
        <span className="meta">{copy.position(index + 1, photos.length)}</span>
        <button type="button" className="action-secondary action-compact" onClick={onClose}>
          {copy.close}
        </button>
      </div>
      <div className="photo-viewer-image">
        {url ? (
          <img src={url} alt={`${item.product}: ${copy.kindShort[photo.kind]}`} />
        ) : (
          url === null && <p className="muted">{copy.notHereHint}</p>
        )}
      </div>
      <p className="meta">
        {copy.kindShort[photo.kind]} · {photoDate(photo)}
      </p>
      <SelectField
        id={`viewer-kind-${photo.fileHash}`}
        label={copy.kindLabel}
        value={photo.kind}
        onChange={(event) =>
          void setPhotoKind(repos, item, photo.fileHash, event.target.value as ItemPhoto['kind'])
        }
      >
        {KINDS.map((value) => (
          <option key={value} value={value}>
            {copy.kinds[value]}
          </option>
        ))}
      </SelectField>
      <div className="month-actions">
        <button
          type="button"
          className="action-secondary"
          disabled={index === 0}
          onClick={() => onIndex(index - 1)}
        >
          {copy.previous}
        </button>
        <button
          type="button"
          className="action-secondary"
          disabled={index === photos.length - 1}
          onClick={() => onIndex(index + 1)}
        >
          {copy.next}
        </button>
      </div>
      {confirming === photo.fileHash ? (
        <div className="month-confirm" role="alert">
          <p>{copy.confirmRemove}</p>
          <div className="month-actions">
            <button
              type="button"
              className="action-secondary danger"
              onClick={() => {
                void removePhoto(repos, item, photo.fileHash).then(() => {
                  if (photos.length <= 1) onClose();
                  else onIndex(Math.min(index, photos.length - 2));
                });
              }}
            >
              {t.warranties.confirm}
            </button>
            <button type="button" className="action-secondary" onClick={() => setConfirming(null)}>
              {t.warranties.cancel}
            </button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          className="action-secondary danger"
          onClick={() => setConfirming(photo.fileHash)}
        >
          {copy.remove}
        </button>
      )}
    </dialog>
  );
}

/** In the item form: photos picked before the item exists, kept when it is saved. */
export function PendingPhotos({
  id,
  photos,
  onChange,
}: {
  id: string;
  photos: PreparedPhoto[];
  onChange: (photos: PreparedPhoto[]) => void;
}) {
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string>();

  async function add(files: File[], kind: ItemPhoto['kind']) {
    setBusy(true);
    setProblem(undefined);
    try {
      onChange([...photos, ...(await prepareAll(files, kind))]);
    } catch (error) {
      setProblem(problemOf(error));
    } finally {
      setBusy(false);
    }
  }

  return (
    <fieldset className="month-warranty">
      <legend>{copy.title}</legend>
      {photos.length > 0 && (
        <>
          <p className="meta">{copy.pending(photos.length)}</p>
          <div className="item-photo-row">
            {photos.map((photo, index) => (
              <PendingThumb
                key={index}
                photo={photo}
                onDrop={() => onChange(photos.filter((_, other) => other !== index))}
              />
            ))}
          </div>
        </>
      )}
      <PhotoPicker id={id} busy={busy} onPicked={(files, kind) => void add(files, kind)} />
      {busy && <p role="status">{copy.preparing}</p>}
      {problem && (
        <p className="ingest-problem" role="alert">
          {problem}
        </p>
      )}
    </fieldset>
  );
}

function PendingThumb({ photo, onDrop }: { photo: PreparedPhoto; onDrop: () => void }) {
  const url = useBytesUrl(photo.bytes);
  return (
    <div className="item-photo-pending">
      <span className="item-photo-thumb">{url && <img src={url} alt="" />}</span>
      <span className="meta">{copy.kindShort[photo.kind]}</span>
      <button type="button" className="link-button" onClick={onDrop}>
        {copy.dropPending}
      </button>
    </div>
  );
}
