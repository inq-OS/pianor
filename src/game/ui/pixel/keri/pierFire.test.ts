import { describe, expect, it } from 'vitest';
import { layPierFire, pierFireBurns, pierGlow } from './pierFire.ts';
import { F } from './pierInks.ts';
import { paintPier, PIER_W } from './pierPicture.ts';
import { PAN } from './pierStatue.ts';

const night = paintPier('night'), ember = new Set<number>(F.ember);
/** The picture with the fire of a moment, the wind held at `blow`. */
const lit = (blow: number, t = 9200): Uint8Array => { const out = night.pixels.slice(); layPierFire(out, night.fire, 'night', t, () => blow); return out; };
/** How many pixels of a box burn or are lit. */
const warm = (pic: Uint8Array, [x0, y0, x1, y1]: readonly [number, number, number, number]): number => { let n = 0; for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) if (ember.has(pic[y * PIER_W + x]!)) n++; return n; };

describe("the fire in the great pan", () => {
  it('burns in the dark only, and leaves the picture of the day alone', () => {
    expect([pierFireBurns('day'), pierFireBurns('dawn'), pierFireBurns('dusk'), pierFireBurns('night')]).toEqual([false, false, true, true]);
    const day = paintPier('day'), before = day.pixels.slice();
    expect(layPierFire(day.pixels, day.fire, 'day', 4000)).toEqual([]);
    expect(day.pixels).toEqual(before);
  });

  it('has room for its flames: none is cut off by the top of the picture', () => {
    for (let k = 0; k < 12; k++) expect(warm(lit(k % 2 ? 0.4 : -0.5, k * 1300), [0, 0, PIER_W, 1])).toBeLessThan(8);
  });

  it('never lights her or her boulder: the pan stands between', () => {
    for (const blow of [-1, 0, 1]) expect(warm(lit(blow), [296, PAN.y + 40, 320, 300])).toBe(0);
  });

  it("lights the sea on the side the wind blows it to, past the pan's shadow", () => {
    const left = [0, 200, 180, 340] as const, right = [440, 235, PIER_W, 340] as const;
    expect(warm(lit(-1), left)).toBeGreaterThan(2 * warm(lit(1), left));
    expect(warm(lit(1), right)).toBeGreaterThan(2 * warm(lit(-1), right));
  });

  it('glows in the air round its lamps', () => {
    const lamps = layPierFire(night.pixels.slice(), night.fire, 'night', 4000);
    expect(pierGlow(lamps, 'night').length).toBe(lamps.length);
  });
});
