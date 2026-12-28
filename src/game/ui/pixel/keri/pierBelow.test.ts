import { describe, expect, it } from 'vitest';
import { paintPierBelow } from './pierBelow.ts';
import { CUP } from './pierHold.ts';
import { OVER } from './pierClose.ts';
import { CRAG_COLOURS } from './pierCrag.ts';
import { F, SHARED } from './pierInks.ts';
import { BELOW } from './pierSculpt.ts';

const picture = paintPierBelow();
const { w: W, h: H } = BELOW;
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
    expect(W).toBe(640);
    expect(H).toBeGreaterThan(2 * 360);
    const last = SHARED.at('day').length;
    expect(picture.pixels.every((c) => c > 0 && c < last)).toBe(true);
  });

  it('starts at her foot: raw rock in the middle of the lowest screen, the platform under it, the pan out of sight', () => {
    expect(share(CRAG_COLOURS, [200, 700, 450, 880])).toBeGreaterThan(0.98);
    expect(share(F.crag, [160, 906, 600, 918])).toBeGreaterThan(0.95);
    expect(share(F.crag, [200, 700, 450, 880]), 'mostly its own grey').toBeGreaterThan(0.5);
    expect(share(F.iron, [270, H - 360, 400, H - 290])).toBeLessThan(0.02);
  });

  it('ends at the pan: seen from below, whole, with sky over it', () => {
    const [x, y] = BELOW.spot([CUP.at[0], CUP.bowl, CUP.at[2]]);
    expect(share([...F.iron, ...F.rust], [Math.round(x) - 60, Math.round(y) - 70, Math.round(x) + 60, Math.round(y) - 20])).toBeGreaterThan(0.9);
    expect(share([...F.crag, ...F.iron], [0, -OVER, W, 60])).toBe(0);
  });

  it('lets no speck of sea through the stone', () => {
    const sea = new Set<number>(F.sea), specks: string[] = [];
    for (let y = BELOW.horizon + 2; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
      const wet = (dx: number, dy: number): boolean => sea.has(at(x + dx, y + dy));
      if (wet(0, 0) && !wet(-1, 0) && !wet(1, 0) && !wet(0, -1) && !wet(0, 1)) specks.push(`${x},${y}`);
    }
    expect(specks).toEqual([]);
  });

  it('shows her as carved stone: no part of her face, arm or sleeve is one even tone', () => {
    const tones = ([x0, y0, x1, y1]: readonly [number, number, number, number]): number => { const seen = new Set<number>(); for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) seen.add(at(x, y)); return seen.size; };
    for (const box of [[298, 316, 314, 332], [346, 342, 366, 362], [276, 384, 296, 404]] as const) expect(tones(box)).toBeGreaterThanOrEqual(4);
  });
});
