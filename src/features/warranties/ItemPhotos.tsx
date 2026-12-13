import { useEffect, useRef, useState } from 'react';
import { SelectField } from '../../components/Field';
import { useReadOnly } from '../share/read-only';
import type { HouseholdItem, ItemPhoto } from '../../domain/types';
import { t } from '../../i18n/pt-PT';
import type { CropRect } from '../../lib/crop';
import { UnreadableImageError } from '../../lib/image';
import { useSession } from '../auth/session-context';
import { PhotoCropper } from './PhotoCropper';
import { useBytesUrl, usePhotoUrl } from './photo-url';
import {
  addPhotos,
  cropPhoto,
  photoDate,
  preparePhoto,
  removePhoto,
  setPhotoKind,
  type PreparedPhoto,
} from './photos';

const copy = t.warranties.photos;
const KINDS: readonly ItemPhoto['kind'][] = ['item', 'label', 'other'];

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

/**
 * Two ways in: the camera (phones) or photos already on the device, several at
 * once. A single photo (always the case with the camera) can be cut first.
 */
export function PhotoPicker({
  id,
  busy,
  onPicked,
}: {
  id: string;
  busy: boolean;
  onPicked: (files: File[], kind: ItemPhoto['kind'], crop?: CropRect) => void;
}) {
  const [kind, setKind] = useState<ItemPhoto['kind']>('item');
  /** The single photo waiting to be cut, with an object URL to show it. */
  const [toCrop, setToCrop] = useState<{ file: File; url: string } | null>(null);
  const closeCropper = () => {
    if (toCrop) URL.revokeObjectURL(toCrop.url);
    setToCrop(null);
  };
  const camera = useRef<HTMLInputElement>(null);
  const gallery = useRef<HTMLInputElement>(null);
  const picked = (input: HTMLInputElement) => {
    const files = [...(input.files ?? [])];
    input.value = '';
    const [only] = files;
    if (files.length === 1 && only) setToCrop({ file: only, url: URL.createObjectURL(only) });
    else if (files.length > 1) onPicked(files, kind);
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
      {toCrop && (
        <PhotoCropper
          url={toCrop.url}
          onDone={(crop) => {
            closeCropper();
            onPicked([toCrop.file], kind, crop);
          }}
          onCancel={closeCropper}
        />
      )}
    </div>
  );
}

/** Prepares the files one by one; an unreadable one stops with its message. */
async function prepareAll(
  files: File[],
  kind: ItemPhoto['kind'],
  crop?: CropRect,
): Promise<PreparedPhoto[]> {
  const prepared: PreparedPhoto[] = [];
  for (const file of files) prepared.push(await preparePhoto(file, kind, crop));
  return prepared;
}

function problemOf(error: unknown): string {
  return error instanceof UnreadableImageError ? copy.unreadable : copy.failed;
}

/** On an item's card: its photos, adding more, and the viewer. */
export function ItemPhotos({ item }: { item: HouseholdItem }) {
  const { session } = useSession();
  const readOnly = useReadOnly();
  const [adding, setAdding] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string>();
  const [open, setOpen] = useState<number | null>(null);
  if (!session) return null;
  const repos = session.repos;
  const photos = item.photos ?? [];

  async function add(files: File[], kind: ItemPhoto['kind'], crop?: CropRect) {
    setBusy(true);
    setProblem(undefined);
    try {
      await addPhotos(repos, item, await prepareAll(files, kind, crop));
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
      {readOnly ? null : adding ? (
        <>
          <PhotoPicker
            id={item.id}
            busy={busy}
            onPicked={(files, kind, crop) => void add(files, kind, crop)}
          />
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
  const readOnly = useReadOnly();
  const dialog = useRef<HTMLDialogElement>(null);
  /** The photo whose removal waits for a yes (another photo shown cancels it). */
  const [confirming, setConfirming] = useState<string | null>(null);
  /** The photo being cut, and whether its cut is being kept. */
  const [cropping, setCropping] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [problem, setProblem] = useState<string>();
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
      // Only its own closing: the cropper's dialog, inside it, closes alone.
      onClose={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
      onKeyDown={(event) => {
        if (cropping) return;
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
      {!readOnly && (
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
      )}
      {!readOnly && url && (
        <button
          type="button"
          className="action-secondary"
          disabled={saving}
          onClick={() => {
            setProblem(undefined);
            setCropping(photo.fileHash);
          }}
        >
          {copy.crop.open}
        </button>
      )}
      {saving && <p role="status">{copy.crop.saving}</p>}
      {problem && (
        <p className="ingest-problem" role="alert">
          {problem}
        </p>
      )}
      {cropping === photo.fileHash && url && (
        <PhotoCropper
          url={url}
          keepWhole={false}
          onDone={(crop) => {
            setCropping(null);
            if (!crop) return;
            setSaving(true);
            cropPhoto(repos, item, photo.fileHash, crop)
              .catch((error: unknown) => setProblem(problemOf(error)))
              .finally(() => setSaving(false));
          }}
          onCancel={() => setCropping(null)}
        />
      )}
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
      {readOnly ? null : confirming === photo.fileHash ? (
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

  async function add(files: File[], kind: ItemPhoto['kind'], crop?: CropRect) {
    setBusy(true);
    setProblem(undefined);
    try {
      onChange([...photos, ...(await prepareAll(files, kind, crop))]);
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
      <PhotoPicker
        id={id}
        busy={busy}
        onPicked={(files, kind, crop) => void add(files, kind, crop)}
      />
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
