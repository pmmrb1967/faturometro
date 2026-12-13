import { cropPixels, isFullCrop, type CropRect } from './crop';

/**
 * Photos made smaller on the device before they are kept: the longest side at
 * most {@link MAX_SIDE} pixels, as JPEG. Re-encoding drops every EXIF tag,
 * the GPS position (the home's address) included.
 */

export const MAX_SIDE = 1600;
export const JPEG_QUALITY = 0.8;

/** The size that fits within `max` on its longest side, keeping the proportions. */
export function fitWithin(
  width: number,
  height: number,
  max: number,
): { width: number; height: number } {
  const longest = Math.max(width, height);
  if (longest <= max) return { width, height };
  const scale = max / longest;
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  };
}

/** The browser could not read this image (e.g. HEIC on a computer). */
export class UnreadableImageError extends Error {
  constructor() {
    super('Unreadable image');
    this.name = 'UnreadableImageError';
  }
}

/** A picture ready to draw on a canvas, with its size and how to let it go. */
interface Drawable {
  source: CanvasImageSource;
  width: number;
  height: number;
  close: () => void;
}

/**
 * Reads the image: as a bitmap, turned upright as the camera said; failing
 * that (an SVG drawing, as in the demonstration), through an `<img>`.
 */
async function decode(file: Blob): Promise<Drawable> {
  try {
    const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
    return {
      source: bitmap,
      width: bitmap.width,
      height: bitmap.height,
      close: () => bitmap.close(),
    };
  } catch {
    const url = URL.createObjectURL(file);
    try {
      const image = new Image();
      image.src = url;
      await image.decode();
      if (image.naturalWidth === 0 || image.naturalHeight === 0) throw new UnreadableImageError();
      return {
        source: image,
        width: image.naturalWidth,
        height: image.naturalHeight,
        close: () => URL.revokeObjectURL(url),
      };
    } catch {
      URL.revokeObjectURL(url);
      throw new UnreadableImageError();
    }
  }
}

/**
 * Re-encodes an image as JPEG within {@link MAX_SIDE}, turned upright as the
 * camera said (EXIF orientation), keeping only `crop` when given. Browser only.
 */
export async function shrinkImage(file: Blob, crop?: CropRect): Promise<Uint8Array<ArrayBuffer>> {
  const picture = await decode(file);
  try {
    const part =
      crop && !isFullCrop(crop)
        ? cropPixels(picture.width, picture.height, crop)
        : { x: 0, y: 0, width: picture.width, height: picture.height };
    const size = fitWithin(part.width, part.height, MAX_SIDE);
    const canvas = document.createElement('canvas');
    canvas.width = size.width;
    canvas.height = size.height;
    const context = canvas.getContext('2d');
    if (!context) throw new UnreadableImageError();
    context.drawImage(
      picture.source,
      part.x,
      part.y,
      part.width,
      part.height,
      0,
      0,
      size.width,
      size.height,
    );
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, 'image/jpeg', JPEG_QUALITY),
    );
    if (!blob) throw new UnreadableImageError();
    return new Uint8Array(await blob.arrayBuffer());
  } finally {
    picture.close();
  }
}

/** A moment as local time without a time zone ("2026-12-12T21:05:00"), like EXIF dates. */
export function localDateTime(date: Date): string {
  const pad = (value: number) => String(value).padStart(2, '0');
  return (
    `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}` +
    `T${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`
  );
}
