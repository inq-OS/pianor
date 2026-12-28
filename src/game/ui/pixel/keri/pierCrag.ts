import { clamp01 } from '../paint/ease.ts';
import { hash2, noise2 } from '../paint/noise.ts';
import { F, of } from './pierInks.ts';

/**
 * The raw rock of the boulder the woman is carved from, after the grey cliffs of the 1991 game (atlas `cliff`, rooms 1-058 and
 * 1-059): angular blocks in beds that slope across the whole boulder, each cut in a few flat planes, dark gaps of very unlike width
 * between them; the sun's side nearly white, the other nearly black with only its upper edges brushed in; short loaded strokes that
 * follow each block; cold and warm greys side by side, rust in the recesses, ochre and lichen on the ledges.
 */

/** What a place of the rock is painted with: which run, and how light. */
export interface Crag { stone: Stone; tone: number }
type Stone = 'crag' | 'rust' | 'slate' | 'violet' | 'ochre' | 'lichen';
const RUNS: Readonly<Record<Stone, readonly number[]>> = { crag: F.crag, rust: F.rust, slate: F.iron, violet: F.lime.slice(0, 11), ochre: F.tan.slice(3), lichen: F.far };
/** Every colour raw rock is painted with. */
export const CRAG_COLOURS: readonly number[] = [...new Set(Object.values(RUNS).flat())];
export const cragInk = ({ stone, tone }: Crag): number => of(RUNS[stone], clamp01(tone));

/** How thick the beds are, from the top down, in pixels of the close-up; they begin again after the last. */
const BEDS = [46, 30, 62, 38, 54, 24, 70, 34, 50] as const, DEEP = BEDS.reduce((sum, n) => sum + n, 0);
/** The bed at a depth: its number, and how far below its top and over its foot the place lies. */
function bedAt(v: number): { bed: number; top: number; foot: number } {
  const round = Math.floor(v / DEEP);
  let left = v - round * DEEP, k = 0;
  while (left >= BEDS[k]!) left -= BEDS[k++]!;
  return { bed: round * BEDS.length + k, top: left, foot: BEDS[k]! - left };
}
/** The block of a bed: its number, and how far in from its left and from its right side; wide ones and narrow ones, no even run of either. */
function blockAlong(u: number, bed: number): { block: number; left: number; right: number } {
  const field = 78, slide = 61 * hash2(bed, 1, 502), at = (k: number): number => (k + 0.8 * (hash2(k, bed, 501) - 0.5)) * field + slide;
  let k = Math.floor((u - slide) / field) - 1;
  while (at(k + 1) <= u) k++;
  const a = at(k), c = at(k + 1), mid = a + (c - a) * (0.3 + 0.4 * hash2(k, bed, 503));
  // some are cracked through once more
  if (c - a > 84 && hash2(k, bed, 504) > 0.35) return u < mid ? { block: 2 * k, left: u - a, right: mid - u } : { block: 2 * k + 1, left: u - mid, right: c - u };
  return { block: 2 * k, left: u - a, right: c - u };
}

/** A place on the rock: which block, how far in from each of its sides and from its nearest one with the corners broken off (`edge`), all in the close-up's pixels. */
interface Lies { u: number; v: number; bed: number; block: number; left: number; right: number; top: number; foot: number; edge: number }
/** Where in its blocks a place of the rock lies; `dip`: how far the beds have sunk there. */
function lies(x: number, y: number, dip: number): Lies {
  // two old faults, where the beds have slipped against each other
  const slip = (x + 0.35 * y > -52 ? 17 : 0) + (x - 0.2 * y > 74 ? -23 : 0), v = y + dip + slip + 7 * (noise2(x / 30, y / 40, 505) - 0.5) + 2.4 * (noise2(x / 5, y / 5, 506) - 0.5) + 400;
  // the joints fall steeply, all leaning much the same way
  const { bed, top, foot } = bedAt(v), u = x + 0.34 * y + 0.5 * (top - foot) * (hash2(bed, 2, 507) - 0.5) + 2.6 * (noise2(x / 6, y / 6, 508) - 0.5) + 900, { block, left, right } = blockAlong(u, bed);
  // no edge runs level or plumb, and a corner is broken off here and there
  const h = (n: number): number => hash2(block * 7 + n, bed, 520), t = top - 3 * h(1) * (left / (left + right)), f = foot - 3 * h(2) * (right / (left + right)), broken = (n: number, p: number, q: number): number => 0.75 * (p + q) - (h(n) > 0.72 ? 11 * h(n + 4) : 1.5);
  return { u, v, bed, block, left, right, top: t, foot: f, edge: Math.min(left, right, t, f, broken(3, left, t), broken(4, right, t), broken(5, left, f), broken(6, right, f)) };
}
/** How wide the gap round a block gapes at a place: a hair here, a dark cleft there. */
const gapAt = ({ u, v, bed, block }: Lies): number => 0.5 + 5 * Math.max(0, noise2(u / 19, v / 19, 521) - 0.46) + (hash2(block, bed, 522) > 0.8 ? 1 : 0);
/** How far a block stands out of the rock (below 0: it lies back), from -1 to 1; the gaps are sunk. */
export function reliefAt(x: number, y: number, dip: number): number {
  const at = lies(x, y, dip), own = hash2(at.block, at.bed, 523) * 2 - 1;
  return own * clamp01(at.edge / 7) - 0.5 * clamp01(1 - at.edge / 5);
}

/**
 * The plane of a block a place lies on: lighter or darker than its face. The mason of this rock was the frost: each block has a face and
 * some of four broken edges, wide or narrow or missing; the upper and the left ones turn to the sun, the others from it.
 */
function planeAt({ bed, block, left, right, top, foot }: Lies): number {
  const h = (n: number): number => hash2(block * 5 + n, bed, 524), wide = left + right, high = top + foot, edge = (n: number, inner: number, all: number): number => (h(n) > 0.24 ? inner / (all * (0.1 + 0.3 * h(n + 10))) : 9);
  const sides = [edge(1, top, high), edge(2, left, wide), edge(3, right, wide), edge(4, foot, high)], least = Math.min(...sides);
  return least >= 1 ? 0 : [0.2, 0.12, -0.18, -0.24][sides.indexOf(least)]!;
}
/** Which stone a dab of paint is: greys, cold and warm side by side, the odd rust in a recess and lichen on a ledge. */
function dabbed({ u, v, top, foot, bed, block }: Lies, tone: number, plane: number, sunny: boolean, near: boolean): Crag {
  const where = noise2(u / 64, v / 34, 515), dab = noise2(u / 9, v / 3.6, 516), cold = noise2(u / 30 + 9, v / 14, 517) + 0.5 * (dab - 0.5) + 0.24 * (hash2(block, bed, 518) - 0.5), t = clamp01(tone);
  if (where > 0.66 && Math.min(top, foot) < 3 + 15 * noise2(u / 15, bed, 519) && dab + 0.5 * noise2(u / 5, v / 2, 528) > 0.62) return { stone: 'rust', tone: 0.08 + 0.7 * t };
  if (near && sunny && plane > 0 && where < 0.34 && top < 16 && dab > 0.44) return dab > 0.66 ? { stone: 'ochre', tone: t * 0.9 } : { stone: 'lichen', tone: t * 0.72 };
  if (cold > 0.62) return t > 0.5 ? { stone: 'violet', tone: t + 0.05 } : { stone: 'slate', tone: t * 1.3 };
  if (cold < 0.34 && t < 0.52) return { stone: 'slate', tone: t * 1.3 };
  return !sunny && t > 0.34 ? { stone: cold > 0.5 ? 'violet' : 'slate', tone: cold > 0.5 ? t : t * 1.4 } : { stone: 'crag', tone: t };
}
/**
 * The rock at a place, `x` and `y` in pixels of the close-up from the middle of the boulder's top; `light` tells how light
 * the boulder's great masses are at a place, and is asked at each block's own middle: a block is lit as one, more (`asOne` near 1) or less. `px`: how many of the
 * close-up's pixels one of the picture's stands for; `dip`: how far the beds have sunk at the place; from far off the gaps are at least a pixel of the picture wide.
 */
export function cragAt(x: number, y: number, light: (x: number, y: number) => number, { asOne = 0.6, px = 1, dip = 0.24 * x - 34 * (x / 215) ** 2 }: { asOne?: number; px?: number; dip?: number } = {}): Crag {
  const at = lies(x, y, dip), { u, v, bed, block, left, right, top, foot, edge } = at, own = hash2(block, bed, 509);
  const seen = asOne * light(x + (right - left) / 2, y + (foot - top) / 2) + (1 - asOne) * light(x, y), sunny = seen + 0.1 * (own - 0.5) > 0.47, plane = planeAt(at);
  // the sun's side pale, the other nearly black: there is little between them
  const mass = sunny ? 0.6 + 0.7 * (seen - 0.44) : 0.33 + 0.5 * (seen - 0.3), gap = Math.max(gapAt(at), px > 1 ? 0.8 * px : 0);
  if (edge < gap) return { stone: 'crag', tone: edge < 0.4 * gap ? 0.03 : (sunny ? 0.16 : 0.08) + 0.14 * noise2(u / 5, v / 5, 525) };
  // the brush: short loaded strokes side by side that sag with the block, a dark hair with a pale one under it now and then
  const sag = v - 9 * ((left - right) / (left + right)) ** 2 * (0.4 + own), dab = noise2(u / 12 + 7 * own, sag / 3.1, 513), fleck = noise2(u / 3.4, sag / 1.7, 514), hair = noise2(u / 26 + 3 * own, sag / 6.5, 526) - 0.5;
  const cracked = px === 1 && noise2(u / 18, v / 13, 527) > 0.6;
  if (cracked && Math.abs(hair) < 0.024 && edge > 4) return { stone: 'crag', tone: mass - 0.38 };
  const stroke = (dab > 0.62 ? 0.13 : dab < 0.36 ? -0.12 : 0) + (fleck > 0.78 ? 0.09 : fleck < 0.2 ? -0.09 : 0) + (cracked && hair > 0.02 && hair < 0.055 ? 0.16 : 0);
  if (sunny) return dabbed(at, mass + 1.05 * plane + stroke + 0.14 * (own - 0.5), plane, true, px === 1);
  // in the shade only the edges that face the sky are brushed in, broken, cold
  const rim = plane > 0 && dab > 0.36 ? 0.12 + 0.7 * plane : 0;
  return dabbed(at, mass + 0.4 * plane + rim + 0.7 * stroke, plane, false, false);
}
