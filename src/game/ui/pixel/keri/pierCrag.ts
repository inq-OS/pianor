import { clamp01 } from '../paint/ease.ts';
import { fbm, hash2, noise2 } from '../paint/noise.ts';
import { F, of } from './pierInks.ts';

/**
 * The raw rock of the boulder the woman is carved from, after the grey cliffs of the 1991 game (atlas `cliff`, rooms 1-058 and
 * 1-059): beds that slope across the whole boulder, each broken into blocks of very unlike width, a ledge with a lit top where
 * one bed stands out over the next and deep shade under it, brush strokes along the bed; and more than one colour of stone:
 * slate and violet in the shade, rust under the ledges, ochre and lichen on them, a cold light on some faces.
 */

/** What a place of the rock is painted with: which run, and how light. */
export interface Crag { stone: Stone; tone: number }
type Stone = 'crag' | 'rust' | 'slate' | 'violet' | 'ochre' | 'lichen';
const RUNS: Readonly<Record<Stone, readonly number[]>> = { crag: F.crag, rust: F.rust, slate: F.iron, violet: F.lime.slice(0, 11), ochre: F.tan.slice(3), lichen: F.far };
/** Every colour raw rock is painted with. */
export const CRAG_COLOURS: readonly number[] = [...new Set(Object.values(RUNS).flat())];
export const cragInk = ({ stone, tone }: Crag): number => of(RUNS[stone], clamp01(tone));

/** How thick the beds are, from the top down, in pixels of the close-up; they begin again after the last. */
const BEDS = [34, 13, 58, 22, 41, 11, 66, 24, 48, 16, 37] as const, DEEP = BEDS.reduce((sum, n) => sum + n, 0);
/** The bed at a depth: its number, and how far below its top and over its foot the place lies. */
function bedAt(v: number): { bed: number; top: number; foot: number } {
  const round = Math.floor(v / DEEP);
  let left = v - round * DEEP, k = 0;
  while (left >= BEDS[k]!) left -= BEDS[k++]!;
  return { bed: round * BEDS.length + k, top: left, foot: BEDS[k]! - left };
}
/** The block of a bed: its number, how far in from its left and from its right side; three wide ones to each narrow one or so. */
function blockAlong(u: number, bed: number): { block: number; left: number; right: number; wide: number } {
  const field = 74, at = (k: number): number => (k + 0.9 * (hash2(k, bed, 501) - 0.5)) * field + 31 * hash2(bed, 1, 502);
  let k = Math.floor((u - 31 * hash2(bed, 1, 502)) / field) - 1;
  while (at(k + 1) <= u) k++;
  const a = at(k), c = at(k + 1), mid = a + (c - a) * (0.3 + 0.4 * hash2(k, bed, 503));
  // some are cracked through once more
  if (c - a > 70 && hash2(k, bed, 504) > 0.4) return u < mid ? { block: 2 * k, left: u - a, right: mid - u, wide: mid - a } : { block: 2 * k + 1, left: u - mid, right: c - u, wide: c - mid };
  return { block: 2 * k, left: u - a, right: c - u, wide: c - a };
}

/** Which stone a place shows, off the cracks and ledge tops. */
interface Spot { x: number; v: number; tone: number; stroke: number; dab: number; top: number; sunny: boolean; shade: number; near: boolean }
function coloured({ x, v, tone: lit, stroke, dab, top, sunny, shade, near }: Spot): Crag {
  // under a ledge that stands out lies its shade, and the rust the rain washes out of the rock
  const where = noise2(x / 58, v / 40, 515) + 0.3 * stroke, cold = noise2(x / 70 + 9, v / 34, 516) + 0.36 * stroke;
  const tone = lit - 0.32 * shade;
  if (where > 0.645 && (shade > 0.2 || dab > 0.78)) return { stone: 'rust', tone: tone * 0.9 + 0.06 };
  if (near && sunny && where < 0.36 && top < 9 && dab > 0.5) return { stone: 'lichen', tone: tone * 0.6 };
  if (cold > 0.62) return sunny ? { stone: 'violet', tone: tone * 0.96 + 0.1 } : { stone: 'slate', tone: tone * 1.35 };
  return { stone: 'crag', tone: Math.round(clamp01(tone) * 11) / 11 };
}
/**
 * The rock at a place, `x` and `y` in pixels of the close-up from the middle of the boulder's top; `light` tells how light
 * the boulder's great masses are at a place, and is asked at each block's own middle: a block is lit as one, more (`asOne` near 1) or less. `px`: how many of the
 * close-up's pixels one of the picture's stands for; `dip`: how far the beds have sunk at the place; from far off only the ledges that stand out are left, their lines a whole pixel wide.
 */
export function cragAt(x: number, y: number, light: (x: number, y: number) => number, { asOne = 0.6, px = 1, dip = 0.24 * x - 34 * (x / 215) ** 2 }: { asOne?: number; px?: number; dip?: number } = {}): Crag {
  // two old faults, where the beds have slipped against each other
  const slip = (x + 0.35 * y + 8 * (noise2(y / 14, 1, 517) - 0.5) > -52 ? 15 : 0) + (x - 0.2 * y + 8 * (noise2(y / 14, 2, 517) - 0.5) > 74 ? -21 : 0);
  const bend = dip + slip + 16 * (noise2(x / 44, y / 60, 505) - 0.5) + 5 * (noise2(x / 9, y / 9, 506) - 0.5), v = y + bend + 400, { bed, top, foot } = bedAt(v), u = x + 0.4 * y * (hash2(bed, 2, 507) - 0.35) + 9 * (noise2(y / 11, bed, 508) - 0.5) + 900, { block, left, right, wide } = blockAlong(u, bed);
  const own = hash2(block, bed, 509), out = hash2(bed, 3, 510) > 0.35, mass = asOne * light(x + (right - left) / 2, y + (foot - top) / 2) + (1 - asOne) * light(x, y), sunny = mass > 0.46, open = noise2(x / 17, y / 17, 511);
  // the cracks: between beds long and level, between blocks short and upright
  if (foot < (out ? Math.max(2.8, 1.3 * px) : px > 1 ? 0 : 1.2) && open > (out ? 0.24 : 0.48)) return { stone: 'crag', tone: 0.04 };
  if (right < (px > 1 ? 1.2 * px : 0.6 + 2.4 * noise2(y / 8, block, 512)) && noise2(y / 13, block, 518) > 0.26) return { stone: 'crag', tone: 0.06 };
  // the brush: strokes along the bed, a few near tones side by side
  const stroke = fbm(u / 17, v / 2.7 + 5 * own, 2, 513) - 0.5, dab = noise2(u / 13 + 7 * own, v / 4.5, 514), side = 6 * (noise2(y / 3, block, 519) - 0.5);
  const tone = mass + 0.2 * (own - 0.5) + 0.4 * stroke + (left + side < 0.2 * wide ? 0.1 : right + side < 0.26 * wide ? -0.13 : 0);
  if (out && top < Math.max(1.1 * px, 1.6 + 2.4 * dab)) return { stone: px === 1 && dab > 0.78 && sunny ? 'ochre' : 'crag', tone: sunny ? Math.max(0.74, tone + 0.2) : tone + 0.16 };
  return coloured({ x, v, tone, stroke, dab, top, sunny, shade: top < 12 && hash2(bed - 1, 3, 510) > 0.35 ? 1 - top / 12 : 0, near: px === 1 });
}
