import { clamp01, smoothstep as smooth } from '../paint/ease.ts';
import { fbm, hash2, noise2 } from '../paint/noise.ts';
import { add, dot, mul, norm, type Build, type V3 } from '../paint/stage.ts';
import { DEG, lathe, LEVEL, MADE, type Flat } from './plazaBuild.ts';
import { F, of } from './plazaInks.ts';

/**
 * The plaza's ground for every picture that shows it (the plaza, the pier): where its round, its paths, its bed and its
 * eight ball posts lie, in metres as in the world model, and how their stones are painted. The paving follows the 1991
 * game's town streets: a pale ground of worn stone with no drawn joints, warm rounded cobbles in drifts, and the cast
 * shade carrying the plane.
 */

/** The sun stands in the south-west, behind the houses: their near walls lie in shade and their shadows come toward the viewer. */
export const SUN = norm([-0.55, 0.98, -0.7]);
/** The plaza's middle and its half widths. */
export const MID: Flat = [12, -22.5], WIDE = 10.8, DEEP = 8.6;
/** The road in from the warden's house, its near end (the hills' painter winds the rest of it, `hills`), and the path to the pier round the boat shed. */
export const ROAD: readonly Flat[] = [[1.5, -18.5], [-2.5, -13.6], [-8.6, -9.2], [-17, -6]];
/** The small path to the red shed's doors, and the cobbled lane that goes in between the side building and the cinema. */
export const DOORS: readonly Flat[] = [[-4.6, -22.8], [-1.5, -22.4], [2.4, -22.4]], LANE: readonly Flat[] = [[14, -17], [16.8, -14], [19, -11.6], [21, -9], [23, -4]];
export const PIER: readonly Flat[] = [[12.6, -29.8], [10.9, -34.6], [10.6, -41], [14, -46.5], [22, -49.5], [30, -51], [36.8, -54]];

/** How far out a place of the plaza lies: 0 in its middle, 1 on its rim, which is an egg and no circle. */
export const out = (x: number, z: number): number => {
  const a = Math.atan2((z - MID[1]) / DEEP, (x - MID[0]) / WIDE);
  return Math.hypot((x - MID[0]) / WIDE, (z - MID[1]) / DEEP) / (1 + 0.06 * Math.sin(a * 3 + 1) + 0.03 * Math.sin(a * 7));
};
export const rim = (a: number, q = 1): Flat => { const m = q * (1 + 0.06 * Math.sin(a * 3 + 1) + 0.03 * Math.sin(a * 7)); return [MID[0] + WIDE * m * Math.cos(a), MID[1] + DEEP * m * Math.sin(a)]; };
/** How far a place is from a path's middle, in metres. */
export const off = (line: readonly Flat[], x: number, z: number): number => {
  let best = 1e9;
  for (let i = 1; i < line.length; i++) {
    const [a, b] = line[i - 1]!, [c, d] = line[i]!, dx = c - a, dz = d - b, t = clamp01(((x - a) * dx + (z - b) * dz) / (dx * dx + dz * dz));
    best = Math.min(best, Math.hypot(x - a - dx * t, z - b - dz * t));
  }
  return best;
};

export const BED = 2.6, KERB = 0.5, FOOT: V3 = [MID[0], LEVEL, MID[1]];
export const bed = (b: Build, foot = FOOT): void => lathe(b, foot, [[BED, -0.1], [BED * 1.02, KERB], [BED * 0.8, KERB + 0.04], [BED * 0.78, KERB - 0.16], [0, KERB - 0.08]], (i) => [0, MADE.kerbSide, MADE.kerbTop, MADE.kerbSide, MADE.soil][i]!, 950, 56);

/** The markers round the rim: square stone posts with a cap and a ball on top, after the 1991 game's harbour town; two stand at each way in. There are eight, like the notes of a scale, each clear of the houses and the picture's edge, for a game to be played on them. Told by their turn round the plaza. */
export const MARKERS: readonly number[] = [79, 113, 139, 166, 196, 224, 283, 313].map((a) => a * DEG);
/** One of them, `n` its number: each leans its own little way. */
export function marker(b: Build, a: number, n: number, level = LEVEL): void {
  const [x, z] = rim(a, 1.03), h = (k: number): number => hash2(n, k, 301), turn = 0.5 + 0.5 * h(1), tall = 1.12 + 0.1 * h(2), lean: V3 = [0.12 * (h(3) - 0.5), 0, 0.12 * (h(4) - 0.5)];
  const u: V3 = [Math.cos(turn), 0, Math.sin(turn)], w: V3 = [-u[2], 0, u[0]], at = (y: number): V3 => add([x, level + y, z], mul(lean, y)), part = 960 + n * 3;
  const block3 = (y: number, half: number, high: number, k: number): number => b.box(at(y + high / 2), mul(u, half), [0, high / 2, 0], mul(w, half), MADE.post, part + k);
  block3(-0.1, 0.44, tall + 0.1, 0);
  block3(tall, 0.52, 0.18, 1);
  const r = 0.52, foot = at(tall + 0.1);
  lathe(b, foot, Array.from({ length: 9 }, (_, i): Flat => { const t = (i / 8) * Math.PI; return [Math.max(0.02, r * Math.sin(t)), r - r * Math.cos(t)]; }), () => MADE.ball, part + 2, 18);
}
/** A round thing, told by its middle and how far round it is. */
export interface Round { x: number; y: number; z: number; r: number }
/** The low roses in the bed: a ring of small bushes along its kerb, the middle left free for the tree. */
export const ROSES: readonly Round[] = Array.from({ length: 20 }, (_, i) => { const a = (i + 0.5 * hash2(i, 1, 391)) * ((Math.PI * 2) / 20), r = BED * (0.67 + 0.05 * hash2(i, 2, 391)), high = 0.25 + 0.11 * hash2(i, 3, 391); return { x: MID[0] + r * Math.cos(a), y: LEVEL + KERB + high * 0.7, z: MID[1] + r * Math.sin(a), r: high }; });

// ---- its stones

/** A marker's post and cap: worn pale stone, its top and sunny sides cream, the others deep violet grey, moss at the foot. */
function postTone(part: number, n: V3, p: V3, dark: boolean): number {
  const y = p[1] - LEVEL, worn = 0.14 * (noise2((p[0] + p[2]) * 5, y * 7, 461) - 0.5), own = 0.08 * (hash2(part, 1, 462) - 0.5);
  if (y < 0.24 * noise2((p[0] - p[2]) * 6, 1, 463)) return of(F.bush, dark ? 0.3 : 0.5);
  if (!dark) return of(F.lime, (n[1] > 0.5 ? 0.96 : 0.82) + worn + own);
  // what light comes back from the paving falls on the side that looks at it
  return of(F.crag, (n[1] > 0.5 ? 0.74 : 0.46) + 0.14 * clamp01(dot(n, [0.8, 0, 0.6])) + worn + own);
}
export const markerTone = (made: number, part: number, n: V3, p: V3, dark: boolean): number => (made === MADE.ball ? ballTone(n, p, dark && dot(n, SUN) > 0.02) : postTone(part, n, p, dark));
/** Its ball: a crescent of sun, a broad dark side, a little light thrown back up from the ground. */
function ballTone(n: V3, p: V3, cast: boolean): number {
  const sun = dot(n, SUN) + 0.1 * (noise2(p[0] * 6, p[1] * 8 + p[2] * 3, 464) - 0.5);
  const pale = cast ? 0.16 : 0;
  if (sun > 0.5) return of(F.lime, 1 - pale);
  if (sun > 0.16) return of(F.lime, 0.8 - pale);
  if (sun > -0.1) return of(F.crag, 0.68 - pale);
  return of(F.crag, sun > -0.42 ? 0.48 : n[1] < -0.45 ? 0.46 : 0.34);
}

/** The bed's kerb: a ring of cut stones, no two as long, each its own near tone; pale on top, a dark joint between them, moss at its foot. */
const CUTS = ((): readonly number[] => { const at = [0]; for (let k = 0; at[k]! < Math.PI * 2 - 0.3; k++) at.push(at[k]! + 0.3 + 0.2 * hash2(k, 1, 321)); return at; })();
export function kerb(made: number, u: number, v: number, dark: boolean, n: V3): number {
  const k = CUTS.findIndex((a, j) => u >= a && u < (CUTS[j + 1] ?? 7)), start = CUTS[k]!, end = CUTS[k + 1] ?? Math.PI * 2, own = 0.13 * (hash2(k, 2, 321) - 0.5);
  const joint = Math.min(u - start, end - u) < 0.026;
  if (made === MADE.kerbTop) return joint ? of(F.lime, dark ? 0.12 : 0.44) : of(F.lime, (dark ? 0.36 : 0.9) + own);
  if (v < 0.3 * noise2(u * 5, 1, 322) - 0.06) return of(F.bush, dark ? 0.3 : 0.5);
  if (v > KERB - 0.09 && !joint) return of(F.crag, (dark ? 0.5 : 0.82) + own);
  return joint ? of(F.crag, 0.12) : of(F.crag, (dark ? 0.36 : 0.56 + 0.2 * clamp01(dot(n, SUN))) + own);
}

/** The pale ground between and under the cobbles, in broad soft patches of three near tones; violet in the shade. */
const pale = (gx: number, gz: number, dark: boolean): number => {
  // paler where feet go: in from the road, round the bed and out to the pier
  const worn = smooth(4.2, 1.2, Math.min(off(WALK, gx, gz), 9)), mottle = Math.round((fbm(gx / 2.6, gz / 2.2, 2, 351) - 0.5) * 5) / 2;
  return dark ? 0.26 + 0.05 * mottle + 0.03 * worn : 0.8 + 0.06 * mottle + 0.1 * worn;
};
const WALK: readonly Flat[] = [[1.5, -18.5], [6, -19.2], [8.4, -24.6], [11.5, -27], [12.6, -29.8]];

/**
 * The plaza: worn cobbles in rings round the bed. They show in drifts, so here the ground is busy with stones and
 * there it is worn pale; each is one flat tone with a lit edge toward the sun and a dark one away from it. Warm ones
 * mostly, some pale, some grey, a rusty one here and there. `edge` is 0 inside and 1 at the rim, where the stones thin out.
 */
export function paving(gx: number, gz: number, dark: boolean, edge: number): number {
  const a = Math.atan2((gz - MID[1]) / DEEP, (gx - MID[0]) / WIDE), r = out(gx, gz) * 10.4 + 0.26 * (noise2(gx / 1.7, gz / 1.7, 352) - 0.5);
  const course = Math.floor(r / 0.66), v = r / 0.66 - course, count = Math.max(8, Math.round(((course + 0.5) * 0.66 * 2 * Math.PI) / 0.94)), turn = (a / (2 * Math.PI) + 1) * count + 0.5 * (course % 2) + 0.6 * hash2(course, 1, 353);
  const stone = Math.floor(turn) % count, s = turn - Math.floor(turn), h = (k: number): number => hash2(stone * 7 + k, course, 354);
  const base = pale(gx, gz, dark), near = smooth(5.4, 3, r);
  const shows = h(1) < 0.62 + 1.5 * (fbm(gx / 4.4 + 3, gz / 3.4, 2, 355) - 0.45) + 0.5 * near - 0.3 * edge;
  // a rounded block, worn askew
  const dx = (s - 0.5 - 0.08 * (h(2) - 0.5)) / (0.41 + 0.06 * h(3)), dv = (v - 0.5 - 0.08 * (h(4) - 0.5)) / (0.39 + 0.06 * h(5)), wide = (Math.abs(dx) ** 3 + Math.abs(dv) ** 3) ** (1 / 3) + 0.14 * (noise2(gx * 3, gz * 3, 356) - 0.5);
  // where the sun's side of the stone is: the lit edge, and the dark one that is its line
  const sunward = dv * (Math.cos(a) * SUN[0] + Math.sin(a) * SUN[2]) + dx * (-Math.sin(a) * SUN[0] + Math.cos(a) * SUN[2]);
  if (!shows || wide > 1.16 || (wide > 1 && sunward > -0.12)) return of(F.lime, base);
  const kind = h(6), own = 0.12 * (h(7) - 0.5);
  if (wide > 1) return dark ? of(F.lime, 0.13) : h(9) > 0.6 ? of(F.tan, 0.56) : of(F.lime, base);
  // by day most stones are only their shaded side, a warm blotch that fades into the pale ground toward the sun
  if (!dark && h(8) < 0.62 && sunward > 0.12 + 0.3 * (noise2(gx * 4, gz * 4, 357) - 0.5)) return of(F.lime, base + 0.04);
  const lip = dark || wide < 0.62 ? 0 : sunward < -0.36 ? -0.1 : 0;
  if (dark && kind < 0.4) return of(F.lime, (kind < 0.2 ? 0.17 : 0.4) + own * 0.5);
  if (kind < 0.62) return of(F.tan, (dark ? 0.27 : 0.76) + own + lip);
  if (kind < 0.72) return dark ? of(F.lime, 0.38 + own * 0.6) : of(F.shingle, 0.7 + own + lip);
  if (kind < 0.78) return of(F.crag, (dark ? 0.4 : 0.7) + own + lip);
  return of(F.tan, (dark ? 0.2 : 0.54) + own + lip);
}

/** The road and the pier's path: the same pale ground, beaten bare, a flat stone showing here and there; earthy at its edges. */
export function trodden(gx: number, gz: number, dark: boolean, edge: number): number {
  const i = Math.floor(gx / 0.9), j = Math.floor(gz / 0.8), d = Math.hypot(gx / 0.9 - i - 0.5, gz / 0.8 - j - 0.5) + 0.16 * (noise2(gx * 3, gz * 3, 361) - 0.5);
  if (hash2(i, j, 362) > 0.62 && d < 0.44) return of(F.tan, (dark ? 0.27 : 0.7) + 0.12 * (hash2(i, j, 363) - 0.5));
  return edge > 0.55 && noise2(gx * 1.4, gz * 1.4, 364) > 0.4 ? of(F.tan, dark ? 0.24 : 0.78) : of(F.lime, pale(gx, gz, dark) - 0.04);
}

