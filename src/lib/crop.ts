/**
 * The part of a photo to keep, as fractions (0–1) of the upright image, so it
 * does not depend on the size the photo is shown at.
 */
export interface CropRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** The whole photo. */
export const FULL_CROP: CropRect = { x: 0, y: 0, width: 1, height: 1 };

/** The smallest side a crop can have, as a fraction of the photo. */
export const MIN_CROP = 0.1;

/** What the finger holds: the whole frame or one of its corners. */
export type CropHandle = 'move' | 'nw' | 'ne' | 'sw' | 'se';

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

/** True when the crop keeps (nearly) the whole photo, so there is nothing to cut. */
export function isFullCrop(crop: CropRect): boolean {
  const near = (a: number, b: number) => Math.abs(a - b) < 0.005;
  return near(crop.x, 0) && near(crop.y, 0) && near(crop.width, 1) && near(crop.height, 1);
}

/**
 * The frame after the finger moved by (dx, dy), in fractions of the photo:
 * a corner moves alone (the opposite corner stays), the frame moves whole;
 * it never leaves the photo nor gets smaller than {@link MIN_CROP}.
 */
export function dragCrop(start: CropRect, handle: CropHandle, dx: number, dy: number): CropRect {
  if (handle === 'move') {
    return {
      x: clamp(start.x + dx, 0, 1 - start.width),
      y: clamp(start.y + dy, 0, 1 - start.height),
      width: start.width,
      height: start.height,
    };
  }
  let left = start.x;
  let top = start.y;
  let right = start.x + start.width;
  let bottom = start.y + start.height;
  if (handle === 'nw' || handle === 'sw') left = clamp(left + dx, 0, right - MIN_CROP);
  else right = clamp(right + dx, left + MIN_CROP, 1);
  if (handle === 'nw' || handle === 'ne') top = clamp(top + dy, 0, bottom - MIN_CROP);
  else bottom = clamp(bottom + dy, top + MIN_CROP, 1);
  return { x: left, y: top, width: right - left, height: bottom - top };
}

/** The crop in whole pixels of a photo of this size, always at least 1×1 and inside it. */
export function cropPixels(
  width: number,
  height: number,
  crop: CropRect,
): { x: number; y: number; width: number; height: number } {
  const x = clamp(Math.round(crop.x * width), 0, width - 1);
  const y = clamp(Math.round(crop.y * height), 0, height - 1);
  const right = clamp(Math.round((crop.x + crop.width) * width), x + 1, width);
  const bottom = clamp(Math.round((crop.y + crop.height) * height), y + 1, height);
  return { x, y, width: right - x, height: bottom - y };
}
