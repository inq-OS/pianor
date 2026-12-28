import type { SkyPhase } from '../../../../core/sky/skyPhase.ts';
import { clamp01 } from '../paint/ease.ts';
import { hash2, noise2 } from '../paint/noise.ts';
import { seen, type Stage, type V3, type View } from '../paint/stage.ts';
import { cropTogether, type Overlay } from '../pack.ts';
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

/** A clump rooted in a little turf of its own, so it never stands on a drawn line. */
function tuft(b: KitBrush, x: number, y: number, tall: number, dry: boolean, seed: number, depth: 1 | 2 = 1): void {
  const wide = 2 + tall * 0.34;
  for (let dx = -Math.ceil(wide); dx <= wide; dx++) for (let dy = -2; dy <= 2; dy++) {
    if ((dx / wide) ** 2 + (dy / 2.2) ** 2 + 0.9 * (hash2(x + dx, y + dy, 770) - 0.5) < 1) b.put(x + dx, y + dy, (dy > 0 ? b.run.near! : b.run.grass!)[dy > 0 ? 1 + (hash2(dx, y, 772) > 0.6 ? 1 : 0) : 1 + Math.floor(2 * hash2(x + dx, dy, 771))]!);
  }
  clump.paint({ ...b, put: (px, py, c) => { if (py <= y) b.put(px, py, c); } }, x, y, optionsOf(clump, 'middle', { tall: Math.round(tall), dry, depth }), seed);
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
  // the turf climbs the wall's foot in swells, so that no straight line parts them
  for (let k = 0; k < 1500; k++) {
    const turn = DOOR + (k / 1500 - 0.5) * 1.3, swell = noise2((turn + salt) * 15, 1, 773) * noise2((turn + salt) * 60, 2, 774);
    if (side === 'doors' && Math.abs(turn - DOOR) * 8.6 < 1.2) continue;
    const [x, y] = seen(view, [reach(0) * Math.cos(turn), 0, reach(0) * Math.sin(turn)] as V3), b = shaded(turn) ? dim : lit, tall = 1 + 17 * swell + 5 * hash2(k, 1, 775) ** 2, bend = 3 * (hash2(k, 2, 775) - 0.6);
    for (let s = 0; s <= tall; s++) b.put(x + bend * (s / tall) ** 2, y + 2 - s, b.run.grass![Math.min(5, Math.floor(1 + 3.4 * (s / tall) * (0.6 + 0.7 * hash2(k, 3, 775))))]!);
  }
  rows.sort((a, b) => a.y - b.y);
  for (const { x, y, k, turn, out: far } of rows) {
    const shade = shaded(turn), lush = noise2((turn + salt) * 8, 5, 753), tall = 4 + 26 * hash2(k, 3, 751) ** 2.4 * (0.4 + lush) + 3 * far, dry = !shade && hash2(k, 4, 751) > 0.82;
    tuft(shade ? dim : lit, x, y, tall, dry, k);
  }
}

/** The earth the sunk anchor pushed up before it, heaped over its lowest iron, and the grass that has grown on it since. */
export function overgrown(out: Uint8Array, stage: Stage, view: View, phase: SkyPhase): void {
  const b = brush(out, stage, phase, null, false), spot = (k: number, off: number): [number, number] => { const [turn, r] = grownOver(k, off); const [x, y] = seen(view, [r * Math.cos(turn), 0, r * Math.sin(turn)] as V3); return [Math.round(x), Math.round(y)]; };
  for (let k = 0; k < 1; k += 0.0012) {
    const [x, y] = spot(k, 0.06), end = Math.min(1, Math.sin(Math.PI * k) * 2.4), high = Math.round(end * (2 + 12 * noise2(x / 17, 1, 776) + 2.5 * noise2(x / 5, 2, 777)));
    for (let s = -2; s <= high; s++) {
      const clod = noise2(x / 6, (y - s) / 2.6, 778), top = s > high - 2;
      b.put(x, y - s, of(F.moor, clod < 0.2 && !top ? 0.08 : (top ? 0.46 : 0.2 + 0.1 * (s / (high + 1))) + 0.12 * (clod - 0.4) + 0.05 * (hash2(x, y - s, 779) - 0.5)));
    }
  }
  const tufts = Array.from({ length: 44 }, (_, k) => ({ k, at: spot(hash2(k, 1, 758), 0.02 + 0.12 * hash2(k, 2, 758)) })).filter(({ at: [x] }) => noise2(x / 26, 3, 759) > 0.3).sort((p, q) => p.at[1] - q.at[1]);
  for (const { k, at: [x, y] } of tufts) tuft(b, x, y - 1, 5 + 19 * hash2(k, 3, 758) ** 1.7, hash2(k, 4, 758) > 0.74, 700 + k);
}

/** A yellow flower's stalk: it bends once, a few long leaves droop from it, and small heads crowd in loose uneven bunches toward its tip. */
function plume(b: KitBrush, x: number, foot: number, long: number, lean: number, seed: number): void {
  const h = (n: number): number => hash2(seed, n, 761), way = (t: number): number => x + lean * t * t;
  for (let t = 0; t < 1; t += 0.5 / long) { b.put(way(t), foot - long * t, of(F.bush, 0.2 + 0.45 * t)); if (t < 0.6) b.put(way(t) + 1, foot - long * t, F.bush[1]!); }
  for (let n = 0; n < 4; n++) {
    const t = 0.1 + 0.52 * ((n + h(n)) / 4), hand = h(n + 5) > 0.5 ? 1 : -1, wide = (10 + 8 * h(n + 9)) * (1 - 0.4 * t), rise = 5 + 5 * h(n + 13);
    for (let s = 0; s <= wide; s += 0.5) { const k = s / wide, y = foot - long * t - rise * Math.sin(k * 2.5), tone = hand > 0 ? 0.66 : 0.44; b.put(way(t) + hand * s, y, of(F.bush, tone)); if (k > 0.12 && k < 0.72) b.put(way(t) + hand * s, y + 1, of(F.bush, tone - 0.24)); }
  }
  // the heads: small round dabs, each on its own shade, that crowd low on the spike and thin out to its tip, green showing between
  const heads = Math.round(9 + long * 0.16);
  for (let n = 0; n < heads; n++) {
    const k = (n + 0.7 * h(50 + n)) / heads, t = 0.56 + 0.47 * k, wide = 7.5 * (1 - 0.8 * k), x0 = Math.round(way(t) + (h(20 + n) + h(80 + n) - 1) * wide), y0 = Math.round(foot - long * t + 2.4 * Math.abs(x0 - way(t)) * 0.3), big = h(110 + n) > 0.35 ? 1 : 0;
    for (let dx = 0; dx <= 1 + big; dx++) { b.put(x0 + dx, y0 + 2, of(F.moor, 0.42)); b.put(x0 + dx, y0 + 1, dx === 0 ? of(F.moor, 0.66) : R.bloom[1]!); if (!big || dx > 0 || n % 2) b.put(x0 + dx, y0, R.bloom[1]!); }
    if (big) b.put(x0 + 2, y0, of(F.moor, 0.98));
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

/** The dog rose that stands right before the viewer, cut by the picture's lower left corner: with the yellow flowers in the other corner it pushes the tower back. */
export function dogRose(out: Uint8Array, stage: Stage, phase: SkyPhase, side: Side): void {
  const b = brush(out, stage, phase, null, false), doors = side === 'doors', seed = doors ? 0 : 7;
  const wide = doors ? 176 : 146, high = doors ? 128 : 104, foot = FOOT_H + 14, petals = new Set<number>([...b.run.rose!, R.bloom[1]!]);
  for (let k = 0; k < 9; k++) cane(b, 6 + (wide * 0.62 * (k + hash2(k, 1, 765 + seed))) / 9, foot - high * (0.95 - 0.5 * clamp01((k - 3) / 6)), 26 + 20 * hash2(k, 2, 765 + seed), hash2(k, 3, 765 + seed) > 0.3 ? 0.7 : -0.5, k + seed);
  // the kit's thicket with its leaves a step lighter, for it stands before a dark wall; its flowers are laid after, in groups
  const leafy = { ...b, put: (x: number, y: number, c: number): void => { if (!petals.has(c)) b.put(x, y, c); }, run: { ...b.run, near: [F.bush[0]!, F.bush[0]!], bush: [0.14, 0.32, 0.54, 0.8].map((t) => of(F.bush, t)) } };
  rose.paint(leafy, wide / 2 - 26, foot, optionsOf(rose, 'low', { wide, high, lumps: doors ? 9 : 7, keep: 0.42, deep: 120 }), seed);
  const sunny = new Set(leafy.run.bush.slice(2)), open = (x: number, y: number): boolean => x > 2 && y < FOOT_H - 2 && [[0, 0], [2, 0], [-2, 0], [0, 2]].filter(([dx, dy]) => sunny.has(out[(y + dy!) * FOOT_W + x + dx!]!)).length > 2;
  for (let k = 0; k < 46; k++) {
    const cx = wide * hash2(k, 1, 791 + seed), cy = foot - high * 1.12 * hash2(k, 2, 791 + seed);
    for (let n = 0; n < 6; n++) { const x = Math.round(cx + 20 * (hash2(k, n, 792) - 0.5)), y = Math.round(cy + 13 * (hash2(k, n, 793) - 0.5)); if (open(x, y)) roseFlower(b, x, y, n === 5 && k % 3 === 0, true); }
  }
  // grass at the thicket's foot, where it comes down to the way
  for (let k = 0; k < 16; k++) tuft(b, 92 + Math.round(66 * hash2(k, 1, 771 + seed)), FOOT_H + 5 - Math.round(9 * hash2(k, 2, 771 + seed)), 9 + 18 * hash2(k, 3, 771 + seed) ** 2, k % 5 === 0, 500 + k + seed, k % 3 ? 1 : 2);
}

/** The yellow flowers in the lower right corner as the wind takes them: bunches that sway each by itself, back to front, and the broad dark leaves that close their foot. */
export interface Swaying { bunches: Overlay[]; leaves: Overlay }

/** The yellow flowers, higher toward the picture's edge, in grass of their own; they stand before everything else. */
export function yellowFlowers(stage: Stage, phase: SkyPhase, side: Side): Swaying {
  const doors = side === 'doors', seed = doors ? 0 : 7, layer = (paint: (b: KitBrush) => void): Overlay => { const pixels = new Uint8Array(FOOT_W * FOOT_H); paint(brush(pixels, stage, phase, null, false)); return cropTogether([{ width: FOOT_W, height: FOOT_H, pixels }]); };
  const plumes = Array.from({ length: doors ? 17 : 21 }, (_, k) => ({ x: 640 - (doors ? 78 : 96) * hash2(k, 1, 781 + seed) ** 1.25, k })).map(({ x, k }) => ({ x, k, high: 34 + 66 * clamp01((x - 548) / 92) * (0.55 + 0.6 * hash2(k, 2, 781 + seed)) })).sort((p, q) => q.high - p.high);
  const each = Math.ceil(plumes.length / BUNCHES);
  const bunches = Array.from({ length: BUNCHES }, (_, n) => layer((b) => {
    for (let i = n * each; i < Math.min(plumes.length, (n + 1) * each); i++) {
      const p = plumes[i]!;
      plume(b, p.x, FOOT_H + 4, p.high, 26 * (hash2(p.k, 3, 781 + seed) - 0.6), p.k + 30 * seed);
      if (i % 2) tuft(b, Math.round(p.x - 4), FOOT_H + 3, 14 + 20 * hash2(p.k, 4, 781 + seed), i % 6 === 3, 600 + p.k + seed, i % 4 === 1 ? 2 : 1);
    }
  }));
  const leaves = layer((b) => {
    for (let k = 0; k < 70; k++) {
      const h = (n: number): number => hash2(k, n, 795 + seed), x = 640 - (doors ? 84 : 102) * h(1), long = 12 + 15 * h(2), up = FOOT_H + 6 - 16 * h(3) * clamp01((x - 540) / 50), lean = 1.5 * (h(4) - 0.5);
      for (let s = 0; s <= long; s += 0.5) { const t = s / long, half = 2.6 * Math.sin(Math.PI * t ** 0.8); for (let q = -half; q <= half; q += 0.5) b.put(x + lean * s + q, up - s + 0.3 * t * long * Math.abs(lean), of(F.bush, clamp01(0.06 + 0.2 * h(5) + (q > 0.4 ? 0.16 : 0) + 0.12 * t))); }
    }
  });
  return { bunches, leaves };
}
/** How many bunches the yellow flowers sway in. */
const BUNCHES = 5;
