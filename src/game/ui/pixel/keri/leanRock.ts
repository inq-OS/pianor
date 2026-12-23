import { clamp01 } from '../paint/ease.ts';
import { fbm, hash2, noise2 } from '../paint/noise.ts';

/**
 * A rock as the 1991 game paints its small ones, in the water and on the beach (`projects/painter/vocabulary/rocks.md`):
 * never a ball or a heap of balls but one leaning wedge of a few planes that meet in hard ridges, a pale slanted top, a
 * face to the light and a dark one from it, brushed along the planes, with a crack or two. They stand in small groups
 * that lean the same way.
 */

type Put = (x: number, y: number, colour: number) => void;
type Point = readonly [number, number];

export interface LeanRock {
  /** Its middle column, the row of its foot, its half width and its height in fine pixels. */
  x: number;
  foot: number;
  wide: number;
  high: number;
  /** How far its peak leans, -1 left to 1 right. */
  lean: number;
  seed: number;
  /** The water's pale tone, when it stands in water: broken strokes where the sea laps its foot. */
  foam?: number;
}

const inside = (shape: readonly Point[], x: number, y: number): boolean => {
  let odd = false;
  for (let i = 0, j = shape.length - 1; i < shape.length; j = i++) {
    const [ax, ay] = shape[i]!, [bx, by] = shape[j]!;
    if (ay > y !== by > y && x < ax + ((y - ay) * (bx - ax)) / (by - ay)) odd = !odd;
  }
  return odd;
};
/** How far a point lies from the line between two others. */
const off = (x: number, y: number, [ax, ay]: Point, [bx, by]: Point): number => {
  const t = clamp01(((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / ((bx - ax) ** 2 + (by - ay) ** 2 || 1));
  return Math.hypot(x - ax - t * (bx - ax), y - ay - t * (by - ay));
};

/** What lies round its foot: on the ground its shade, away from the light; in the water broken pale strokes where the sea laps. */
function around(put: Put, of: (t: number) => number, r: LeanRock): void {
  if (r.foam === undefined) {
    // its shade on the ground, away from the light
    for (let dx = -Math.round(1.35 * r.wide); dx < r.wide * 0.8; dx++) if (hash2(r.x + dx, r.seed, 167) > 0.3) put(r.x + dx, r.foot, of(dx < -r.wide ? 0.42 : 0.26));
    return;
  }
  for (let dx = -Math.round(1.3 * r.wide); dx <= 1.3 * r.wide; dx++) {
    const lap = noise2((r.x + dx) / 4, r.seed, 168);
    if (lap > 0.42) put(r.x + dx, r.foot + (Math.abs(dx) > r.wide * 0.9 ? -1 : 0) + (lap > 0.7 ? 1 : 0), r.foam);
  }
}

/** Paints the rock from a run of stone, dark to light; the light comes from the upper right. */
export function leanRock(put: Put, run: readonly number[], r: LeanRock): void {
  const h = (k: number): number => hash2(r.seed, k, 161) - 0.5;
  // its corners: `u` across (-1 to 1), `v` up (0 to 1); the higher, the more it leans
  const at = (u: number, v: number): Point => [r.x + r.wide * (u + 0.42 * r.lean * v), r.foot - r.high * v];
  const left = at(-1, 0), hip = at(-0.84 + 0.16 * h(1), 0.4 + 0.24 * h(2)), brow = at(-0.36 + 0.2 * h(3), 0.88 + 0.12 * h(4)), peak = at(0.08 + 0.3 * h(5), 1);
  const cheek = at(0.66 + 0.16 * h(6), 0.62 + 0.24 * h(7)), knee = at(0.96, 0.26 + 0.16 * h(8)), right = at(1, 0);
  const ridge = at(-0.02 + 0.3 * h(9), 0.56 + 0.16 * h(10)), root = at(-0.24 + 0.4 * h(11), 0);
  const top = [brow, peak, cheek, ridge], bright = [root, ridge, cheek, knee, right], dark = [left, hip, brow, ridge, root];
  const crack: readonly [Point, Point] = [at(0.42 + 0.2 * h(12), 0.6), at(0.3 + 0.3 * h(13), 0.06)], fine = r.wide < 12;
  const of = (t: number): number => run[Math.max(0, Math.min(run.length - 1, Math.round(clamp01(t) * (run.length - 1))))]!;
  const made = new Set<number>(), key = (x: number, y: number): number => y * 4096 + x + 1024;
  const x0 = Math.floor(r.x - 1.6 * r.wide), x1 = Math.ceil(r.x + 1.6 * r.wide), y0 = Math.floor(r.foot - r.high - 2);
  /** Its edges are worn: every corner a little round, every line a little crooked. */
  const worn = (x: number, y: number): Point => [x + 0.5 + r.wide * 0.09 * (noise2(x / 5 + r.seed, y / 5, 162) - 0.5) * 2, y + 0.5 + r.high * 0.08 * (noise2(x / 5, y / 5 + r.seed, 163) - 0.5) * 2];
  const plane = (x: number, y: number): number => { const [px, py] = worn(x, y); return inside(top, px, py) ? 3 : inside(bright, px, py) ? 2 : inside(dark, px, py) ? 1 : 0; };
  for (let y = y0; y < r.foot; y++) for (let x = x0; x <= x1; x++) if (plane(x, y)) made.add(key(x, y));
  for (let y = y0; y < r.foot; y++) for (let x = x0; x <= x1; x++) {
    const face = plane(x, y);
    if (!face) continue;
    const [px, py] = worn(x, y), up = (r.foot - y) / r.high;
    // the brush runs along each plane: across the top, down the faces
    const [ax, ay] = face === 3 ? [0.9, 0.35] : face === 2 ? [0.35, -0.94] : [-0.5, -0.87], along = (x * ax + y * ay) / 7, over = (y * ax - x * ay) / 1.5;
    const stroke = 0.26 * (fbm(along + r.seed, over, 2, 164) - 0.5);
    let t = face === 3 ? 0.9 + stroke * 0.7 : face === 2 ? 0.5 + 0.2 * up + stroke : 0.2 + 0.14 * up + stroke * 0.8;
    // a pale worn lip where the light catches the ridges, the dark seam of a crack
    if (face !== 1 && Math.min(off(px, py, ridge, cheek), off(px, py, ridge, brow)) < (fine ? 0.5 : 0.8)) t = 0.98;
    if (face === 2 && !fine && off(px, py, ...crack) < 0.6 && noise2(y / 3, r.seed, 165) > 0.25) t = 0.12;
    if (face === 1 && off(px, py, ridge, root) < 0.7) t = 0.08;
    // the foot is wet: the darkest of its own stone, never green
    if (r.foam !== undefined && r.foot - y < 2 + 0.08 * r.high + 2 * noise2(x / 4, r.seed, 166)) t *= 0.42;
    const open = !made.has(key(x - 1, y)) || (!made.has(key(x, y - 1)) && face === 1) || y === r.foot - 1;
    put(x, y, of(open ? 0 : t));
  }
  around(put, of, r);
}
