import { describe, expect, it } from 'vitest';
import { BACK, HELD, paintPierBeside } from './pierBeside.ts';
import { OVER } from './pierClose.ts';
import { CRAG_COLOURS } from './pierCrag.ts';
import { CUP } from './pierHold.ts';
import { F, SHARED } from './pierInks.ts';
import { BESIDE } from './pierBesideHead.ts';

const picture = paintPierBeside();
const { w: W, h: H } = BESIDE;
/** The colour at a place, its row counted as the view does: from under the open sky over it. */
const at = (x: number, y: number): number => picture.pixels[(y + OVER) * W + x]!;
const share = (run: readonly number[], [x0, y0, x1, y1]: readonly [number, number, number, number]): number => {
  const places = new Set(run);
  let n = 0;
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) if (places.has(at(x, y))) n++;
  return n / ((x1 - x0) * (y1 - y0));
};

describe('the look at the statue from the ledge at her side', () => {
  it('is one tall picture as wide as the screen, in colours its palette holds', () => {
    expect([picture.width, picture.height]).toEqual([W, H + OVER]);
    expect(W).toBe(640);
    expect(H).toBeGreaterThan(2 * 360);
    const last = SHARED.at('day').length;
    expect(picture.pixels.every((c) => c > 0 && c < last)).toBe(true);
  });

  it('starts on a shoulder of the rock one can stand on, nearly level, to the left of her foot', () => {
    // the first row of rock from the sea down, at both ends of the place where the player stands
    const top = (x: number): number => { let y = 700; while (y < H && !F.crag.slice(0, 2).includes(at(x, y)) && !(F.crag.includes(at(x, y)) && F.crag.includes(at(x, y + 6)))) y++; return y; };
    expect(top(60)).toBeLessThan(H - 30);
    expect(Math.abs(top(60) - top(180))).toBeLessThan(45);
    expect(share(CRAG_COLOURS, [60, H - 12, 400, H])).toBeGreaterThan(0.98);
  });

  it('keeps her belt, her head and the pan over the start screen, for the climb', () => {
    const [x, y] = HELD.spot([CUP.at[0], CUP.rim, CUP.at[2]]);
    expect(y).toBeLessThan(H - 2 * 360);
    expect(share([...F.iron, ...F.rust], [Math.round(x) - BACK - 60, Math.round(y) - 10, Math.round(x) - BACK + 60, Math.round(y) + 10])).toBeGreaterThan(0.9);
    expect(share([...F.iron, ...F.rust], [0, H - 360, W / 4, H - 260])).toBeLessThan(0.02);
    expect(share([...F.crag, ...F.iron], [0, 0, W, 40])).toBe(0);
  });

  it('holds the chalice level: its pan and its foot reach as far down on the left as on the right', () => {
    for (const [r, y] of [[CUP.wide, CUP.rim - 0.16], [CUP.stem[1]![0], CUP.stem[1]![1]]] as const) {
      const round = [...Array(720).keys()].map((k) => HELD.spot([CUP.at[0] + r * Math.cos(k * Math.PI / 360), y, CUP.at[2] + r * Math.sin(k * Math.PI / 360)]));
      const left = round.reduce((a, p) => (p[0] < a[0] ? p : a)), right = round.reduce((a, p) => (p[0] > a[0] ? p : a));
      expect(Math.abs(left[1] - right[1])).toBeLessThan(1);
    }
  });

  it('shows all of the pan: none of it is cut off by the edge of the picture', () => {
    const reach = [...Array(96).keys()].map((k) => HELD.spot([CUP.at[0] + CUP.wide * Math.cos(k / 15.3), CUP.rim - 0.16, CUP.at[2] + CUP.wide * Math.sin(k / 15.3)])[0]);
    expect(Math.max(...reach) - BACK).toBeLessThan(W - 4);
  });

  it('lets the rings under the foot glow very faintly while the fire burns, and only then', () => {
    const ember = new Set<number>(F.ember), night = paintPierBeside('night'), [x, y] = HELD.spot([CUP.at[0], 10.2, CUP.at[2]]);
    const warm = ({ pixels }: { pixels: Uint8Array }): number[] => { const found: number[] = []; for (let py = Math.round(y) - 22; py < y + 22; py++) for (let px = Math.round(x) - BACK - 52; px < x - BACK + 52; px++) { const c = pixels[(py + OVER) * W + px]!; if (ember.has(c)) found.push(F.ember.indexOf(c)); } return found; };
    expect(warm(picture)).toEqual([]);
    expect(warm(night).length).toBeGreaterThan(60);
    expect(Math.max(...warm(night)), 'only the darkest embers').toBeLessThan(F.ember.length * 0.2);
    // the tallest flame has sky over it
    expect([...night.pixels.subarray(0, 4 * W)].filter((c) => F.ember.indexOf(c) > 3).length).toBeLessThan(20);
  });
});
