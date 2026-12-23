import { describe, expect, it } from 'vitest';
import { INSIDE_H, INSIDE_W, paintHutInside } from './hutInside.ts';
import { LAYERS, runeDepth, runeStrokes } from './hutRunes.ts';
import { hutRuns } from './hutPicture.ts';

const picture = paintHutInside('day');
const count = (run: readonly number[], x0: number, x1: number, y0: number, y1: number): number => {
  const own = new Set(run);
  let n = 0;
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) if (own.has(picture.pixels[y * INSIDE_W + x]!)) n++;
  return n / ((x1 - x0) * (y1 - y0));
};

describe('the hut from inside', () => {
  it('keeps every sign inside its own layer, so the three layers can be told apart', () => {
    for (const s of runeStrokes()) {
      const r = s.map(([x, z]) => Math.hypot(x, z)), low = Math.min(...r), high = Math.max(...r);
      expect(low < 0.2 || LAYERS.some((l) => low > l.r - 0.03 && high < l.r + l.high + 0.06)).toBe(true);
    }
  });

  it('finds the cuts: none away on a sign or a ring, far off on bare stone', () => {
    const depth = runeDepth(), [x, z] = runeStrokes()[0]![0]!;
    expect(depth(x, z)).toBeLessThan(0.001);
    expect(depth(0.63, 0)).toBeLessThan(0.02);
    expect(depth(2, 0)).toBeGreaterThan(0.4);
  });

  it('gives the middle of the picture to the engraved floor and shows sky at the far right, where the lighthouse stands', () => {
    const runs = hutRuns();
    expect(picture.pixels).toHaveLength(INSIDE_W * INSIDE_H);
    expect(count(runs['crag']!, 200, 440, 200, 340)).toBeGreaterThan(0.95);
    expect(count(runs['crag']!, 552, 580, 56, 86)).toBeGreaterThan(0.4);
    expect(count(runs['sky']!, 500, 550, 30, 70)).toBeGreaterThan(0.9);
  });
});
