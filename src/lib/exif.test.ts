import { describe, expect, it } from 'vitest';
import { exifDateToIso, readExifDate } from './exif';

/** Builds a tiny synthetic JPEG with an EXIF segment holding the given dates. */
function jpegWithExif(options: {
  little: boolean;
  original?: string;
  dateTime?: string;
  extraSegmentFirst?: boolean;
}): Uint8Array {
  const tiff: number[] = [];
  const u16 = (value: number) =>
    options.little ? [value & 0xff, value >> 8] : [value >> 8, value & 0xff];
  const u32 = (value: number) =>
    options.little
      ? [value & 0xff, (value >> 8) & 0xff, (value >> 16) & 0xff, (value >>> 24) & 0xff]
      : [(value >>> 24) & 0xff, (value >> 16) & 0xff, (value >> 8) & 0xff, value & 0xff];
  const ascii = (text: string) => [...text].map((c) => c.charCodeAt(0)).concat([0]);

  // Layout: header (8) | IFD0 | Exif IFD | strings.
  const ifd0Entries = (options.dateTime ? 1 : 0) + 1;
  const ifd0At = 8;
  const ifd0Size = 2 + ifd0Entries * 12 + 4;
  const exifAt = ifd0At + ifd0Size;
  const exifEntries = options.original ? 1 : 0;
  const exifSize = 2 + exifEntries * 12 + 4;
  let stringsAt = exifAt + exifSize;
  const dateTimeAt = stringsAt;
  if (options.dateTime) stringsAt += 20;
  const originalAt = stringsAt;

  tiff.push(...(options.little ? [0x49, 0x49] : [0x4d, 0x4d]), ...u16(42), ...u32(ifd0At));
  tiff.push(...u16(ifd0Entries));
  if (options.dateTime) tiff.push(...u16(0x0132), ...u16(2), ...u32(20), ...u32(dateTimeAt));
  tiff.push(...u16(0x8769), ...u16(4), ...u32(1), ...u32(exifAt));
  tiff.push(...u32(0));
  tiff.push(...u16(exifEntries));
  if (options.original) tiff.push(...u16(0x9003), ...u16(2), ...u32(20), ...u32(originalAt));
  tiff.push(...u32(0));
  if (options.dateTime) tiff.push(...ascii(options.dateTime));
  if (options.original) tiff.push(...ascii(options.original));

  const exif = [0x45, 0x78, 0x69, 0x66, 0, 0, ...tiff];
  const app1 = [0xff, 0xe1, (exif.length + 2) >> 8, (exif.length + 2) & 0xff, ...exif];
  const app0 = [0xff, 0xe0, 0, 6, 0x4a, 0x46, 0x49, 0x46];
  const sos = [0xff, 0xda, 0, 2];
  return new Uint8Array([
    0xff,
    0xd8,
    ...(options.extraSegmentFirst ? app0 : []),
    ...app1,
    ...sos,
    0xff,
    0xd9,
  ]);
}

describe('exifDateToIso', () => {
  it('turns the EXIF form into ISO', () => {
    expect(exifDateToIso('2024:05:10 14:03:22')).toBe('2024-05-10T14:03:22');
  });

  it('refuses zeros and dates that do not exist', () => {
    expect(exifDateToIso('0000:00:00 00:00:00')).toBeUndefined();
    expect(exifDateToIso('2024:02:30 10:00:00')).toBeUndefined();
    expect(exifDateToIso('ontem')).toBeUndefined();
  });
});

describe('readExifDate', () => {
  it('reads DateTimeOriginal, little and big endian', () => {
    for (const little of [true, false]) {
      expect(readExifDate(jpegWithExif({ little, original: '2023:11:02 09:15:00' }))).toBe(
        '2023-11-02T09:15:00',
      );
    }
  });

  it('prefers DateTimeOriginal to DateTime', () => {
    expect(
      readExifDate(
        jpegWithExif({
          little: true,
          dateTime: '2025:01:01 12:00:00',
          original: '2023:11:02 09:15:00',
          extraSegmentFirst: true,
        }),
      ),
    ).toBe('2023-11-02T09:15:00');
  });

  it('falls back to DateTime', () => {
    expect(readExifDate(jpegWithExif({ little: false, dateTime: '2025:01:01 12:00:00' }))).toBe(
      '2025-01-01T12:00:00',
    );
  });

  it('gives nothing for files without EXIF, other formats or cut files', () => {
    expect(readExifDate(new Uint8Array([0xff, 0xd8, 0xff, 0xda, 0, 2]))).toBeUndefined();
    expect(readExifDate(new Uint8Array([0x89, 0x50, 0x4e, 0x47]))).toBeUndefined();
    const whole = jpegWithExif({ little: true, original: '2023:11:02 09:15:00' });
    expect(readExifDate(whole.slice(0, 30))).toBeUndefined();
    expect(readExifDate(new Uint8Array())).toBeUndefined();
  });
});
