import { describe, expect, it } from 'vitest';
import { BACK, CUP, paintPierBeside } from './pierBeside.ts';
import { CRAG_COLOURS } from './pierCrag.ts';
import { F, SHARED } from './pierInks.ts';
import { BESIDE } from './pierSculpt.ts';

const picture = paintPierBeside();
const { w: W, h: H } = BESIDE;
const share = (run: readonly number[], [x0, y0, x1, y1]: readonly [number, number, number, number]): number => {
  const places = new Set(run);
  let n = 0;
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) if (places.has(picture.pixels[y * W + x]!)) n++;
  return n / ((x1 - x0) * (y1 - y0));
};

describe('the look at the statue from the ledge at her side', () => {
  it('is one tall picture as wide as the screen, in colours its palette holds', () => {
    expect([picture.width, picture.height]).toEqual([W, H]);
    expect(W).toBe(640);
    expect(H).toBeGreaterThan(2 * 360);
    const last = SHARED.at('day').length;
    expect(picture.pixels.every((c) => c > 0 && c < last)).toBe(true);
  });

  it('starts on a ledge one can stand on: bare pale rock to the left of her foot, none of the rust and slate of the face under it', () => {
    expect(share(F.crag, [0, 772, 150, 804])).toBeGreaterThan(0.97);
    expect(share(CRAG_COLOURS, [0, 840, 400, 910])).toBeGreaterThan(0.98);
  });

  it('keeps her belt, her head and the pan over the start screen, for the climb', () => {
    const [x, y] = BESIDE.spot([CUP.at[0], CUP.rim, CUP.at[2]]);
    expect(y).toBeLessThan(H - 2 * 360);
    expect(share([...F.iron, ...F.rust, ...F.patina], [Math.round(x) - BACK - 60, Math.round(y) - 10, Math.round(x) - BACK + 60, Math.round(y) + 10])).toBeGreaterThan(0.9);
    expect(share([...F.iron, ...F.rust], [0, H - 360, W / 4, H - 260])).toBeLessThan(0.02);
    expect(share([...F.crag, ...F.iron], [0, 0, W, 40])).toBe(0);
  });

  it('shows all of the pan: none of it is cut off by the edge of the picture', () => {
    const reach = [...Array(96).keys()].map((k) => BESIDE.spot([CUP.at[0] + CUP.wide * Math.cos(k / 15.3), CUP.rim - 0.16, CUP.at[2] + CUP.wide * Math.sin(k / 15.3)])[0]);
    expect(Math.max(...reach) - BACK).toBeLessThan(W - 4);
  });
});
