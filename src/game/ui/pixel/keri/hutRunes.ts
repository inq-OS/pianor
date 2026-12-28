import { hash2 } from '../paint/noise.ts';

/**
 * The engravings in the hut's floor (`docs/keri/scene-docks.md`, "The hut's own scenes"): three layers of runes between
 * rings and a spiral in the middle, in metres round the hut's middle. The signs are invented; what they mean is not decided.
 * The underside of the overhang carries the same signs from the other side. At first only the rings can be seen: each
 * sign comes out on its own as the player solves puzzles, so the picture is told which are out.
 */

type Spot = readonly [number, number];
export type Stroke = readonly Spot[];

/** The signs, each a few straight strokes, `x` across from -0.3 to 0.3 and `y` outward from 0 to 1. */
const SIGNS: readonly (readonly Stroke[])[] = [
  [[[0, 0], [0, 1]], [[0, 0.55], [0.35, 0.85]]],
  [[[0, 0], [0, 1]], [[0, 0.8], [-0.3, 0.6]], [[0, 0.5], [-0.3, 0.3]]],
  [[[-0.25, 0], [0, 1], [0.25, 0]], [[-0.12, 0.45], [0.12, 0.45]]],
  [[[-0.22, 0], [-0.22, 1]], [[0.22, 0], [0.22, 1]], [[-0.22, 0.3], [0.22, 0.7]]],
  [[[0, 0], [0, 0.6]], [[0, 0.6], [0.2, 0.8], [0, 1], [-0.2, 0.8], [0, 0.6]]],
  [[[0, 0], [0, 1]], [[0, 1], [0.3, 0.75], [0, 0.5]]],
  [[[-0.2, 1], [-0.2, 0.4], [0.2, 0.4], [0.2, 1]], [[0, 0.4], [0, 0]]],
  [[[-0.2, 0], [0.2, 0]], [[0, 0], [0, 1]], [[-0.2, 1], [0.2, 1]], [[-0.15, 0.35], [0.15, 0.65]]],
  [[[0.2, 1], [-0.2, 0.75], [0.2, 0.5]], [[0.2, 1], [0.2, 0]]],
  [[[0, 0], [0, 1]], [[-0.25, 0.5], [0.25, 0.65]], [[-0.25, 0.3], [0.25, 0.45]]],
];
/** The three layers: where each begins, how tall its signs are and how many it has. */
export const LAYERS = [{ r: 0.33, high: 0.24, count: 9 }, { r: 0.74, high: 0.24, count: 17 }, { r: 1.16, high: 0.26, count: 25 }] as const;
/** The rings between them, the double ones cut deeper. */
export const RINGS = [0.22, 0.27, 0.63, 0.68, 1.04, 1.09, 1.49] as const;

/** Where the ring `i` runs in the direction `turn`: it was cut by hand and wavers. The same rings are found in more than one place on the island. */
export const ringAt = (i: number, turn: number): number => RINGS[i]! + 0.008 * Math.sin(turn * 3 + i * 2) + 0.004 * Math.sin(turn * 11 + i);

const round = (r: number, a: number): Spot => [r * Math.cos(a), r * Math.sin(a)];
/** The spiral's number; the signs before it are counted from the inner layer outward. */
export const SPIRAL = LAYERS.reduce((n, l) => n + l.count, 0);
/** Every sign of a layer (0 the innermost), for a puzzle that brings out a whole ring. */
export function layerSigns(layer: number): number[] {
  const first = LAYERS.slice(0, layer).reduce((n, l) => n + l.count, 0);
  return Array.from({ length: LAYERS[layer]!.count }, (_, i) => first + i);
}
/** The strokes of the signs that are out. */
export function runeStrokes(out: ReadonlySet<number>): Stroke[] {
  const all: Stroke[] = [];
  let id = 0;
  for (const [l, { r, high, count }] of LAYERS.entries()) for (let i = 0; i < count; i++, id++) {
    if (!out.has(id)) continue;
    const a = (2 * Math.PI * (i + 0.16 * (hash2(i, l, 141) - 0.5))) / count + r, sign = SIGNS[Math.floor(hash2(i, l, 142) * SIGNS.length)]!;
    for (const s of sign) all.push(s.map(([x, y]) => round(r + high * y, a + (x * high * 1.15) / (r + high * 0.5))));
  }
  if (out.has(SPIRAL)) all.push(Array.from({ length: 40 }, (_, i) => round(0.02 + (0.16 * i) / 39, (i / 39) * 4.4 * Math.PI)));
  return all;
}

/** Tells how far a place on the floor lies from the nearest cut (a ring, or a sign that is out), in metres; answers quickly for many places. */
export function runeDepth(out: ReadonlySet<number>): (x: number, z: number) => number {
  const cell = 0.1, wide = 34, grid: [Spot, Spot][][] = Array.from({ length: wide * wide }, () => []);
  const at = (v: number): number => Math.floor(v / cell) + wide / 2;
  for (const s of runeStrokes(out)) for (let i = 1; i < s.length; i++) {
    const a = s[i - 1]!, b = s[i]!;
    for (let j = at(Math.min(a[1], b[1])) - 1; j <= at(Math.max(a[1], b[1])) + 1; j++) for (let k = at(Math.min(a[0], b[0])) - 1; k <= at(Math.max(a[0], b[0])) + 1; k++) grid[j * wide + k]?.push([a, b]);
  }
  return (x, z) => {
    const r = Math.hypot(x, z), turn = Math.atan2(z, x);
    let best = 9;
    for (const i of RINGS.keys()) best = Math.min(best, Math.abs(r - ringAt(i, turn)));
    const i = at(x), j = at(z);
    if (i < 0 || j < 0 || i >= wide || j >= wide) return best;
    for (const [a, b] of grid[j * wide + i]!) {
      const dx = b[0] - a[0], dz = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1)));
      best = Math.min(best, Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t));
    }
    return best;
  };
}
