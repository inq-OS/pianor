import { describe, expect, it } from 'vitest';
import type { Bitmap } from '../../bitmap';
import { CLOUDS } from './cloudShapes';
import { cloudLight, DAY_CLOUD, grown, paintClouds, type CloudShape, type Egg, type Streamer } from './clouds';

const drawn = (b: Bitmap): number => b.pixels.filter((p) => p > 0).length;
const shapes = Object.entries(CLOUDS) as [string, CloudShape][];
describe("the clouds of Keri's skies (ft_1_19.AC9, d111)", () => {
  it('ft_1_19.AC9 no curl winds more than about once, every egg lies along the wind, and no two curls of a cloud are alike', () => {
    for (const [name, { masses }] of shapes) {
      const eggs = masses.flatMap((m) => m.parts).filter((p) => 'egg' in p), curls = eggs.flatMap((e) => (e.curl ? [`${e.curl.turns} ${e.curl.size} ${e.egg[2]}`] : []));
      for (const e of eggs) { expect(Math.abs(e.curl?.turns ?? 0), name).toBeLessThanOrEqual(1); expect(e.egg[2] / e.egg[3], name).toBeGreaterThan(1.2); }
      expect(new Set(curls).size, name).toBe(curls.length);
    }
  });

  it('ft_1_19.AC9 no cloud is one tail with one round end: a head has company, a streamer without one runs out to a point', () => {
    for (const [name, { masses }] of shapes) {
      if (masses.some((m) => m.parts.some((p) => 'egg' in p))) expect(masses.length, name).toBeGreaterThan(1);
      for (const { parts } of masses) if (!parts.some((p) => 'egg' in p)) for (const p of parts) if ('through' in p && masses.length === 1) expect(p.through.at(-1)![2], name).toBeLessThan(1);
    }
    for (const name of ['hook', 'claw', 'ribbon'] as const) expect((CLOUDS[name].masses.at(-1)!.parts[0] as Streamer).through.at(-1)![2], name).toBeLessThan(1);
  });

  it('ft_1_19.AC9 the parts of a mass flow into each other: no line where a streamer meets its egg but the curl', () => {
    const [streamer, head] = CLOUDS.comet.masses.at(-1)!.parts as readonly [Streamer, Egg];
    const b = cloudLight({ masses: [{ parts: [streamer, { egg: head.egg, tilt: head.tilt! }] }] }, { ...DAY_CLOUD, shade: 0 });
    // with no shade, everything but the rim is plain white
    for (let y = 2; y < b.height - 2; y++) for (let x = 2; x < b.width - 2; x++) {
      const deep = [-2, -1, 0, 1, 2].every((j) => [-2, -1, 0, 1, 2].every((i) => b.pixels[(y + j) * b.width + x + i]! > 0));
      if (deep) expect(b.pixels[y * b.width + x]).toBe(255);
    }
  });

  it("ft_1_19.AC9 nearly half of a cloud or more is plain white, and a cloud's shade never goes deep; only the pencil line does", () => {
    for (const name of ['heap', 'stack', 'comet'] as const) {
      const b = cloudLight(CLOUDS[name]), all = drawn(b);
      expect(b.pixels.filter((p) => p > 205).length / all, name).toBeGreaterThan(0.4);
      expect(b.pixels.filter((p) => p > 0 && p < 90).length / all, name).toBeLessThan(0.1);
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
    const right = cloudLight(CLOUDS.hook), left = cloudLight(CLOUDS.hook, DAY_CLOUD, -1);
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
