import { describe, expect, it } from 'vitest';
import { PIER_FOOT, PIER_FRONT, PIER_STANDS, PIER_TALL } from '../../../../core/layout/pier.ts';
import { paintPierArrival } from './pierArrival.ts';
import { CUP } from './pierHold.ts';
import { OVER } from './pierClose.ts';
import { CRAG_COLOURS } from './pierCrag.ts';
import { F, SHARED } from './pierInks.ts';
import { paintPierRound } from './pierRound.ts';
import { ARRIVAL, BELOW } from './pierSculpt.ts';

const picture = paintPierArrival(), FRONT = PIER_STANDS[PIER_FRONT].at, START = PIER_FOOT - OVER;
const { w: W, h: H } = ARRIVAL;
/** The colour at a place, its row counted as the view does: from under the open sky over it. */
const at = (x: number, y: number): number => picture.pixels[(y + OVER) * W + x]!;
const share = (run: readonly number[], [x0, y0, x1, y1]: readonly [number, number, number, number]): number => {
  const places = new Set(run);
  let n = 0;
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) if (places.has(at(x, y))) n++;
  return n / ((x1 - x0) * (y1 - y0));
};

describe('the look up at the statue from the platform', () => {
  it('is one tall picture as wide as the screen, in colours its palette holds', () => {
    expect([picture.width, picture.height]).toEqual([W, H + OVER]);
    expect(PIER_TALL).toEqual({ w: W, h: H + OVER });
    expect(W).toBe(640);
    expect(H).toBeGreaterThan(2 * 360);
    const last = SHARED.at('day').length;
    expect(picture.pixels.every((c) => c > 0 && c < last)).toBe(true);
  });

  it('goes on without a jump from the walk round the platform: its lowest screen is that turn\'s picture', () => {
    const walk = paintPierRound(FRONT);
    expect(walk.pixels.every((c, i) => c === at(i % W, START + Math.floor(i / W)))).toBe(true);
    // and no seam shows where the two meet: the rock runs on over it
    const rgb = SHARED.at('day'), light = (x: number, y: number): number => { const c = rgb[at(x, y)]!; return 0.3 * ((c >> 16) & 255) + 0.59 * ((c >> 8) & 255) + 0.11 * (c & 255); };
    const step = (y: number): number => { let sum = 0; for (let x = 275; x < 415; x++) sum += Math.abs(light(x, y) - light(x, y - 1)); return sum; };
    const usual = Array.from({ length: 40 }, (_, k) => step(START - 20 + k)).reduce((a, b) => a + b) / 40;
    expect(step(START)).toBeLessThan(1.5 * usual);
  });

  it('holds her foot in the middle: raw rock on the platform, the pan out of sight of the lowest screen', () => {
    expect(share(CRAG_COLOURS, [280, 700, 405, 880])).toBeGreaterThan(0.97);
    expect(share([...CRAG_COLOURS, ...F.bush], [60, 990, 440, 1020])).toBeGreaterThan(0.95);
    expect(share([...F.crag, ...F.iron, ...F.lime.slice(0, 11)], [280, 700, 405, 880]), 'mostly grey, cold and warm').toBeGreaterThan(0.8);
    expect(share(F.rust, [200, 700, 450, 880]), 'rust only in the recesses').toBeLessThan(0.15);
    expect(share(F.crag.slice(0, 3), [200, 860, 450, 930]), 'near-black gaps between the blocks at her foot').toBeGreaterThan(0.03);
    expect(BELOW.spot([CUP.at[0], 10.2, CUP.at[2]])[1]).toBeLessThan(H - 360);
  });

  it('ends at the pan: seen from below, whole, with sky over it', () => {
    const [x, y] = BELOW.spot([CUP.at[0], CUP.bowl, CUP.at[2]]);
    expect(share([...F.iron, ...F.rust], [Math.round(x) - 60, Math.round(y) - 70, Math.round(x) + 60, Math.round(y) - 20])).toBeGreaterThan(0.9);
    expect(share([...F.crag, ...F.iron], [0, -OVER, W, 44])).toBe(0);
  });

  it('lets no speck of sea through the stone', () => {
    // what shows between blades of grass is no crack
    const sea = new Set<number>(F.sea), green = new Set(F.bush), grown = (x: number, y: number): boolean => [-2, -1, 0, 1, 2].some((dx) => [-2, -1, 0, 1, 2].some((dy) => green.has(at(x + dx, y + dy)))), specks: string[] = [];
    for (let y = BELOW.horizon + 2; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
      const wet = (dx: number, dy: number): boolean => sea.has(at(x + dx, y + dy));
      if (wet(0, 0) && !wet(-1, 0) && !wet(1, 0) && !wet(0, -1) && !wet(0, 1) && !grown(x, y)) specks.push(`${x},${y}`);
    }
    expect(specks).toEqual([]);
  });

  it('shows her as carved stone: no part of her face, arm or sleeve is one even tone', () => {
    const tones = ([x0, y0, x1, y1]: readonly [number, number, number, number]): number => { const seen = new Set<number>(); for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) seen.add(at(x, y)); return seen.size; };
    for (const box of [[298, 316, 314, 332], [346, 342, 366, 362], [276, 384, 296, 404]] as const) expect(tones(box)).toBeGreaterThanOrEqual(4);
  });

  it('hides the joint of hand and arm under a cuff: carved lines across the wrist, where the arm beside it has none', () => {
    const dark = new Set(F.crag.slice(0, 5)), lines = (x0: number, y0: number): number => { let n = 0; for (let y = y0; y < y0 + 12; y++) for (let x = x0; x < x0 + 12; x++) if (dark.has(at(x, y))) n++; return n; };
    expect(lines(410, 284)).toBeGreaterThan(20);
    expect(lines(384, 312)).toBeLessThan(6);
  });
});
