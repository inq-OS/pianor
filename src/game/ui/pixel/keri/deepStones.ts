import type { V3 } from '../paint/stage.ts';
import { hash2 } from '../paint/noise.ts';
import { DEEP_W, paintSlab, type Point, type Put } from './deepRock.ts';
import { rockRing, STATUE_AT, type Stone, WAY } from './pierStones.ts';

/**
 * The heap of fallen rocks that leads down from the pier (`pierStones.ts`), as it goes on under the water: the very rocks the
 * pier's picture shows above it and through it, each at its own place, drawn in the slabs of `deepRock.ts`.
 */

/** Where a place in the pier's metres lies in a picture under the water, in fine pixels. */
export type DeepCamera = (p: V3) => Point;
/** `at`: the pixel under the statue's middle at the foot of the heap; `metre`: a metre there; `far`: how much shorter it gets for each metre up; `lean`: how much of a metre into the depth shows, `fall` how much of one down. */
interface Eye { at: Point; foot: number; metre: number; far: number; lean: number; fall: number }
const through = ({ at, foot, metre, far, lean, fall }: Eye): DeepCamera => ([x, y, z]) => {
  const m = metre - far * (y - foot);
  return [at[0] + (x - STATUE_AT[0]) * m, at[1] - ((z + 107) * lean + (y - foot) * fall) * m];
};
/** Before the cavern's mouth, looking a little down at the boulder's foot. */
export const cavernCamera = through({ at: [330, 176], foot: -5.3, metre: 31, far: 0.9, lean: 0.42, fall: 0.9 });
/** From the top, over the sunken boulder: down is foreshortened, depth is not. */
export const aboveCamera = through({ at: [352, 74], foot: -5.3, metre: 38, far: -0.6, lean: 0.62, fall: 0.42 });

/** `light` is how light a rock's top is at the heap's foot, `up` how much of that goes with each metre up, `far` how much of its contrast the water takes. */
export interface Heap { light: number; up: number; far: number }
export function heapOfRocks(put: Put, seen: DeepCamera, look: Heap, seed: number): void {
  const all = WAY.map((stone, k) => ({ stone, k })).filter(({ stone }) => stone.top < 0).sort((a, b) => b.stone.at[1] - a.stone.at[1]);
  for (const { stone, k } of all) oneRock(put, seen, stone, k, { ...look, light: look.light - look.up * (stone.top + 5.3) + 0.1 * (hash2(k, 1, seed) - 0.5) }, seed + 3 * k);
}
function oneRock(put: Put, seen: DeepCamera, stone: Stone, k: number, { light, far }: Heap, seed: number): void {
  const { sides, ring } = rockRing(stone, k), rim = (out: number, y: number, slope: number): Point[] => Array.from({ length: sides }, (_, n) => seen(ring(n, out, y, slope)));
  const crown = halves(rim(0.95, stone.top, 1)), waist = halves(rim(1.05, stone.top - 0.45 * stone.r, 1)), foot = halves(rim(1.12, stone.top - 1.05, 0).map(([x, y], n): Point => [x, y + 9 * (hash2(k, n, seed) - 0.5)]));
  if (crown.front.every(([x, y]) => x < -9 || x > DEEP_W + 9 || y < -30)) return;
  const slab = (lit: readonly Point[], low: readonly Point[], top: number, shade: number, plane: number, cracks: number, n: number): void => paintSlab(put, { lit, low, top, shade, plane, far, teal: 0.3 * hash2(k, 7, seed) + 0.1, cracks }, seed + n);
  // the foot goes in on both sides, so that no rock stands there like a box
  const mid = (foot.front[0]![0] + foot.front[14]![0]) / 2, tucked = foot.front.map(([x, y], i): Point => [mid + (x - mid) * 0.94, y - 7 * Math.abs(i / 7 - 1) ** 3]);
  slab(waist.front, tucked, 0.42 * light, 0.12 * light, 0.3, 1, 1);
  slab(crown.front, waist.front, 0.72 * light, 0.36 * light, 0.5, 0, 2);
  slab(crown.back, crown.front, light + 0.06, light - 0.1, 0.86, k % 3 === 0 ? 1 : 0, 0);
}
/** The far and the near half of an outline, each from its left end to its right, cut into even bits so that its corners stay corners. */
function halves(rim: readonly Point[]): { back: Point[]; front: Point[] } {
  const n = rim.length, end = (sign: 1 | -1): number => rim.reduce((best, p, i) => (sign * p[0] > sign * rim[best]![0] ? i : best), 0), from = end(-1), to = end(1);
  const walk = (step: 1 | -1): Point[] => { const way = [rim[from]!]; for (let i = from; i !== to;) { i = (i + step + n) % n; way.push(rim[i]!); } return even(way); };
  const [a, b] = [walk(1), walk(-1)], high = (p: readonly Point[]): number => p.reduce((sum, q) => sum + q[1], 0);
  return high(a) < high(b) ? { back: a, front: b } : { back: b, front: a };
}
function even(way: readonly Point[], bits = 14): Point[] {
  const left = way[0]![0], wide = way[way.length - 1]![0] - left;
  return Array.from({ length: bits + 1 }, (_, i): Point => {
    const x = left + (wide * i) / bits, at = Math.max(1, way.findIndex((p, j) => j > 0 && p[0] >= x - 1e-6)), a = way[at - 1]!, b = way[at]!, t = b[0] === a[0] ? 1 : Math.min(1, Math.max(0, (x - a[0]) / (b[0] - a[0])));
    return [x, a[1] + (b[1] - a[1]) * t];
  });
}
