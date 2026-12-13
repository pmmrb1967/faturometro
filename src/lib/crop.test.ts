import { describe, expect, it } from 'vitest';
import { cropPixels, dragCrop, FULL_CROP, isFullCrop, MIN_CROP } from './crop';

describe('dragCrop', () => {
  it('moves one corner and keeps the opposite one', () => {
    const next = dragCrop(FULL_CROP, 'nw', 0.2, 0.1);
    expect(next.x).toBeCloseTo(0.2);
    expect(next.y).toBeCloseTo(0.1);
    expect(next.x + next.width).toBeCloseTo(1);
    expect(next.y + next.height).toBeCloseTo(1);
  });

  it('moves the bottom-right corner', () => {
    const next = dragCrop(FULL_CROP, 'se', -0.3, -0.4);
    expect(next).toEqual({ x: 0, y: 0, width: 0.7, height: expect.closeTo(0.6) });
  });

  it('never leaves the photo', () => {
    const next = dragCrop({ x: 0.1, y: 0.1, width: 0.5, height: 0.5 }, 'ne', 2, -2);
    expect(next.x + next.width).toBe(1);
    expect(next.y).toBe(0);
  });

  it('never gets smaller than the minimum', () => {
    const next = dragCrop(FULL_CROP, 'sw', 5, -5);
    expect(next.width).toBeCloseTo(MIN_CROP);
    expect(next.height).toBeCloseTo(MIN_CROP);
  });

  it('moves the whole frame without changing its size, inside the photo', () => {
    const start = { x: 0.2, y: 0.2, width: 0.5, height: 0.4 };
    expect(dragCrop(start, 'move', 0.1, -0.1)).toEqual({
      x: expect.closeTo(0.3),
      y: expect.closeTo(0.1),
      width: 0.5,
      height: 0.4,
    });
    expect(dragCrop(start, 'move', 1, 1)).toEqual({ x: 0.5, y: 0.6, width: 0.5, height: 0.4 });
  });
});

describe('isFullCrop', () => {
  it('sees the whole photo, and a real cut', () => {
    expect(isFullCrop(FULL_CROP)).toBe(true);
    expect(isFullCrop({ x: 0.001, y: 0, width: 0.998, height: 1 })).toBe(true);
    expect(isFullCrop({ x: 0.1, y: 0, width: 0.9, height: 1 })).toBe(false);
  });
});

describe('cropPixels', () => {
  it('turns fractions into whole pixels', () => {
    expect(cropPixels(1000, 800, { x: 0.1, y: 0.25, width: 0.5, height: 0.5 })).toEqual({
      x: 100,
      y: 200,
      width: 500,
      height: 400,
    });
  });

  it('keeps at least one pixel inside the photo', () => {
    expect(cropPixels(10, 10, { x: 1, y: 1, width: 0, height: 0 })).toEqual({
      x: 9,
      y: 9,
      width: 1,
      height: 1,
    });
  });
});
