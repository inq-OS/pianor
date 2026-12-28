import { describe, expect, it } from 'vitest';
import { bowlAt, BOWL } from './pierBelowHer.ts';
import { paintPierBeside } from './pierBeside.ts';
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
    const [x, y] = BESIDE.spot([BOWL.x, bowlAt(0), BOWL.z]);
    expect(y).toBeLessThan(H - 2 * 360 + 100);
    expect(share([...F.iron, ...F.rust], [Math.round(x) - 10, Math.round(y) - 60, Math.round(x) + 50, Math.round(y) - 20])).toBeGreaterThan(0.9);
    expect(share([...F.iron, ...F.rust], [0, H - 360, W / 4, H - 260])).toBeLessThan(0.02);
    expect(share([...F.crag, ...F.iron], [0, 0, W, 40])).toBe(0);
  });
});
