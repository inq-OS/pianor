import { clamp01 } from '../paint/ease.ts';
import { fbm, hash2, noise2 } from '../paint/noise.ts';
import { Build, dot, Stage, type Tri, type V3, type View } from '../paint/stage.ts';
import type { Crag } from './pierCrag.ts';
import { carvedAt, carvedRelief, ledgeAt } from './pierCarved.ts';
import { LOW, MADE, STATUE, SUN } from './pierShape.ts';
import { corner, DEG } from './plazaBuild.ts';

/**
 * Her boulder in the round, for the walk round the platform (`pierRound.ts`): a mass split along a few great flat faces, in
 *metres, drawn in toward her robe, and carved ever more finely the higher it reaches (`pierCarved.ts`). Its beds are one tilted stack that runs through
 * the whole boulder, so they climb on one side and sink on the other.
 */

/** Turns are counted from the way she is looked up at; the seam where they begin again lies under the pier. */
const FRONT = -40, SEAM = -158;
const TOP = 6.1, FINE = 46.8, ROUGH = 4.3;
/** A great face: its way out, and how far from her axis it lies. */
interface Face { n: V3; d: number }
const FACES: readonly Face[] = ((): Face[] => {
  const faces: Face[] = [];
  // three rounds of faces, the lowest nearly upright, each leaning further in
  for (const [count, y, r, lean, seed] of [[9, 1.4, 4.35, 3, 1], [8, 3.7, 4.2, 17, 2], [7, 5.3, 3.45, 46, 3]] as const) for (let k = 0; k < count; k++) {
    const a = (((k + 0.62 * (hash2(k, seed, 821) - 0.5) + 0.3 * seed) / count) * 360 + 11) * DEG, e = (lean + 13 * (hash2(k, seed, 822) - 0.5)) * DEG, out = r * (1 + 0.1 * (hash2(k, seed, 823) - 0.5));
    const n: V3 = [Math.cos(e) * Math.cos(a), Math.sin(e), Math.cos(e) * Math.sin(a)];
    faces.push({ n, d: n[0] * out * Math.cos(a) + n[1] * y + n[2] * out * Math.sin(a) });
  }
  return faces;
})();
/** Which face shows at a turn (radians) and a height, and how far out the stone reaches there. */
function outAt(a: number, y: number): { face: number; r: number } {
  let face = 0, r = 9;
  FACES.forEach(({ n, d }, i) => { const toward = n[0] * Math.cos(a) + n[2] * Math.sin(a), at = toward > 0.05 ? (d - n[1] * y) / toward : 9; if (at < r) { r = at; face = i; } });
  return { face, r };
}
/** How far out the stone reaches that was carved toward her: wide at the foot, drawn in more and more quickly, then steep up to her robe; at her back, under the pier, the rock was left as it was. */
const WAIST: readonly (readonly [number, number])[] = [[0, 4.45], [0.7, 4.2], [1.2, 3.55], [1.8, 2.75], [2.4, 2.2], [3, 1.9], [3.8, 1.68], [4.6, 1.53], [5.3, 1.4], [6.1, 1.24], [9, 1.2]];
/** The way she faces, and how far her middle stands off the boulder's where her robe begins, in metres. */
const FACES_TO = -12 * DEG, LEAN = [-0.165, 0.66] as const;
function drawnIn(a: number, high: number): number {
  // low down the outline goes in steps
  const [px, py] = paper(a, high), l = ledgeAt(px, py), up = l.foot + l.high * (l.over < 0.7 ? 0.32 * l.over : 0.224 + 0.776 * ((l.over - 0.7) / 0.3)), y = high + (up - high) * 0.85 * clamp01((2.9 - high) / 0.8);
  const i = Math.max(1, WAIST.findIndex(([h]) => h >= y)), [h0, r0] = WAIST[i - 1]!, [h1, r1] = WAIST[i]!, off = Math.abs(((((a / DEG - SEAM) % 360) + 540) % 360) - 180), back = clamp01((46 - off) / 20) * clamp01((3.02 - y) / 0.34), slim = r0 + ((r1 - r0) * (y - h0)) / (h1 - h0), was = outAt(a, y).r;
  // near her robe she is less deep than wide
  const deep = 1 - 0.28 * clamp01((y - 2.4) / 2.4) * Math.cos(a - FACES_TO) ** 2;
  return Math.max(was * back + slim * deep * (1 - back), 0.2) + 0.22 * (was - 4.2) * clamp01((2.4 - y) / 2);
}
/** Where a turn and a height lie on the paper the rock's recipe is told on, and how far its beds have sunk there. */
function paper(turn: number, high: number): [x: number, y: number, dip: number] {
  const a = turn - FRONT * DEG;
  return [a * ROUGH * FINE, (TOP + 0.4 - high) * FINE, (0.24 * Math.sin(a) + 0.14 * Math.cos(a)) * ROUGH * FINE];
}
/** How far out the skin of the rock lies: its faces, each block standing out of them or lying back, and drawn in a little at its foot. */
function skin(a: number, y: number): number {
  const c = Math.cos(a), s = Math.sin(a), rough = 0.16 * (fbm(c * 5 + 9, s * 5 + y * 1.3, 2, 824) - 0.5) + 0.05 * (noise2(c * 17, s * 17 + y * 5, 825) - 0.5) + carvedRelief(...paper(a, y));
  return drawnIn(a, y) + rough - 0.35 * clamp01(1 - (y - LOW) / 0.7) ** 2;
}
/** How light a face lies: the sun's side pale, the other in shade with the light off the sea on it, no two quite alike. */
const LIGHT: readonly number[] = FACES.map(({ n }, i) => { const sun = dot(n, SUN), sea = Math.max(0, -n[0] * SUN[0] - n[2] * SUN[2]); return clamp01(0.42 + 0.32 * Math.max(0, sun) + 0.24 * Math.min(0, sun) + 0.1 * sea + 0.2 * (hash2(i, 5, 826) - 0.5)); });

/** The boulder as triangles; `u` is the turn, `v` the height. */
export function layRock(b: Build): void {
  const part = b.part(), around = 960, up = 220, [x0, z0] = STATUE;
  const c = (i: number, j: number): ReturnType<typeof corner> => { const a = (i / around) * 2 * Math.PI + SEAM * DEG, y = 0.2 + ((TOP - 0.2) * j) / up, r = Math.max(0.2, skin(a, y)); const lean = clamp01((y - 0.8) / 2.6); return corner([x0 + r * Math.cos(a) + LEAN[0] * lean, y, z0 + r * Math.sin(a) + LEAN[1] * lean], a, y, FACES[outAt(a, y).face]!.n); };
  for (let i = 0; i < around; i++) for (let j = 0; j < up; j++) b.quad(c(i, j), c(i + 1, j), c(i + 1, j + 1), c(i, j + 1), MADE.rock, part);
}

const places = new Map<number, number>();
/** How light the great masses are round a place, told as `cragAt` asks it: without a hard step where two faces meet. */
function massAt(x: number, y: number): number {
  const key = Math.round(x) * 4096 + Math.round(y), known = places.get(key);
  if (known !== undefined) return known;
  let sum = 0;
  for (const [dx, dy] of [[0, 0], [-9, 0], [9, 0], [0, -9], [0, 9]] as const) { const wx = x + dx + 9 * (noise2(x / 21, y / 21, 335) - 0.5), wy = y + dy; sum += LIGHT[outAt(wx / (ROUGH * FINE) + FRONT * DEG, TOP + 0.4 - wy / FINE).face]!; }
  places.set(key, sum / 5);
  return sum / 5;
}
/** The rock at a turn (radians, from the seam on) and a height. */
export function rockAt(turn: number, high: number): Crag {
  const [x, y, dip] = paper(turn, high), crag = carvedAt(x, y, dip, massAt, -Math.sin(turn) * SUN[0] + Math.cos(turn) * SUN[2]), foot = clamp01(1 - (high - LOW) / (0.25 + 0.5 * noise2(turn * 7, 1, 827)));
  return { stone: crag.stone, tone: clamp01(crag.tone - 0.26 * foot) };
}
let alone: readonly Tri[] | undefined;
/** The rock as a view of `w` by `h` pixels sees it, for her to be carved from: what it is at a pixel, if it is there. */
export function rockSeen(view: View, w: number, h: number): (x: number, y: number) => { crag: Crag; high: number; up: number } | undefined {
  if (!alone) { const b = new Build(); layRock(b); alone = b.tris; }
  const stage = new Stage(w, h, view);
  stage.lay(alone, () => false);
  return (x, y) => { const i = y * w + x; return stage.made[i] ? { crag: rockAt(stage.uv[i * 2]!, stage.at[i * 3 + 1]!), high: stage.at[i * 3 + 1]!, up: stage.n[i * 3 + 1]! } : undefined; };
}
