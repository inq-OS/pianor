import { describe, expect, it } from 'vitest';
import type { RgbaArt } from '../PixelObjects';
import { byFirelight } from './firelight';

describe('a person lit by an open fire (ft_1_82 rule 22)', () => {
  /** A row of 40 pixels: two clear, then a cloth of one blue, its last pixel near black. */
  const row = (): RgbaArt => {
    const rgba = new Uint8Array(40 * 4);
    for (let x = 2; x < 38; x++) rgba.set(x === 37 ? [6, 8, 20, 255] : [70, 90, 150, 255], x * 4);
    return { width: 40, height: 1, rgba };
  };
  const at = (art: ReturnType<typeof byFirelight>, x: number): number[] => [...(art as RgbaArt).rgba.slice(x * 4, x * 4 + 4)];

  it('ft_1_82.AC28 the edge toward the fire goes warm in two flat steps, the rest and the near black keep the night', () => {
    const lit = byFirelight(row(), false, 1);
    const warmth = (x: number): number => at(lit, x)[0]! - at(lit, x)[2]!;
    expect(warmth(2)).toBeGreaterThan(warmth(8));
    expect(warmth(8)).toBeGreaterThan(70 - 150);
    expect(at(lit, 20)).toEqual([70, 90, 150, 255]);
    expect(new Set(Array.from({ length: 35 }, (_, i) => at(lit, i + 2).join())).size).toBe(3);
    expect(at(byFirelight(row(), true, 1), 37)).toEqual([6, 8, 20, 255]);
  });

  it('ft_1_82.AC28 lights the other side when the fire is there, adds nothing round the figure and leaves the art it was given', () => {
    const art = row(), lit = byFirelight(art, true, 1);
    expect(at(lit, 5)).toEqual([70, 90, 150, 255]);
    expect(at(lit, 35)).not.toEqual([70, 90, 150, 255]);
    expect(at(lit, 39)).toEqual([0, 0, 0, 0]);
    expect(art).toEqual(row());
    expect(byFirelight(art, true, 0)).toBe(art);
  });
});
