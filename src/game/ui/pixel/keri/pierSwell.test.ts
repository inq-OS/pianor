import { describe, expect, it } from 'vitest';
import { BREATH, breath } from './pierBreath.ts';
import { laySwell, swellOf } from './pierSwell.ts';

/** A picture of sky (1), stone (2) on its left side and sea in the tones 10 to 15 (dark to light). */
const W = 60, H = 50, HORIZON = 10, SEA = [10, 11, 12, 13, 14, 15];
const picture = { width: W, height: H, pixels: Uint8Array.from({ length: W * H }, (_, i) => (i < W * HORIZON ? 1 : i % W < 12 ? 2 : 10 + (i % 3))) };
const swell = swellOf(picture, SEA, HORIZON, 1);
const lit = (time: number): number[] => { const out = new Uint8Array(W * H); laySwell(out, swell, time); return [...out.keys()].filter((i) => out[i]); };

describe('the live water round the pier (ft_1_19.AC14)', () => {
  it('ft_1_19.AC14 the swell\'s strokes lie on the sea alone, lighter than what is painted there, and move on', () => {
    const now = lit(0), out = new Uint8Array(W * H);
    laySwell(out, swell, 0);
    expect(now.length).toBeGreaterThan(20);
    for (const i of now) { expect(picture.pixels[i]!).toBeGreaterThanOrEqual(10); expect(out[i]!).toBeGreaterThan(picture.pixels[i]!); }
    expect(lit(900)).not.toEqual(now);
  });

  it('ft_1_19.AC14 most of the sea stands as it is painted at any time, and the strokes never all go out', () => {
    for (let t = 0; t < 8000; t += 500) { expect(lit(t).length).toBeGreaterThan(0); expect(lit(t).length).toBeLessThan((W - 12) * (H - HORIZON) * 0.25); }
  });

  it('ft_1_19.AC14 the breath out of the deep stays in its box and is not there all the time', () => {
    let quiet = 0;
    for (let t = 0; t < 60_000; t += 250) {
      let n = 0;
      breath((x, y, light) => { n++; expect(x >= BREATH.x && x < BREATH.x + BREATH.w && y >= BREATH.y && y < BREATH.y + BREATH.h).toBe(true); expect(light > 0 && light <= 1).toBe(true); }, t);
      if (n < 60) quiet++;
    }
    expect(quiet).toBeGreaterThan(0);
  });
});
