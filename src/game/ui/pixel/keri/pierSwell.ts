import type { Bitmap } from '../bitmap.ts';
import type { WindWay } from '../paint/motion.ts';
import { hash2, noise2 } from '../paint/noise.ts';

/**
 * The light on the swell round the pier, lit as the game runs (d156): every place of the painted sea has a moment of its own, and
 * neighbours along a row have nearly the same one, so a pale stroke is born, slides with the wind, stretches and goes, longer toward
 * the viewer. Worked out once from the picture; a frame only looks up which moments are lit now.
 */
export interface Swell { readonly at: Uint32Array; readonly moment: Uint8Array; readonly lit: Uint8Array }

/** How many of the 256 moments are lit at a time, and how long the round of them takes, in milliseconds. */
const LIT = 20, ROUND = 7600;

/** Finds the sea in a picture under row `horizon`: every pixel in a colour of `sea` (dark to light). */
export function swellOf({ width, height, pixels }: Bitmap, sea: readonly number[], horizon: number, way: WindWay): Swell {
  const tone = new Map(sea.map((c, k) => [c, k])), at: number[] = [], moment: number[] = [], lit: number[] = [];
  for (let y = horizon + 3; y < height; y++) {
    const near = (y - horizon) / (height - horizon), long = 7 + 26 * near, own = 256 * hash2(y >> (near > 0.4 ? 1 : 0), 3, 911);
    for (let x = 0; x < width; x++) {
      const i = y * width + x, k = tone.get(pixels[i]!);
      if (k === undefined || k >= sea.length - 3) continue;
      at.push(i);
      moment.push((own + 620 * noise2(x / long, y / (1.2 + 1.6 * near), 912) - (way * x) / 3 + 1024) & 255);
      lit.push(sea[k + 2]!);
    }
  }
  return { at: Uint32Array.from(at), moment: Uint8Array.from(moment), lit: Uint8Array.from(lit) };
}

/** Lays the strokes lit at `time` into `out`, which is as large as the picture; the rest of it is left. */
export function laySwell(out: Uint8Array, { at, moment, lit }: Swell, time: number): void {
  const now = Math.floor(((time % ROUND) / ROUND) * 256);
  for (let n = 0; n < at.length; n++) if (((moment[n]! + now) & 255) < LIT) out[at[n]!] = lit[n]!;
}
