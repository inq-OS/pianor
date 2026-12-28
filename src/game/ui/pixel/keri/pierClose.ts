import { clamp01 } from '../paint/ease.ts';
import { fbm, noise2 } from '../paint/noise.ts';
import { bend, blockAt, inside, set, type Block, type Point } from './carving.ts';
import { paintClouds, type SkyCloud } from './kit/clouds.ts';
import { cragAt, cragInk, type Crag } from './pierCrag.ts';
import { F, of } from './pierInks.ts';
import { GLOWS } from './pierPan.ts';

/**
 * What the close views of the worshipper of the seas share (`pierArrival.ts` from under her, `pierBeside.ts` from her side): the
 * raw boulder she grows out of, how she and it are laid on the picture, and the sky over them.
 */

type Put = (x: number, y: number, colour: number) => void;
/** The picture's size. */
interface Size { w: number; h: number }
/** One slab of the raw boulder: its corners and how light it lies. The first of a boulder's slabs is its whole outline, the later ones lie on it. */
export interface Mass { at: readonly Point[]; tone: number }
/** Raw stone: `from` is the middle of its top in the picture (its beds are counted from there), `floor` the row it ends on at a column, `ledge` a part of it that lies level enough to stand on, `folds` how broad (in pixels) the tongues of robe are that run down into it. */
export interface Boulder { slabs: readonly Mass[]; from: Point; floor: (x: number) => number; ledge?: Ledge; folds?: number; over?: number }
/** A part of the rock one can stand on: its outline and the cracks across it. */
export interface Ledge { readonly rim: readonly Point[]; readonly cracks: readonly (readonly Point[])[] }
export interface Carved { b: Block; stone: number; inks: ReadonlyMap<number, number> }

/** How light the boulder's great masses are at a place; without a hard step where two meet. */
function massAt(slabs: readonly Mass[], x: number, y: number): number {
  let sum = 0, n = 0;
  for (const [dx, dy] of [[0, 0], [-11, 0], [11, 0], [0, -11], [0, 11]] as const) for (let k = slabs.length - 1; k >= 0; k--) if (inside(slabs[k]!.at, x + dx, y + dy)) { sum += slabs[k]!.tone; n++; break; }
  return n ? sum / n : 0.4;
}
/** How far a place is from a broken line, in pixels. */
function offLine(line: readonly Point[], x: number, y: number): number {
  return Math.min(...line.slice(1).map((to, i) => { const [ax, ay] = line[i]!, [dx, dy] = [to[0] - ax, to[1] - ay], t = clamp01(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy)); return Math.hypot(x - ax - t * dx, y - ay - t * dy); }));
}
/** The upper side of a ledge, looked at along it: broken plates, its cracks each with a lit edge under it, and a bright broken lip where it ends toward the viewer. */
function ledgeTone(x: number, y: number, lip: boolean, cracks: Ledge['cracks']): number {
  if (lip) return noise2(x / 9, 3, 338) > 0.3 ? 0.98 : 0.8;
  // broken plates, each lying a little its own way, in short dabs; not one long grain, which reads as a plank
  const plate = Math.floor(5 * fbm((x + 1.6 * y) / 27, y / 8, 2, 340)), stroke = noise2((x + 2 * y) / 6, y / 2.2, 339 + plate) - 0.5, crack = Math.min(...cracks.map((c) => offLine(c, x, y))), lit = Math.min(...cracks.map((c) => offLine(c, x, y - 1.4)));
  if (crack < 0.62) return 0.1;
  return lit < 0.6 ? 0.9 : clamp01(Math.round((0.6 + 0.16 * stroke + 0.13 * (plate - 2)) * 12) / 12);
}
/** The raw boulder: its outline and masses from the slabs, its beds, blocks and colours from `pierCrag.ts`. */
function rawStone(b: Block, { slabs, from: [mx0, my0], floor, ledge }: Boulder, { w, h }: Size): Map<number, number> {
  const part = ++b.parts, inks = new Map<number, number>(), warp = (x: number, y: number, k: number): number => 9 * (noise2(x / 21, y / 21, k) - 0.5) + 3.4 * (noise2(x / 6, y / 6, k + 1) - 0.5), all = slabs[0]!.at, [xs, ys] = [all.map((p) => p[0]), all.map((p) => p[1])];
  for (let y = Math.max(0, Math.min(...ys) - 12); y < h; y++) for (let x = Math.max(0, Math.min(...xs) - 16); x < Math.min(w, Math.max(...xs) + 18); x++) {
    if (y > floor(x) || !inside(all, x + 0.5 + warp(x, y, 331), y + 0.5 + warp(x, y, 333))) continue;
    const lx = x + 0.5 + warp(x, y, 335), ly = y + 0.5 + 0.4 * warp(x, y, 337);
    if (ledge && inside(ledge.rim, lx, ly)) { set(b, x, y, part, ledgeTone(x, y, !inside(ledge.rim, lx, ly + 2.6), ledge.cracks)); continue; }
    if (ledge && inside(ledge.rim, lx, ly - 3.4)) { set(b, x, y, part, 0.06); continue; }
    const under = ledge && inside(ledge.rim, lx, ly - 13) ? 0.24 : 0;
    const crag = cragAt(x - mx0, y - my0, (mx, my) => massAt(slabs, mx + mx0, my + my0));
    set(b, x, y, part, clamp01(crag.tone - under));
    if (crag.stone !== 'crag') inks.set(y * w + x, cragInk(crag));
  }
  return inks;
}
/** Raw stone that was modelled in the round (`pierRock.ts`): the rock at a pixel, or nothing. */
export interface RawStone { at: (x: number, y: number) => Crag | undefined; folds?: number; over?: number }
function modelled(b: Block, { at }: RawStone, { w, h }: Size): Map<number, number> {
  const part = ++b.parts, inks = new Map<number, number>();
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const crag = at(x, y); if (!crag) continue; set(b, x, y, part, crag.tone); if (crag.stone !== 'crag') inks.set(y * w + x, cragInk(crag)); }
  return inks;
}
/** The row of a line of places at a column. */
function rowOf(line: readonly Point[], x: number): number { const i = Math.max(1, line.findIndex((q) => q[0] >= x)), q = (k: number): number => line[Math.max(0, Math.min(line.length - 1, k))]![1], a = line[i - 1]!, c = line[i]!; return bend(q(i - 2), q(i - 1), q(i), q(i + 1), clamp01((x - a[0]) / (c[0] - a[0]))); }
/** Lets her grow out of the raw boulder: from the `rim` down her robe loses itself in the stone. */
export function rooted(b: Block, boulder: Boulder | RawStone, rim: readonly Point[], size: Size): Carved {
  const { w: W, h: H } = size, raw = blockAt(0, 0, W, H, b.parts), inks = 'at' in boulder ? modelled(raw, boulder, size) : rawStone(raw, boulder, size);
  b.parts = raw.parts;
  if (boulder.over) b.low.add(raw.parts);
  for (let i = 0; i < b.part.length; i++) {
    if (!raw.part[i]) continue;
    const x = i % W, y = Math.floor(i / W), turned = b.part[i] ? clamp01((y - rowOf(rim, x)) / (boulder.over ?? 46) + 0.5 + (boulder.over ? 0.5 : 1.2) * (noise2(x / (boulder.folds ?? 7), y / 30, 341) - 0.5)) : 1;
    if (turned >= (boulder.over ? 0.92 : 0.72)) { b.part[i] = raw.part[i]!; b.tone[i] = raw.tone[i]!; } else if (turned > 0.2) b.tone[i] = b.tone[i]! + (raw.tone[i]! - b.tone[i]!) * turned;
  }
  return { b, stone: raw.parts, inks };
}

/** Paints her and her boulder; what lies behind must be there already. Above the row `foot` a dark line runs round them. */
export function layCarved(put: Put, { b, stone, inks }: Carved, { w: W, h: H }: Size, foot: number): void {
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x, own = b.part[i]!;
    if (!own) continue;
    const beside = [x ? b.part[i - 1]! : own, x < W - 1 ? b.part[i + 1]! : own, y ? b.part[i - W]! : own, y < H - 1 ? b.part[i + W]! : own], iron = b.iron[i], ink = iron ? F.iron[0]! : F.crag[0]!;
    if (beside.includes(0) && y < foot) { put(x, y, ink); continue; }
    if (beside.some((p) => p > own && p !== stone && !b.low.has(p)) && own !== stone || (own === stone && beside.some((p) => p && p < own) && noise2(x / 9, y / 9, 342) > 0.5)) { put(x, y, iron ? ink : of(F.crag, own === stone ? 0.1 : 0.17 + 0.16 * noise2(x / 6, y / 6, 344))); continue; }
    const t = b.tone[i]!, ore = own === stone ? inks.get(i) : undefined;
    put(x, y, ore ?? (iron === GLOWS ? of(F.ember, clamp01(t)) : iron === 2 ? of(F.rust, clamp01(t * 0.9 + 0.12)) : of(iron ? F.iron : F.crag, clamp01(t))));
  }
}

/** Rows of open sky that a close view has over its own first row, so that the tallest flame over the pan is not cut off: its rows are counted from under them. */
export const OVER = 52;
/** The sky from `OVER` rows over the first down to the horizon, its clouds back to front, their heads to the right. */
export function closeSky(put: Put, clouds: readonly SkyCloud[], W: number, low: number): void {
  for (let y = -OVER; y <= low; y++) for (let x = 0; x < W; x++) {
    const row = y >> 1;
    put(x, y, of(F.sky, clamp01(0.03 + 0.93 * Math.max(0, y / low) ** 1.25 + 0.12 * (noise2(x / 120 + row * 0.13, row / 5, 76) - 0.5))));
  }
  for (const { x, y, bitmap: { width, height, pixels } } of paintClouds(clouds, 1, F.cloud)) { for (let j = 0; j < height; j++) for (let i = 0; i < width; i++) { const c = pixels[j * width + i]!; if (c && y + j < low) put(x + i, y + j, c); } }
}
