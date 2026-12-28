import { clamp01 } from '../paint/ease.ts';
import { noise2 } from '../paint/noise.ts';
import { bend, blockAt, set, type Block, type Point } from './carving.ts';
import { paintClouds, type SkyCloud } from './kit/clouds.ts';
import { cragInk, type Crag } from './pierCrag.ts';
import { F, of } from './pierInks.ts';
import { GLOWS } from './pierPan.ts';

/**
 * What the close views of the worshipper of the seas share (`pierArrival.ts` from under her, `pierBeside.ts` from her side): the
 * raw boulder she grows out of, how she and it are laid on the picture, and the sky over them.
 */

type Put = (x: number, y: number, colour: number) => void;
/** The picture's size. */
interface Size { w: number; h: number }
export interface Carved { b: Block; stone: number; inks: Map<number, number> }

/** Raw stone that was modelled in the round (`pierRock.ts`): the rock at a pixel, or nothing. */
export interface RawStone { at: (x: number, y: number) => Crag | undefined }
/** Over how many rows her robe goes over into it. */
const MERGES = 64;
function modelled(b: Block, { at }: RawStone, { w, h }: Size): Map<number, number> {
  const part = ++b.parts, inks = new Map<number, number>();
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const crag = at(x, y); if (!crag) continue; set(b, x, y, part, crag.tone); if (crag.stone !== 'crag') inks.set(y * w + x, cragInk(crag)); }
  return inks;
}
/** The row of a line of places at a column. */
function rowOf(line: readonly Point[], x: number): number { const i = Math.max(1, line.findIndex((q) => q[0] >= x)), q = (k: number): number => line[Math.max(0, Math.min(line.length - 1, k))]![1], a = line[i - 1]!, c = line[i]!; return bend(q(i - 2), q(i - 1), q(i), q(i + 1), clamp01((x - a[0]) / (c[0] - a[0]))); }
/** Lets her grow out of the raw boulder: from the `rim` down her robe loses itself in the stone. */
export function rooted(b: Block, boulder: RawStone, rim: readonly Point[], size: Size): Carved {
  const { w: W, h: H } = size, raw = blockAt(0, 0, W, H, b.parts), inks = modelled(raw, boulder, size);
  b.parts = raw.parts;
  b.low.add(raw.parts);
  for (let i = 0; i < b.part.length; i++) {
    if (!raw.part[i]) continue;
    const x = i % W, y = Math.floor(i / W), turned = b.part[i] ? clamp01((y - rowOf(rim, x)) / MERGES + 0.5 + 0.5 * (noise2(x / 13, y / 30, 341) - 0.5)) : 1;
    if (turned >= 0.92) { b.part[i] = raw.part[i]!; b.tone[i] = raw.tone[i]!; } else if (turned > 0.2) b.tone[i] = b.tone[i]! + (raw.tone[i]! - b.tone[i]!) * turned;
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
