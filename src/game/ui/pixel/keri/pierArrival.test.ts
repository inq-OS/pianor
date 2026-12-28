import { describe, expect, it } from 'vitest';
import { paintPierArrival } from './pierArrival.ts';
import { CUP } from './pierHold.ts';
import { OVER } from './pierClose.ts';
import { CRAG_COLOURS } from './pierCrag.ts';
import { F, SHARED } from './pierInks.ts';
import { ARRIVAL, BELOW } from './pierSculpt.ts';

const picture = paintPierArrival();
const { w: WIDE, h: H } = ARRIVAL, W = BELOW.w, ASIDE = (WIDE - W) / 2;
/** The colour at a place, its column counted from the left of the statue's own screen, its row as the view does: from under the open sky over it. */
const at = (x: number, y: number): number => picture.pixels[(y + OVER) * WIDE + x + ASIDE]!;
const share = (run: readonly number[], [x0, y0, x1, y1]: readonly [number, number, number, number]): number => {
  const places = new Set(run);
  let n = 0;
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) if (places.has(at(x, y))) n++;
  return n / ((x1 - x0) * (y1 - y0));
};

describe('the arrival at the foot of the statue', () => {
  it('is one picture two screens wide and more than two high, in colours its palette holds', () => {
    expect([picture.width, picture.height]).toEqual([WIDE, H + OVER]);
    expect(WIDE).toBe(2 * 640);
    expect(H).toBeGreaterThan(2 * 360);
    const last = SHARED.at('day').length;
    expect(picture.pixels.every((c) => c > 0 && c < last)).toBe(true);
  });

  it('starts lowest at the left with the stairs and pans to the boat, sea on both sides of the platform', () => {
    expect(share(F.crag, [-60, 800, 90, 890]), 'the stairs').toBeGreaterThan(0.8);
    expect(share(F.sea, [-ASIDE, 780, -260, 880]), 'the sea at the left').toBeGreaterThan(0.98);
    expect(share(F.boards, [840, 880, 920, 915]), 'the boat').toBeGreaterThan(0.6);
    expect(share(F.iron, [702, 865, 742, 880]), 'the bollard it is tied to').toBeGreaterThan(0.6);
  });

  it('holds her foot in the middle: raw rock on the platform, the pan out of sight of the lowest screen', () => {
    expect(share(CRAG_COLOURS, [200, 700, 450, 880])).toBeGreaterThan(0.98);
    expect(share(F.crag, [60, 960, 600, 1000])).toBeGreaterThan(0.95);
    expect(share(F.crag, [200, 700, 450, 880]), 'mostly its own grey').toBeGreaterThan(0.5);
    expect(BELOW.spot([CUP.at[0], 10.2, CUP.at[2]])[1]).toBeLessThan(H - 360);
  });

  it('ends at the pan: seen from below, whole, with sky over it', () => {
    const [x, y] = BELOW.spot([CUP.at[0], CUP.bowl, CUP.at[2]]);
    expect(share([...F.iron, ...F.rust], [Math.round(x) - 60, Math.round(y) - 70, Math.round(x) + 60, Math.round(y) - 20])).toBeGreaterThan(0.9);
    expect(share([...F.crag, ...F.iron], [0, -OVER, W, 60])).toBe(0);
  });

  it('lets no speck of sea through the stone, up to where the boat lies', () => {
    const sea = new Set<number>(F.sea), specks: string[] = [];
    for (let y = BELOW.horizon + 2; y < H - 1; y++) for (let x = 1 - ASIDE; x < W + 120; x++) {
      const wet = (dx: number, dy: number): boolean => sea.has(at(x + dx, y + dy));
      if (wet(0, 0) && !wet(-1, 0) && !wet(1, 0) && !wet(0, -1) && !wet(0, 1)) specks.push(`${x},${y}`);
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
