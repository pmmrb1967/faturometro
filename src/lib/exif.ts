/**
 * The day and time a JPEG photo was taken, from its EXIF data: DateTimeOriginal
 * (tag 0x9003 in the Exif IFD), else DateTime (0x0132 in IFD 0). Only what is
 * needed for that: no other tag is read, and nothing is kept (the photo is
 * re-encoded afterwards, which drops the EXIF data, GPS included).
 */

const TAG_DATE_TIME = 0x0132;
const TAG_EXIF_IFD = 0x8769;
const TAG_DATE_TIME_ORIGINAL = 0x9003;
const TYPE_ASCII = 2;

class Reader {
  private readonly bytes: Uint8Array;
  private readonly little: boolean;
  private readonly base: number;

  constructor(bytes: Uint8Array, little: boolean, base: number) {
    this.bytes = bytes;
    this.little = little;
    this.base = base;
  }

  u16(at: number): number | undefined {
    const i = this.base + at;
    if (at < 0 || i + 2 > this.bytes.length) return undefined;
    return this.little
      ? this.bytes[i]! | (this.bytes[i + 1]! << 8)
      : (this.bytes[i]! << 8) | this.bytes[i + 1]!;
  }

  u32(at: number): number | undefined {
    const i = this.base + at;
    if (at < 0 || i + 4 > this.bytes.length) return undefined;
    const b = this.bytes;
    const value = this.little
      ? b[i]! | (b[i + 1]! << 8) | (b[i + 2]! << 16) | (b[i + 3]! << 24)
      : (b[i]! << 24) | (b[i + 1]! << 16) | (b[i + 2]! << 8) | b[i + 3]!;
    return value >>> 0;
  }

  ascii(at: number, length: number): string | undefined {
    const i = this.base + at;
    if (at < 0 || i + length > this.bytes.length) return undefined;
    let text = '';
    for (let k = 0; k < length; k++) {
      const code = this.bytes[i + k]!;
      if (code === 0) break;
      text += String.fromCharCode(code);
    }
    return text;
  }

  /** The value of an entry of the IFD at `ifd`: a number (offset or value) or the text. */
  entry(ifd: number, tag: number): { type: number; count: number; valueAt: number } | undefined {
    const count = this.u16(ifd);
    if (count === undefined || count > 1000) return undefined;
    for (let n = 0; n < count; n++) {
      const at = ifd + 2 + n * 12;
      if (this.u16(at) !== tag) continue;
      const type = this.u16(at + 2);
      const values = this.u32(at + 4);
      if (type === undefined || values === undefined) return undefined;
      return { type, count: values, valueAt: at + 8 };
    }
    return undefined;
  }

  text(ifd: number, tag: number): string | undefined {
    const found = this.entry(ifd, tag);
    if (!found || found.type !== TYPE_ASCII) return undefined;
    const at = found.count <= 4 ? found.valueAt : this.u32(found.valueAt);
    return at === undefined ? undefined : this.ascii(at, found.count);
  }
}

/** "2024:05:10 14:03:22" → "2024-05-10T14:03:22" (local time, as the camera wrote it). */
export function exifDateToIso(value: string): string | undefined {
  const match = /^(\d{4}):(\d{2}):(\d{2})[ T](\d{2}):(\d{2}):(\d{2})/.exec(value.trim());
  if (!match) return undefined;
  const [, year, month, day, hour, minute, second] = match;
  const iso = `${year}-${month}-${day}T${hour}:${minute}:${second}`;
  // Cameras without a clock write zeros; a date that does not exist is not a date.
  const check = new Date(`${iso}Z`);
  if (Number.isNaN(check.getTime()) || year === '0000') return undefined;
  if (check.toISOString().slice(0, 19) !== iso) return undefined;
  return iso;
}

/** The TIFF block of the EXIF segment of a JPEG, or undefined. */
function tiffStart(bytes: Uint8Array): number | undefined {
  if (bytes[0] !== 0xff || bytes[1] !== 0xd8) return undefined;
  let at = 2;
  while (at + 4 <= bytes.length) {
    if (bytes[at] !== 0xff) return undefined;
    const marker = bytes[at + 1]!;
    // Start of the image data: no EXIF after this.
    if (marker === 0xda || marker === 0xd9) return undefined;
    const length = (bytes[at + 2]! << 8) | bytes[at + 3]!;
    if (length < 2) return undefined;
    if (
      marker === 0xe1 &&
      length >= 8 &&
      bytes[at + 4] === 0x45 && // E
      bytes[at + 5] === 0x78 && // x
      bytes[at + 6] === 0x69 && // i
      bytes[at + 7] === 0x66 && // f
      bytes[at + 8] === 0 &&
      bytes[at + 9] === 0
    ) {
      return at + 10;
    }
    at += 2 + length;
  }
  return undefined;
}

/** When the photo was taken, as written by the camera (no time zone), or undefined. */
export function readExifDate(bytes: Uint8Array): string | undefined {
  const start = tiffStart(bytes);
  if (start === undefined || start + 8 > bytes.length) return undefined;
  const order = String.fromCharCode(bytes[start]!, bytes[start + 1]!);
  if (order !== 'II' && order !== 'MM') return undefined;
  const reader = new Reader(bytes, order === 'II', start);
  if (reader.u16(2) !== 42) return undefined;
  const ifd0 = reader.u32(4);
  if (ifd0 === undefined) return undefined;

  const exifIfd = reader.entry(ifd0, TAG_EXIF_IFD);
  const exifAt = exifIfd ? reader.u32(exifIfd.valueAt) : undefined;
  const original = exifAt !== undefined ? reader.text(exifAt, TAG_DATE_TIME_ORIGINAL) : undefined;
  const fromOriginal = original ? exifDateToIso(original) : undefined;
  if (fromOriginal) return fromOriginal;
  const changed = reader.text(ifd0, TAG_DATE_TIME);
  return changed ? exifDateToIso(changed) : undefined;
}
