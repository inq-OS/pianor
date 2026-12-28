import { hash2, noise2 } from '../paint/noise.ts';
import { seen, type Build, type Stage, type V3 } from '../paint/stage.ts';
import { F, of } from './pierInks.ts';
import { behind, rope, type Put } from './pierMoored.ts';
import { BOLLARDS, LOW, MADE, STATUE } from './pierShape.ts';
import { DEG, lathe, type Flat } from './plazaBuild.ts';

/**
 * What people have left standing on the platform, and the bollards: told in metres, painted after the 1991 game's own props (atlas
 * mi2-bg-1-051, 1-057, 2-033, 0-008, 1-048): deep colour, streaks of the brush along the grain, black gaps, pale worn edges; the side away
 * from the light is lost in the dark. None stands quite straight.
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

/** What stands on the platform: a leaning cask with an old net slung over it. Mine to move, not part of the pier. */
const BARREL: V3 = [STATUE[0] + 5.45 * Math.cos(80 * DEG), LOW, STATUE[1] + 5.45 * Math.sin(80 * DEG)];
/** How high the cask is, and how far its top leans over sideways, in metres. */
const CASK = 0.84, LEAN: Flat = [0.1, -0.02];
function left(b: Build): void {
  b.bend = (p) => { const y = p[1] - LOW; return [p[0] + LEAN[0] * y, p[1] + 0.12 * (BARREL[0] - p[0]) * y, p[2] + LEAN[1] * y]; };
  lathe(b, BARREL, Array.from({ length: 15 }, (_, i): Flat => { const t = i / 14; return [0.25 + 0.13 * Math.sin(Math.PI * t) ** 0.85, CASK * t]; }), () => MADE.wood, b.part(), 44);
  lathe(b, BARREL, [[0.25, CASK], [0.228, CASK + 0.002], [0.222, CASK - 0.07], [0, CASK - 0.07]], () => MADE.wood, b.part(), 44);
  b.bend = (p) => p;
}

/**
 * The net: hung over the cask's edge, down its side and out over the stones. It is nothing but its strands, dark with a worn pale dash
 * here and there, sagging from knot to knot, and between them one sees what lies behind.
 */
const NET = { wide: 10, long: 30, mesh: 0.12 } as const;
/** Where a place of the net lies: `u` across it (-1 to 1), `v` along it in metres from the cask's edge. */
function slungAt(u: number, v: number): V3 {
  const a = 48 * DEG + u * (0.42 + 0.3 * Math.min(v, 1.1)) + 0.1 * Math.sin(3 * v), drop = CASK + 0.03, down = Math.min(v, drop), over = Math.max(0, v - drop), belly = 0.13 * Math.sin((Math.PI * down) / drop) ** 0.75, r = 0.285 + belly + 0.05 * (down / drop) + over * (0.4 + 0.45 * noise2(u * 3, 1, 888)) + 0.07 * Math.sin(14 * over + 3 * u) * Math.min(1, 3 * over) + 0.05 * Math.sin(u * 9 + 2 * v) * (down / drop), y = drop - down;
  return [BARREL[0] + LEAN[0] * y + r * Math.cos(a), LOW + 0.02 + y + (over > 0 ? 0.2 * Math.max(0, 1 - 1.3 * over) * Math.min(1, 5 * over) * (0.4 + noise2(u * 6, v * 9, 889)) : 0), BARREL[2] + LEAN[1] * y + r * Math.sin(a)];
}
/** Hangs the net into a picture of the walk whose stage this is. */
export function slung(put: Put, stage: Stage): void {
  const { ahead } = stage.view, spot = (i: number, j: number): V3 => slungAt((i / NET.wide) * 2 - 1 + 0.05 * (hash2(i, j, 890) - 0.5), Math.max(0, j) * NET.mesh * 0.5 * (1 + 0.12 * Math.sin(i * 1.7)) + 0.03 * (hash2(j, i, 891) - 0.5));
  // what hangs on the far side of the cask is hidden by it
  const faces = (p: V3): boolean => (p[0] - BARREL[0]) * ahead[0] + (p[2] - BARREL[2]) * ahead[2] < 0.12;
  const run = (from: V3, to: V3, wide: number, seed: number): void => { const long = Math.hypot(to[0] - from[0], to[1] - from[1], to[2] - from[2]); for (let t = 0; t <= 1; t += 0.05) { const p: V3 = [from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t - 0.18 * long * Math.sin(Math.PI * t) * (from[1] > LOW + 0.12 ? 1 : 0), from[2] + (to[2] - from[2]) * t]; if (faces(p)) rope(put, stage, p, seed + t * long, wide, 0.66); } };
  // its own dark on the stones under it
  for (let u = -1; u <= 1; u += 0.02) for (let v = 0.9; v < 1.62; v += 0.01) { const p = slungAt(u, v), [x, y, far] = seen(stage.view, [p[0], LOW + 0.01, p[2]]); if (far > 1 && noise2(u * 9, v * 11, 886) > 0.3) behind(put, stage, far - 0.1)(x, y, of(F.crag, 0.05)); }
  for (let j = 0; j < NET.long; j++) for (let i = 0; i <= NET.wide; i++) for (const g of [-1, 1]) {
    // a hole torn in it, and a frayed end
    if ((i + j) % 2 || i + g < 0 || i + g > NET.wide || (hash2(i * 2 + g, j, 892) > 0.95) || (j === NET.long - 1 && hash2(i, g, 887) > 0.5)) continue;
    run(spot(i, j), spot(i + g, j + 1), 0.014, i + j * 0.37);
  }
  // the corks along its lower edge
  for (let k = 0; k < 5; k++) cork(put, stage, slungAt(-0.95 + k * 0.46 + 0.1 * hash2(k, 1, 860), 1.62 + 0.1 * hash2(k, 2, 860)), k);
}
/** A cork of the net: a crooked disc, lit on top, dark below. */
function cork(put: Put, stage: Stage, p: V3, seed: number): void {
  const [x, y, far] = seen(stage.view, p), r = ((0.036 + 0.016 * hash2(seed, 3, 860)) * stage.view.k) / far, lay = behind(put, stage, far - 0.15);
  if (far > 1) for (let dy = -Math.ceil(r); dy <= r + 1; dy++) for (let dx = -Math.ceil(1.3 * r); dx <= 1.3 * r; dx++) { const q = Math.hypot(dx / 1.3, dy + 0.25 * dx * (hash2(seed, 4, 860) - 0.5)) / r; if (q <= 1) lay(x + dx, y + dy, of(F.tan, dy > 0.4 * r ? 0.05 : dy < -0.3 * r ? 0.78 : dx > 0.4 * r ? 0.26 : 0.46)); }
}

/** Lays it all. */
export function layGear(b: Build): void { casts(b); left(b); }

// ---- how it is painted

/** How much light a side takes, from -1 to 1. It comes along the platform's edge from the sunny side, so that a thing in her shade has a lit side too. */
function sideOf(p: V3, n: V3): number {
  const a = Math.atan2(p[2] - STATUE[1], p[0] - STATUE[0]), g = Math.sin(a - SUNNY) > 0 ? 1 : -1, long = Math.hypot(n[0], n[2]) || 1, [ox, oz] = [Math.cos(a), Math.sin(a)];
  return (n[0] * (0.8 * g * oz + 0.6 * ox) + n[2] * (-0.8 * g * ox + 0.6 * oz)) / long;
}
/** Which way round her the sun stands. */
const SUNNY = Math.atan2(-0.8, -0.55);
/** Old iron: nearly black, scratched by ropes in short pale strokes, a thin bright edge toward the light and a rusty run or two. */
export function castTone(turn: number, y: number, p: V3, n: V3, dark: boolean): number {
  const c = Math.cos(turn), s = Math.sin(turn), lit = sideOf(p, n), round = noise2(c * 9 + p[0], s * 9 + y * 1.6, 872), scratch = noise2(c * 4 + p[2], s * 4 + y * 26, 873), run = noise2(c * 6, s * 6 + y * 0.7 + p[0], 874);
  if (y < 0.07 || n[1] < -0.3) return of(F.iron, 0);
  if (n[1] > 0.5) { const t = noise2(p[0] * 34, p[2] * 13, 875); return of(F.iron, (t > 0.72 ? 0.8 : t > 0.45 ? 0.6 : t > 0.22 ? 0.48 : 0.36) * (dark ? 0.72 : 1)); }
  if (run > 0.7 && y < 0.66 && lit > -0.4) return of(F.rust, round > 0.5 ? 0.5 : 0.2);
  const t = lit + 0.7 * (round - 0.5) + 0.5 * (scratch - 0.5);
  return of(F.iron, (t > 0.92 ? 0.95 : t > 0.7 ? 0.55 : t > 0.35 ? 0.3 : t > -0.1 ? 0.14 : 0) * (dark ? 0.75 : 1));
}
/** The cask: red-brown staves, each of its own tone and streaked along its grain, black gaps, two black hoops with a glint, the shade side lost in the dark; its rim worn pale. */
export function woodTone(turn: number, y: number, p: V3, n: V3, dark: boolean): number {
  const stave = (turn / (2 * Math.PI)) * 15, k = Math.floor(stave), f = stave - k, lit = sideOf(p, n), grain = noise2(stave * 7, y * 2.2 + k * 3, 878), fine = noise2(stave * 17, y * 6 + k, 879);
  if (y > CASK - 0.022) return of(F.cask, fine > 0.6 || f < 0.12 ? 0.1 : (lit > 0.1 ? 0.95 : 0.62) * (dark ? 0.84 : 1));
  if (n[1] > 0.7 || (n[1] > -0.2 && Math.hypot(p[0] - BARREL[0] - LEAN[0] * y, p[2] - BARREL[2] - LEAN[1] * y) < 0.229)) return of(F.cask, 0);
  const hoop = [0.17, 0.62].find((h) => Math.abs(y - h) < 0.034);
  if (hoop !== undefined) return lit > 0.72 && y > hoop + 0.004 && fine > 0.3 ? of(F.iron, 0.92) : lit > 0.4 && y > hoop + 0.014 ? of(F.iron, 0.5) : of(F.iron, 0.02);
  if (y < 0.03 || [0.17, 0.62].some((h) => h - y > 0 && h - y < 0.055)) return of(F.cask, lit > 0.3 ? 0.14 : 0);
  if (f < 0.1 + 0.05 * grain) return of(F.cask, 0);
  const edge = f < 0.24 && lit > 0.25 && fine > 0.35 ? 0.2 : 0, t = 0.33 + 0.36 * lit + 0.26 * (hash2(k, 1, 877) - 0.5) + 0.62 * (grain - 0.5) + 0.26 * (fine - 0.5) + edge;
  return of(F.cask, Math.max(0.03, Math.min(1, t * (dark ? 0.7 : 1.05))));
}
