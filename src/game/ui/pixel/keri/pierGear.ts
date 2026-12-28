import { hash2, noise2 } from '../paint/noise.ts';
import { add, norm, type Build, type V3 } from '../paint/stage.ts';
import { F, of } from './pierInks.ts';
import { BOLLARDS, LOW, MADE, STATUE } from './pierShape.ts';
import { corner, DEG, lathe, type Flat } from './plazaBuild.ts';

/**
 * What people have left standing on the platform, and the bollards: told in metres, painted flat. Each has a lit strip on one side, a
 * middle tone, a shade and near-black, with hard edges between them and no rounding off; none stands quite straight.
 */

/** The bollards' outline, foot to crown: how wide at which height. */
const CAST: readonly Flat[] = ((): Flat[] => {
  const knots: readonly Flat[] = [[0.33, -0.2], [0.33, 0], [0.3, 0.08], [0.235, 0.2], [0.2, 0.42], [0.205, 0.6], [0.26, 0.7], [0.37, 0.76], [0.425, 0.84], [0.42, 0.93], [0.36, 1.02], [0.22, 1.09], [0, 1.12]], q = (i: number): Flat => knots[Math.max(0, Math.min(knots.length - 1, i))]!;
  return knots.slice(1).flatMap((_, i) => [0, 1, 2].map((k): Flat => { const t = k / 3, m = (n: 0 | 1): number => 0.5 * (2 * q(i)[n] + (q(i + 1)[n] - q(i - 1)[n]) * t + (2 * q(i - 1)[n] - 5 * q(i)[n] + 4 * q(i + 1)[n] - q(i + 2)[n]) * t * t + (3 * q(i)[n] - q(i - 1)[n] - 3 * q(i + 1)[n] + q(i + 2)[n]) * t ** 3); return [Math.max(0, m(0)), m(1)]; })).concat([[0, 1.12]]);
})();
/** Lets what is laid next lean over from its foot, and be out of round by `rough`. */
function crooked(b: Build, foot: V3, seed: number, rough: number): void {
  const lean: Flat = [0.2 * (hash2(seed, 1, 706) - 0.5), 0.2 * (hash2(seed, 2, 706) - 0.5)];
  b.bend = (p) => { const x = p[0] - foot[0], z = p[2] - foot[2], y = p[1] - foot[1], a = Math.atan2(z, x), out = 1 + rough * (noise2(1.6 * Math.cos(a) + seed * 7, 1.6 * Math.sin(a) + 1.3 * y, 881) - 0.5); return [foot[0] + x * out + lean[0] * y, p[1] + rough * 0.5 * x * (y > 0.5 ? 1 : 0), foot[2] + z * out + lean[1] * y]; };
}
function casts(b: Build): void {
  BOLLARDS.forEach((foot, i) => {
    const s = foot[1] === LOW ? 0.85 : 1.1;
    crooked(b, foot, i, 0.34);
    lathe(b, foot, CAST.map(([r, y]): Flat => [r * s, y * s]), () => MADE.cast, b.part(), 40);
  });
  b.bend = (p) => p;
}

/** What stands on the platform: a tarred barrel, and a heap of net with its corks. Mine to move, not part of the pier. */
const BARREL: V3 = [STATUE[0] + 5.35 * Math.cos(83 * DEG), LOW, STATUE[1] + 5.35 * Math.sin(83 * DEG)], HEAP: V3 = [STATUE[0] + 5.75 * Math.cos(68 * DEG), LOW, STATUE[1] + 5.75 * Math.sin(68 * DEG)];
/** How high the barrel is. */
const CASK = 0.82;
/** How far a place of the heap lies on a fold of the net (to 1) or down between two of them (0), by the turn round its middle. */
const foldOf = (a: number, t: number): number => 0.5 + 0.5 * Math.cos(5 * a + 2.6 * noise2(2 * Math.cos(a), 2 * Math.sin(a) + 1.4 * t, 882) + 1.8 * t);
function left(b: Build): void {
  crooked(b, BARREL, 9, 0.1);
  lathe(b, BARREL, Array.from({ length: 13 }, (_, i): Flat => { const t = i / 12; return [0.27 + 0.1 * Math.sin(Math.PI * t) ** 0.8, CASK * t]; }), () => MADE.wood, b.part(), 40);
  lathe(b, BARREL, [[0.27, CASK], [0.235, CASK + 0.002], [0.23, CASK - 0.06], [0, CASK - 0.06]], () => MADE.wood, b.part(), 40);
  b.bend = (p) => p;
  const part = b.part(), n = 64, m = 14, place = (i: number, j: number): V3 => {
    const a = (i / n) * 2 * Math.PI, t = j / m, fold = foldOf(a, t), r = 0.66 * (1 + 0.24 * Math.sin(2 * a + 1) + 0.16 * (fold - 0.5) + 0.2 * (noise2(2 * Math.cos(a) + 4, 2 * Math.sin(a), 883) - 0.5)) * (1 - t) ** 0.62, x = r * Math.cos(a), z = 0.8 * r * Math.sin(a);
    return [HEAP[0] + x, HEAP[1] + 0.27 * t ** 0.55 * (0.62 + 0.7 * noise2(x * 5 + 3, z * 5, 859)) + 0.07 * fold * Math.sin(Math.PI * Math.min(1, t * 1.2)), HEAP[2] + z];
  };
  const c = (i: number, j: number): ReturnType<typeof corner> => { const a = (i / n) * 2 * Math.PI; return corner(place(i, j), a, j / m, norm([Math.cos(a), 0.6, Math.sin(a)])); };
  for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) b.quad(c(i, j), c(i + 1, j), c(i + 1, j + 1), c(i, j + 1), MADE.net, part);
  for (let k = 0; k < 4; k++) { const p = place(6 + k * 15 + 6 * hash2(k, 1, 860), 2 + 6 * hash2(k, 2, 860)), r = 0.06 + 0.035 * hash2(k, 3, 860); crooked(b, p, 20 + k, 0.5); lathe(b, add(p, [0, 0.01, 0]), [[r * 0.8, -r], [r, -r * 0.5], [r, r * 0.4], [r * 0.75, r * 0.8], [0, r * 0.85]], () => MADE.cork, b.part(), 9); }
  b.bend = (p) => p;
}
/** Lays it all. */
export function layGear(b: Build): void { casts(b); left(b); }

// ---- how it is painted

/** Which of the four flat tones a side has: 3 the lit strip, 2 the middle, 1 the shade, 0 nearly black. The light comes along the platform's edge from the sunny side, so that a thing in her shade has a lit side too. */
function sideOf(p: V3, n: V3, wob: number): 0 | 1 | 2 | 3 {
  const a = Math.atan2(p[2] - STATUE[1], p[0] - STATUE[0]), g = Math.sin(a - SUNNY) > 0 ? 1 : -1, long = Math.hypot(n[0], n[2]) || 1, [ox, oz] = [Math.cos(a), Math.sin(a)], lit = (n[0] * (0.86 * g * oz + 0.5 * ox) + n[2] * (-0.86 * g * ox + 0.5 * oz)) / long + wob;
  return lit > 0.8 ? 3 : lit > 0.42 ? 2 : lit > -0.3 ? 1 : 0;
}
/** Which way round her the sun stands. */
const SUNNY = Math.atan2(-0.8, -0.55);
/** Old iron: one cold strip of light, the rest nearly black; the crown rubbed by ropes, one patch of rust where the rain stands. */
export function castTone(turn: number, y: number, p: V3, n: V3, dark: boolean): number {
  const c = Math.cos(turn), s = Math.sin(turn), dab = noise2(c * 3 + p[0], s * 3 + y * 2.2, 872) - 0.5, side = sideOf(p, n, 0.5 * dab), rust = noise2(c * 1.5 + p[2], s * 1.5 + y * 1.6, 873) + 0.25 * dab;
  if (y < 0.1 || (n[1] < -0.25)) return of(F.iron, 0);
  if (n[1] > 0.62) return of(F.iron, dark ? (dab > 0.02 ? 0.5 : 0.36) : dab > 0.02 ? 0.9 : 0.7);
  if (rust > 0.7 && side > 0) return of(F.rust, [0, 0.12, 0.4, dark ? 0.52 : 0.68][side]!);
  return of(F.iron, (dark ? [0, 0.12, 0.3, 0.55] : [0, 0.18, 0.46, 0.86])[side]!);
}
/** The barrel: staves told apart only where the light is, two dark hoops, warm wood that goes from yellow to a brown nearly black. */
export function woodTone(turn: number, y: number, p: V3, n: V3, dark: boolean): number {
  if (n[1] > 0.7) return y > CASK - 0.03 ? of(F.tan, dark ? 0.5 : 0.8) : of(F.boards, 0);
  const stave = (turn / (2 * Math.PI)) * 13, k = Math.floor(stave), streak = noise2(stave * 2.6, y * 1.7, 878) - 0.5, side = sideOf(p, n, 0.4 * streak + 0.16 * (hash2(k, 1, 877) - 0.5)), tilt = y + 0.018 * Math.sin(turn + 1);
  if ([0.2, 0.6].some((h) => Math.abs(tilt - h) < 0.032)) return of(F.iron, side === 3 ? 0.42 : side === 2 ? 0.14 : 0);
  if (y < 0.035 || (stave - k < 0.11 && side > 1 && noise2(k * 3, y * 6, 876) > 0.3)) return of(F.boards, 0);
  return side === 3 ? of(F.tan, dark ? 0.56 : 0.76) : side === 2 ? of(F.rust, dark ? 0.5 : 0.68) : side === 1 ? of(F.rust, dark ? 0.18 : 0.26) : of(F.boards, 0.06);
}
/** A cork: a pale top, a dark side. */
export const corkTone = (p: V3, n: V3, dark: boolean): number => (n[1] > 0.5 ? of(F.tan, dark ? 0.66 : 0.86) : of(F.rust, sideOf(p, n, 0) > 1 ? 0.5 : 0.1));
/** The net: flat folds, nearly black between them; its meshes show only on the folds the light falls on. */
export function netTone(a: number, t: number, n: V3, dark: boolean, p: V3): number {
  const fold = foldOf(a, t) + 0.3 * (noise2(p[0] * 9, p[2] * 9 + p[1] * 7, 884) - 0.5), side = sideOf(p, n, 0.5 * (noise2(p[0] * 4, p[2] * 4, 885) - 0.5));
  if (fold < 0.24 || t < 0.05) return of(F.crag, 0.03);
  const u = (((a * 4.6 + t * 6) % 1) + 1) % 1, v = (((a * 4.6 - t * 6) % 1) + 1) % 1, knot = u < 0.26 || v < 0.26, lit = side + (fold > 0.62 ? 1 : 0);
  if (lit >= 3) return of(F.tan, knot ? 0.24 : dark ? 0.52 : 0.7);
  if (lit === 2) return knot ? of(F.tan, dark ? 0.46 : 0.56) : of(F.rust, 0.1);
  return knot && lit === 1 && noise2(p[0] * 6, p[2] * 6, 886) > 0.45 ? of(F.rust, 0.34) : of(F.boards, 0.06);
}
