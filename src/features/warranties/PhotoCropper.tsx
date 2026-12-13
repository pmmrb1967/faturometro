import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { t } from '../../i18n/pt-PT';
import { dragCrop, FULL_CROP, isFullCrop, type CropHandle, type CropRect } from '../../lib/crop';

const copy = t.warranties.photos.crop;
const CORNERS: readonly Exclude<CropHandle, 'move'>[] = ['nw', 'ne', 'sw', 'se'];
/** How far one arrow key press moves the frame or a corner (fraction of the photo). */
const KEY_STEP = 0.02;

const ARROWS: Record<string, [number, number]> = {
  ArrowLeft: [-KEY_STEP, 0],
  ArrowRight: [KEY_STEP, 0],
  ArrowUp: [0, -KEY_STEP],
  ArrowDown: [0, KEY_STEP],
};

const HANDLES: readonly CropHandle[] = ['move', 'nw', 'ne', 'sw', 'se'];

/** Which part of the frame an element is (its `data-handle`). */
function handleOf(element: HTMLElement): CropHandle | undefined {
  return HANDLES.find((handle) => handle === element.dataset.handle);
}

interface Drag {
  handle: CropHandle;
  pointerId: number;
  startX: number;
  startY: number;
  start: CropRect;
  width: number;
  height: number;
}

/**
 * Right after a photo is taken (or one is chosen): the person drags a frame,
 * or its corners, over the photo and keeps only what is inside it.
 */
export function PhotoCropper({
  url,
  keepWhole = true,
  onDone,
  onCancel,
}: {
  /** The photo as an object URL, made and revoked by whoever opens the cropper. */
  url: string;
  /** Offers keeping the whole photo (a new one); a kept photo only has Cancel. */
  keepWhole?: boolean;
  /** `crop` is left out when the whole photo is kept. */
  onDone: (crop?: CropRect) => void;
  onCancel: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const drag = useRef<Drag | null>(null);
  const [unreadable, setUnreadable] = useState(false);
  const [crop, setCrop] = useState<CropRect>(FULL_CROP);

  useEffect(() => {
    if (!dialog.current?.open) dialog.current?.showModal();
  }, []);

  function grab(event: PointerEvent<HTMLElement>) {
    const handle = handleOf(event.currentTarget);
    const box = stage.current?.getBoundingClientRect();
    if (!handle || !box || box.width === 0 || box.height === 0) return;
    event.preventDefault();
    event.stopPropagation();
    stage.current?.setPointerCapture(event.pointerId);
    drag.current = {
      handle,
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      start: crop,
      width: box.width,
      height: box.height,
    };
  }

  function move(event: PointerEvent<HTMLDivElement>) {
    const current = drag.current;
    if (!current || current.pointerId !== event.pointerId) return;
    setCrop(
      dragCrop(
        current.start,
        current.handle,
        (event.clientX - current.startX) / current.width,
        (event.clientY - current.startY) / current.height,
      ),
    );
  }

  function release(event: PointerEvent<HTMLDivElement>) {
    if (drag.current?.pointerId === event.pointerId) drag.current = null;
  }

  function nudge(event: KeyboardEvent<HTMLElement>) {
    const handle = handleOf(event.currentTarget);
    const step = ARROWS[event.key];
    if (!handle || !step) return;
    event.preventDefault();
    event.stopPropagation();
    setCrop((current) => dragCrop(current, handle, step[0], step[1]));
  }

  const percent = (value: number) => `${value * 100}%`;

  return (
    <dialog
      ref={dialog}
      className="photo-viewer photo-cropper"
      aria-label={copy.title}
      onClose={(event) => {
        // A dialog around this one (the photo viewer) must not close with it.
        event.stopPropagation();
        onCancel();
      }}
    >
      <div className="photo-viewer-head">
        <strong>{copy.title}</strong>
      </div>
      {unreadable ? (
        <p className="muted">{copy.cannotShow}</p>
      ) : (
        <>
          <p className="field-hint">{copy.hint}</p>
          <div className="photo-crop-area">
            <div
              ref={stage}
              className="photo-crop-stage"
              onPointerMove={move}
              onPointerUp={release}
              onPointerCancel={release}
            >
              <img
                src={url}
                alt={copy.photoAlt}
                draggable={false}
                onError={() => setUnreadable(true)}
              />
              <div
                className="photo-crop-frame"
                role="group"
                tabIndex={0}
                aria-label={copy.frame}
                style={{
                  left: percent(crop.x),
                  top: percent(crop.y),
                  width: percent(crop.width),
                  height: percent(crop.height),
                }}
                data-handle="move"
                onPointerDown={grab}
                onKeyDown={nudge}
              >
                {CORNERS.map((corner) => (
                  <span
                    key={corner}
                    className={`photo-crop-handle photo-crop-${corner}`}
                    role="button"
                    tabIndex={0}
                    aria-label={copy.corners[corner]}
                    data-handle={corner}
                    onPointerDown={grab}
                    onKeyDown={nudge}
                  />
                ))}
              </div>
            </div>
          </div>
        </>
      )}
      <div className="month-actions">
        {!unreadable && (
          <button
            type="button"
            className="action-primary"
            disabled={isFullCrop(crop)}
            onClick={() => onDone(crop)}
          >
            {copy.keepCrop}
          </button>
        )}
        {keepWhole && (
          <button type="button" className="action-secondary" onClick={() => onDone()}>
            {copy.keepWhole}
          </button>
        )}
        {!unreadable && !isFullCrop(crop) && (
          <button type="button" className="action-secondary" onClick={() => setCrop(FULL_CROP)}>
            {copy.reset}
          </button>
        )}
      </div>
      <button type="button" className="link-button" onClick={onCancel}>
        {t.warranties.cancel}
      </button>
    </dialog>
  );
}
