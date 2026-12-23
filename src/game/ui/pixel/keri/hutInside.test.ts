import { describe, expect, it } from 'vitest';
import type { Bitmap } from '../bitmap.ts';
import { INSIDE_H, INSIDE_W, paintHutInside } from './hutInside.ts';
import { paintHutFloor } from './hutFloor.ts';
import { layerSigns, LAYERS, runeDepth, runeStrokes, SPIRAL } from './hutRunes.ts';
import { hutStill } from './hutLayers.ts';
import { hutRuns } from './hutScene.ts';

const inside = (shown?: ReadonlySet<number>): Bitmap => hutStill(paintHutInside('day', shown)), picture = inside();
const none: ReadonlySet<number> = new Set(), all: ReadonlySet<number> = new Set(Array.from({ length: SPIRAL + 1 }, (_, i) => i));
const changed = (a: Bitmap, b: Bitmap): number[] => [...a.pixels.keys()].filter((i) => a.pixels[i] !== b.pixels[i]);
const count = (run: readonly number[], x0: number, x1: number, y0: number, y1: number): number => {
  const own = new Set(run);
  let n = 0;
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) if (own.has(picture.pixels[y * INSIDE_W + x]!)) n++;
  return n / ((x1 - x0) * (y1 - y0));
};

describe('the hut from inside', () => {
  it('keeps every sign inside its own layer, so the three layers can be told apart', () => {
    for (const s of runeStrokes(all)) {
      const r = s.map(([x, z]) => Math.hypot(x, z)), low = Math.min(...r), high = Math.max(...r);
      expect(low < 0.2 || LAYERS.some((l) => low > l.r - 0.03 && high < l.r + l.high + 0.06)).toBe(true);
    }
  });

  it('finds the cuts: none away on a sign or a ring, far off on bare stone', () => {
    const depth = runeDepth(all), [x, z] = runeStrokes(all)[0]![0]!;
    expect(depth(x, z)).toBeLessThan(0.001);
    expect(depth(0.63, 0)).toBeLessThan(0.02);
    expect(depth(2, 0)).toBeGreaterThan(0.4);
  });

  it('shows only the rings at first, no sign and no spiral', () => {
    const depth = runeDepth(none), [x, z] = runeStrokes(all)[0]![1]!;
    expect(runeStrokes(none)).toHaveLength(0);
    expect(depth(x, z)).toBeGreaterThan(0.03);
    expect(depth(0.63, 0)).toBeLessThan(0.02);
  });

  it('brings a sign out alone, changing nothing but its own place on the floor, in both views', () => {
    const one = new Set([layerSigns(1)[3]!]), above = changed(paintHutFloor(), paintHutFloor(one)), door = changed(picture, inside(one));
    expect(above.length).toBeGreaterThan(40);
    expect(above.length).toBeLessThan(900);
    expect(door.length).toBeGreaterThan(10);
    expect(door.length).toBeLessThan(900);
  });

  it('counts every sign once over the three layers', () => {
    const ids = [0, 1, 2].flatMap((l) => layerSigns(l));
    expect(ids).toEqual(Array.from({ length: SPIRAL }, (_, i) => i));
  });

  it('gives the middle of the picture to the engraved floor and shows sky at the far right, where the lighthouse stands', () => {
    const runs = hutRuns();
    expect(picture.pixels).toHaveLength(INSIDE_W * INSIDE_H);
    expect(count(runs['crag']!, 200, 440, 200, 340)).toBeGreaterThan(0.95);
    expect(count(runs['crag']!, 552, 580, 56, 86)).toBeGreaterThan(0.4);
    expect(count(runs['sky']!, 500, 550, 30, 70)).toBeGreaterThan(0.9);
  });
});
