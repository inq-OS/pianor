import { describe, expect, it } from 'vitest';
import { BRASS_PALETTE, CORNER, PLATE_MARGIN, brassCorners, brassPlate } from './brass';

describe('brass for the choices on parchment (ft_1_08.AC11, ft_1_32)', () => {
  it('the mark of the choice under the pointer is only its four corners: the picture between them is never boxed in', () => {
    const w = 84, h = 68;
    const mark = brassCorners(w, h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const nearCorner = (Math.min(x, w - 1 - x) < CORNER.arm) && (Math.min(y, h - 1 - y) < CORNER.arm);
      if (!nearCorner) expect(mark.pixels[y * w + x]).toBe(0);
    }
    for (const [x, y] of [[1, 1], [w - 2, 1], [1, h - 2], [w - 2, h - 2]] as const) expect(mark.pixels[y * w + x]).not.toBe(0);
  });

  it('a word plate is painted whole in the brass palette, and brighter under the pointer', () => {
    const w = 60 + 2 * PLATE_MARGIN.x, h = 14 + 2 * PLATE_MARGIN.y;
    const [rest, lit] = [brassPlate(w, h), brassPlate(w, h, true)];
    for (const p of rest.pixels) expect(p).toBeLessThan(BRASS_PALETTE.length);
    const mean = (pixels: ArrayLike<number>) => Array.from(pixels).reduce((a, b) => a + b, 0) / pixels.length;
    expect(mean(lit.pixels)).toBeGreaterThan(mean(rest.pixels));
  });
});
