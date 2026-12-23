import type { SkyPhase } from '../../../../core/sky/skyPhase.ts';
import { clamp01 } from '../paint/ease.ts';
import { hash2, noise2 } from '../paint/noise.ts';
import { seen, type Stage, type V3, type View } from '../paint/stage.ts';
import { F, of, R, SHARED } from './footInks.ts';
import { grownOver } from './footBack.ts';
import { DOOR, FOOT_H, FOOT_W, MADE, reach, saltOf, type Side } from './footSet.ts';
import { rose, roseFlower } from './kit/bushes.ts';
import { clump } from './kit/grass.ts';
import { brushOn, optionsOf, type KitBrush } from './kit/kit.ts';

/**
 * What grows at the lighthouse's foot (`footPicture.ts`), by the house recipes (`projects/painter/artists-notes/grass.md`,
 * `bushes-and-foliage.md`): grass of every height between the wall and the worn way, dry gold among the green; before the
 * viewer the dog rose in one lower corner and the yellow flowers in the other, which grow thick round the lighthouse
 * (`docs/keri.md`). The middle stays free to walk.
 */

/** A brush for the kit's plants. What the picture's palette has no room for is lent: the near greens by the bush, the dry gold by the straw stones. */
function brush(out: Uint8Array, stage: Stage, phase: SkyPhase, over: ReadonlySet<number> | null, shade: boolean): KitBrush {
  const b = brushOn({ width: FOOT_W, height: FOOT_H, pixels: out }, SHARED, phase, 1), low = shade ? 0.5 : 1;
  const green = (run: readonly number[], ts: readonly number[]): number[] => ts.map((t) => of(run, t * low));
  return {
    ...b,
    put(x, y, c) { const i = Math.round(y) * FOOT_W + Math.round(x); if (!over || !over.has(stage.made[i]!)) b.put(x, y, c); },
    run: { ...b.run, grass: green(F.grass, [0, 0.2, 0.4, 0.6, 0.8, 1]), near: [F.bush[0]!, F.bush[1]!, of(F.bush, 0.3), of(F.bush, 0.45)], dry: green(F.moor, [0.5, 0.66, 0.8, 0.94]), far: green(F.grass, [0.4, 0.6, 0.8, 1]) },
  };
}

/** Whether a place at the wall's foot lies out of the sun. */
export type Shaded = (turn: number) => boolean;

/** The grass at the wall's foot and along the way's edge: clumps far to near, many low and few tall, thick in some places and gone in others. */
export function grasses(out: Uint8Array, stage: Stage, view: View, phase: SkyPhase, side: Side, edge: number, shaded: Shaded): void {
  const over = new Set<number>([MADE.anchor, MADE.step]), lit = brush(out, stage, phase, over, false), dim = brush(out, stage, phase, over, true), salt = saltOf(side);
  const rows: { x: number; y: number; k: number; turn: number; out: number }[] = [];
  for (let k = 0; k < 460; k++) {
    const turn = DOOR + (hash2(k, 1, 751) - 0.5) * 1.3, off = Math.abs(turn - DOOR) * 8.6, far = hash2(k, 2, 751) ** 0.8;
    if (side === 'doors' && off < 1.24 + 0.4 * far) continue;
    if (noise2((turn + salt) * 11, 2 + far, 752) < 0.34 + 0.14 * far) continue;
    const r = reach(0) + 0.05 + (edge - reach(0) - 0.02) * far, [x, y] = seen(view, [r * Math.cos(turn), 0, r * Math.sin(turn)] as V3);
    rows.push({ x: Math.round(x), y: Math.round(y) + 1, k, turn, out: far });
  }
  rows.sort((a, b) => a.y - b.y);
  for (const { x, y, k, turn, out: far } of rows) {
    const shade = shaded(turn), lush = noise2((turn + salt) * 8, 5, 753), tall = 4 + 26 * hash2(k, 3, 751) ** 2.4 * (0.4 + lush) + 3 * far, dry = !shade && hash2(k, 4, 751) > 0.82;
    clump.paint(shade ? dim : lit, x, y, optionsOf(clump, 'middle', { tall: Math.round(tall), dry }), k);
  }
}

/** The grass that has grown up round the sunk anchor and over its lowest iron since it came to lie there. */
export function overgrown(out: Uint8Array, stage: Stage, view: View, phase: SkyPhase): void {
  const b = brush(out, stage, phase, null, false);
  const tufts = Array.from({ length: 52 }, (_, k) => ({ k, at: grownOver(hash2(k, 1, 758), 0.2 * (hash2(k, 2, 758) - 0.6)) })).sort((p, q) => p.at[1] - q.at[1]);
  for (const { k, at: [turn, r] } of tufts) {
    const [x, y] = seen(view, [r * Math.cos(turn), 0, r * Math.sin(turn)] as V3);
    if (noise2(k * 0.37, 1, 759) > 0.3) clump.paint(b, Math.round(x), Math.round(y) + 1, optionsOf(clump, 'middle', { tall: 5 + Math.round(17 * hash2(k, 3, 758) ** 1.8), dry: hash2(k, 4, 758) > 0.7 }), 700 + k);
  }
}

/** A few short blades that came up between the stones of the way, never where people tread most. */
export function strays(out: Uint8Array, stage: Stage, view: View, phase: SkyPhase, side: Side, from: number, to: number): void {
  const b = brush(out, stage, phase, new Set([MADE.anchor, MADE.step]), false);
  for (let k = 0; k < 26; k++) {
    const turn = DOOR + (hash2(k, 1, 755) - 0.5) * 1.1 + 0.01 * saltOf(side), r = from + (to - from) * hash2(k, 2, 755), [x, y] = seen(view, [r * Math.cos(turn), 0, r * Math.sin(turn)] as V3);
    if (side === 'doors' && Math.abs(turn - DOOR) * 8.6 < 1.5) continue;
    clump.paint(b, Math.round(x), Math.round(y), optionsOf(clump, 'short', { tall: 4 + Math.round(5 * hash2(k, 3, 755)), dry: hash2(k, 4, 755) > 0.6 }), 400 + k);
  }
}

/** A yellow flower's stalk: it bends once, a few long leaves droop from it, and small heads crowd in loose uneven bunches toward its tip. */
function plume(b: KitBrush, x: number, foot: number, long: number, lean: number, seed: number): void {
  const h = (n: number): number => hash2(seed, n, 761), way = (t: number): number => x + lean * t * t;
  for (let t = 0; t < 1; t += 0.5 / long) { b.put(way(t), foot - long * t, of(F.bush, 0.2 + 0.45 * t)); if (t < 0.6) b.put(way(t) + 1, foot - long * t, F.bush[1]!); }
  for (let n = 0; n < 4; n++) {
    const t = 0.1 + 0.52 * ((n + h(n)) / 4), hand = h(n + 5) > 0.5 ? 1 : -1, wide = (10 + 8 * h(n + 9)) * (1 - 0.4 * t), rise = 5 + 5 * h(n + 13);
    for (let s = 0; s <= wide; s += 0.5) { const k = s / wide, y = foot - long * t - rise * Math.sin(k * 2.5), tone = hand > 0 ? 0.66 : 0.44; b.put(way(t) + hand * s, y, of(F.bush, tone)); if (k > 0.12 && k < 0.72) b.put(way(t) + hand * s, y + 1, of(F.bush, tone - 0.24)); }
  }
  // the bunches: from the lowest and widest to the tip, each a handful of small heads, lit above and dull below
  const bunches = 4 + Math.floor(4 * h(40));
  for (let n = 0; n < bunches; n++) {
    const t = 0.58 + (0.44 * (n + 0.5 * h(50 + n))) / bunches, wide = (7.5 - (5.5 * n) / bunches) * (0.7 + 0.6 * h(20 + n)), cx = way(t) + (h(30 + n) - 0.5) * wide * 1.3, cy = foot - long * t;
    for (let k = 0; k < 5 + wide * 2.2; k++) {
      const a = hash2(seed * 9 + n, k, 762) * Math.PI * 2, far = Math.sqrt(hash2(seed * 9 + n, k, 763)), px = Math.round(cx + Math.cos(a) * far * wide), py = Math.round(cy + Math.sin(a) * far * wide * 0.62);
      const low = Math.sin(a) * far > 0.25;
      b.put(px, py + 1, of(F.moor, low ? 0.4 : 0.62));
      b.put(px, py, low ? of(F.moor, 0.68) : R.bloom[1]!);
      if (k % 3 === 0) b.put(px + 1, py, low ? R.bloom[1]! : of(F.moor, 0.98));
    }
  }
}

/** A cane of the dog rose that arches out of the thicket, with small leaves in pairs and a flower or a hip near its end. */
function cane(b: KitBrush, x: number, y: number, long: number, way: number, seed: number): void {
  for (let s = 0; s <= long; s += 0.5) {
    const k = s / long, px = x + way * s * (0.35 + 0.65 * k), py = y - long * 0.72 * Math.sin(k * 2.3);
    b.put(px, py, of(F.bush, 0.24 + 0.2 * k));
    if (s % 4 === 2) for (const hand of [-1, 1]) { const lit = hand * b.side > 0 ? 0.72 : 0.42; for (const [dx, dy] of [[1, -1], [2, -1], [2, -2], [3, -2], [1, 0]] as const) b.put(px + hand * dx, py + dy, of(F.bush, dy < -1 ? lit + 0.12 : lit)); }
    if (k > 0.55 && hash2(seed, s * 2, 766) > 0.86) roseFlower(b, Math.round(px), Math.round(py) - 1, hash2(seed, s, 767) > 0.7, true);
  }
}

/** What stands right before the viewer, cut by the picture's lower corners: the plants push the tower back. */
export function nearPlants(out: Uint8Array, stage: Stage, phase: SkyPhase, side: Side): void {
  const b = brush(out, stage, phase, null, false), doors = side === 'doors', seed = doors ? 0 : 7;
  const wide = doors ? 176 : 146, high = doors ? 128 : 104, foot = FOOT_H + 14;
  for (let k = 0; k < 9; k++) cane(b, 6 + (wide * 0.62 * (k + hash2(k, 1, 765 + seed))) / 9, foot - high * (0.95 - 0.5 * clamp01((k - 3) / 6)), 26 + 20 * hash2(k, 2, 765 + seed), hash2(k, 3, 765 + seed) > 0.3 ? 0.7 : -0.5, k + seed);
  rose.paint(b, wide / 2 - 26, foot, optionsOf(rose, 'low', { wide, high, lumps: doors ? 9 : 7, keep: 0.42, deep: 120 }), seed);
  // grass at the thicket's foot, where it comes down to the way
  for (let k = 0; k < 16; k++) clump.paint(b, 92 + Math.round(66 * hash2(k, 1, 771 + seed)), FOOT_H + 5 - Math.round(9 * hash2(k, 2, 771 + seed)), optionsOf(clump, 'middle', { tall: 9 + Math.round(18 * hash2(k, 3, 771 + seed) ** 2), depth: k % 3 ? 1 : 2, dry: k % 5 === 0 }), 500 + k + seed);
  // the yellow flowers, higher toward the picture's edge, in grass of their own
  const plumes = Array.from({ length: doors ? 17 : 21 }, (_, k) => ({ x: 640 - (doors ? 78 : 96) * hash2(k, 1, 781 + seed) ** 1.25, k })).map(({ x, k }) => ({ x, k, high: 34 + 66 * clamp01((x - 548) / 92) * (0.55 + 0.6 * hash2(k, 2, 781 + seed)) })).sort((p, q) => q.high - p.high);
  for (const [i, p] of plumes.entries()) {
    plume(b, p.x, FOOT_H + 4, p.high, 13 * (hash2(p.k, 3, 781 + seed) - 0.62), p.k + 30 * seed);
    if (i % 2) clump.paint(b, Math.round(p.x - 4), FOOT_H + 3, optionsOf(clump, 'middle', { tall: 14 + Math.round(20 * hash2(p.k, 4, 781 + seed)), depth: i % 4 === 1 ? 2 : 1, dry: i % 6 === 3 }), 600 + p.k + seed);
  }
}
