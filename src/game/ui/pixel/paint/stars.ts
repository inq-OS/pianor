import { hash2 } from './noise.ts';

/**
 * The stars of a night sky, as the 1991 game scatters them (projects/painter/vocabulary/sky.md, "Stars"): about one
 * star per 330 of its pixels, which is one per 1300 of our fine pixels (a pixel of its 320-wide pictures is 2 x 2 of
 * ours); about half small dabs of pale blue, half crosses with a near-white heart and four arms a tone darker, one or
 * two in a picture bigger again; in loose clusters of two to four rather than an even sprinkle; only in the dark part
 * of the sky (from `top` down to `bottom`), never down into the glow over the horizon.
 *
 * Seeded by the place (`seed`), so a picture is the same each time it is painted. `put` lays a colour of `star`:
 * `star[0]` the bright tone, `star[1]` the faint one.
 */
export interface StarSky {
  /** The columns the sky spans, `x0` included and `x1` not. */
  x0: number;
  x1: number;
  /** The rows the stars may stand in: from the top of the sky down to where it grows too light for them. */
  top: number;
  bottom: number;
  seed: number;
}

/**
 * How far down the sky the stars reach, as a share of the sky's height: below it the night sky's glow band begins
 * (MI2's stars stop where the sky passes about L* 35).
 */
export const STAR_SKY = 0.55;

/** Fine pixels per star, on average (MI2: 300 to 370 of its pixels per star, each 2 x 2 of ours). */
export const STAR_AREA = 1300;
/** One cell holds a cluster; it is the area of this many stars. */
const PER_CELL = 2;

export function starField(sky: StarSky, star: readonly number[], put: (x: number, y: number, colour: number) => void): number {
  const { x0, x1, top, bottom, seed } = sky;
  const cell = Math.round(Math.sqrt(STAR_AREA * PER_CELL));
  const bright = star[0]!, faint = star[1]!;
  const block = (x: number, y: number, colour: number): void => {
    for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [1, 1]] as const) if (x + dx >= x0 && x + dx < x1 && y + dy >= top && y + dy < bottom) put(x + dx, y + dy, colour);
  };
  const cross = (x: number, y: number, arm: number): void => {
    block(x, y, bright);
    for (let a = 1; a <= arm; a++) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) block(x + dx * 2 * a, y + dy * 2 * a, faint);
  };
  let laid = 0, biggest = 0;
  for (let gy = top; gy < bottom; gy += cell) for (let gx = x0; gx < x1; gx += cell) {
    // a cell holds 0 to 4 stars (2 on average), close together round one spot
    const roll = hash2(gx, gy, seed);
    const count = roll < 0.2 ? 0 : roll < 0.4 ? 1 : roll < 0.7 ? 2 : roll < 0.9 ? 3 : 4;
    const cx = gx + Math.floor(hash2(gx, gy, seed + 1) * cell), cy = gy + Math.floor(hash2(gx, gy, seed + 2) * cell);
    for (let k = 0; k < count; k++) {
      // 10 to 20 fine pixels from the cluster's spot (5 to 10 of MI2's), the first star on it
      const turn = hash2(gx + k, gy, seed + 3) * Math.PI * 2, far = k === 0 ? 0 : 10 + hash2(gx, gy + k, seed + 4) * 10;
      const x = Math.round((cx + Math.cos(turn) * far) / 2) * 2, y = Math.round((cy + Math.sin(turn) * far) / 2) * 2;
      if (x < x0 || x >= x1 || y < top || y + 1 >= bottom) continue;
      const kind = hash2(x, y, seed + 5), big = kind > 0.985 && biggest < 2;
      if (big) biggest++;
      // half are a small dab, half a cross with a bright heart; the biggest have arms twice as long
      if (kind < 0.5) block(x, y, faint);
      else cross(x, y, big ? 2 : 1);
      laid++;
    }
  }
  return laid;
}
