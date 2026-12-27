import { describe, expect, it } from 'vitest';
import type { Bitmap } from '../../bitmap';
import { CLOUDS } from './cloudShapes';
import { cloudLight, DAY_CLOUD, dotsOf, grown, paintClouds, type CloudShape } from './clouds';

const drawn = (b: Bitmap): number => b.pixels.filter((p) => p > 0).length;
const shapes = Object.entries(CLOUDS) as [string, CloudShape][];
/** How far a stroke turns in all, in turns. */
function turned(dots: readonly { x: number; y: number }[]): number {
  let sum = 0;
  for (let i = 8; i + 8 < dots.length; i += 8) {
    const [a, b, c] = [dots[i - 8]!, dots[i]!, dots[i + 8]!], u = Math.atan2(b.y - a.y, b.x - a.x), v = Math.atan2(c.y - b.y, c.x - b.x);
    sum += Math.atan2(Math.sin(v - u), Math.cos(v - u));
  }
  return Math.abs(sum) / (2 * Math.PI);
}

describe("the clouds of Keri's skies (ft_1_19.AC9, d111)", () => {
  it('ft_1_19.AC9 no roll turns more than about once: more reads as a snail', () => {
    for (const [name, { strokes }] of shapes) for (const stroke of strokes) expect(turned(dotsOf(stroke)), name).toBeLessThan(1.15);
  });

  it("ft_1_19.AC9 about half of a heap or more is plain white, and a cloud's shade never goes deep; only the pencil line does", () => {
    for (const name of ['heap', 'bank', 'bighead'] as const) {
      const b = cloudLight(CLOUDS[name]), all = drawn(b);
      expect(b.pixels.filter((p) => p > 205).length / all, name).toBeGreaterThan(0.45);
      expect(b.pixels.filter((p) => p > 0 && p < 90).length / all, name).toBeLessThan(0.08);
      const bare = cloudLight(CLOUDS[name], { ...DAY_CLOUD, line: 0 });
      expect(bare.pixels.filter((p) => p > 0 && p < 90).length, name).toBe(0);
    }
  });

  it('ft_1_19.AC9 lit from above: the upper half is lighter than the lower', () => {
    for (const [name, shape] of shapes) {
      const b = cloudLight(shape, { ...DAY_CLOUD, line: 0 }), mean = (from: number, to: number): number => { const p = [...b.pixels.slice(from * b.width, to * b.width)].filter((v) => v > 0); return p.reduce((s, v) => s + v, 0) / p.length; };
      const half = b.height >> 1;
      expect(mean(0, half), name).toBeGreaterThan(mean(half, b.height));
    }
  });

  it('ft_1_19.AC9 one shape gives many clouds, no two alike, and the same seed the same cloud', () => {
    const [a, again, b] = [grown(CLOUDS.heap, 0.7, 3), grown(CLOUDS.heap, 0.7, 3), grown(CLOUDS.heap, 0.7, 4)].map((s) => cloudLight(s));
    expect(again).toEqual(a);
    expect(b!.pixels).not.toEqual(a!.pixels);
  });

  it('ft_1_14.AC9 for a wind to the left the same outline is turned round', () => {
    const right = cloudLight(CLOUDS.crook), left = cloudLight(CLOUDS.crook, DAY_CLOUD, -1);
    expect([left.width, left.height]).toEqual([right.width, right.height]);
    for (let y = 0; y < right.height; y++) for (let x = 0; x < right.width; x++) expect(left.pixels[y * left.width + left.width - 1 - x]! > 0).toBe(right.pixels[y * right.width + x]! > 0);
  });

  it('ft_1_19.AC9 a far cloud is hazier and drawn fainter than the same one near', () => {
    const run = Array.from({ length: 10 }, (_, i) => i + 1), at = [0, 0] as const;
    const [near, far] = paintClouds([{ shape: CLOUDS.lens, at }, { shape: CLOUDS.lens, at, far: 1 }], 1, run);
    const spread = (b: Bitmap): number => { const p = [...b.pixels].filter((v) => v > 0); return Math.max(...p) - Math.min(...p); };
    expect(Math.min(...[...far!.bitmap.pixels].filter((v) => v > 0))).toBeGreaterThan(1);
    expect(spread(far!.bitmap)).toBeLessThan(spread(near!.bitmap));
  });
});
