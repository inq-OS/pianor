import type { SkyPhase } from '../../../../core/sky/skyPhase.ts';
import { clamp01 } from '../paint/ease.ts';
import { grain } from '../paint/grain.ts';
import { fbm, hash2, noise2 } from '../paint/noise.ts';
import { add, Build, cross, dot, mix, mul, norm, seen, rayOf, Stage, sub, viewFrom, type Corner, type V3, type View } from '../paint/stage.ts';
import { paintFairy, PAN } from './hutFairy.ts';
import { litPlaces, type HutStill, type LitPlace } from './hutFire.ts';
import { BOAT, HORIZON, of, paintBoat, paintClouds, paintMooring, paintSea, paintShallows, paintSkerries, paintSky, paintVillage, seaOf, SHARED, skerryStands, type Lens } from './hutScene.ts';
import { brushOn } from './kit/kit.ts';
import { lampLit } from './kit/lights.ts';
import type { SeaStand } from './kit/water.ts';

/**
 * The docks hut from the sea (`docs/keri/scene-docks.md`, "The hut's own scenes"): the round thatched hut on its boulder,
 * the stair hacked into the rock, the rock hollowed out under the hut on the left, the walk that hugs it. What
 * lies round it (sky, shore, lighthouse, sea, boat) is painted by `hutScene.ts`, the stone fairy with the firepan by `hutFairy.ts`.
 *
 * Metres: the hut's middle is the origin, `y` up from the sea, `z` away from the shore. After the 1991 game: the rock's
 * slabs and seams from its grey cliff (mi2-bg-1-058), the thatch from its treehouse (mi2-bg-1-061), the wood from its dock
 * (mi2-bg-2-028).
 */

export const HUT_W = 640, HUT_H = 360;
const DEG = Math.PI / 180;

/** The floor's height, the eaves' height and how far the hut leans out over the water (sideways metres per metre up). */
const FLOOR = 3.35, EAVES = 5.55, LEAN = 0.075;
/** The viewer: on the water off the walk's bend, low, so the rock stands high over the far shore. */
const EYE: V3 = [-8.5, 1.78, 9.95], AT: V3 = [-0.3, 3.15, 0.1];
export const hutView = (): View => viewFrom(EYE, AT, 488, 378, 203);
/** The level way from the picture's left to its right. */
const SIDEWAYS: V3 = norm([hutView().right[0], 0, hutView().right[2]]);
/** Where the light comes from: the sun high at the right, a little behind the hut, so the stair is lit and the hollow is dark. */
const SUN = norm([-0.62, 0.74, 0.10]);

const R = SHARED.run, F = SHARED.fine;
/** The picture's runs, for the art tools and the rules' test. */
export const hutRuns = (): Readonly<Record<string, readonly number[]>> => SHARED.fine;
export const hutPalette = (phase: SkyPhase): readonly number[] => SHARED.at(phase);

const MADE = { none: 0, rock: 1, wood: 2, thatch: 3, under: 4, plank: 5, rope: 6, metal: 7, glass: 8, pole: 9, beam: 10 } as const;

const lut = (t: readonly (readonly [number, number])[], x: number): number => {
  if (x <= t[0]![0]) return t[0]![1];
  for (let i = 1; i < t.length; i++) if (x <= t[i]![0]) { const [a, p] = t[i - 1]!, [b, q] = t[i]!; const k = (x - a) / (b - a); return p + (q - p) * k; }
  return t[t.length - 1]![1];
};
const turn = (a: number): number => ((a % 360) + 540) % 360 - 180;
const polar = (deg: number, r: number, y: number): V3 => [r * Math.cos(deg * DEG), y, r * Math.sin(deg * DEG)];

// ---- the boulder

/**
 * The boulder's own heights: it was modelled with its floor at 2.95 and is stretched above the walk, so that somebody can
 * stand on the walk under the overhang (about two metres). Everything in `inRock` and `rock` is told in these.
 */
const rockY = (y: number): number => (y < 1 ? y : 1 + ((y - 1) * 1.95) / (FLOOR - 1));
const ROCK_FLOOR = rockY(FLOOR);

/**
 * The stair is one rough cleft hacked straight into the boulder, up from the walk to the hut's door, away from the viewer
 * and to the right: its foot, its way and the way across it (away from the hut).
 */
const FOOT: readonly [number, number] = [-2.42, 3.42], UPWAY: readonly [number, number] = [-0.1, -0.995], ACROSS: readonly [number, number] = [-0.995, 0.1];
/** The steps, whose fronts were cut to face the water: how far up the cleft each begins, its height, how askew its front runs, how deep feet have worn it, and between which places across the cleft it lies when it does not go from wall to wall. No two alike. */
const STEPS: readonly { from: number; high: number; askew: number; dip: number; left?: number; right?: number }[] = [
  { from: -0.06, high: 1.22, askew: 1.04, dip: 0.02, left: 0.02 },
  { from: 0.5, high: 1.52, askew: 0.86, dip: 0.03, right: 0.66 },
  { from: 1.12, high: 1.88, askew: 0.94, dip: 0.03 },
  { from: 1.66, high: 2.2, askew: 0.74, dip: 0.07 },
  { from: 2.14, high: 2.58, askew: 0.94, dip: 0.04 },
  { from: 2.66, high: 2.93, askew: 0.76, dip: 0.02 },
];
const cleft = (x: number, z: number): { up: number; out: number } => ({ up: (x - FOOT[0]) * UPWAY[0] + (z - FOOT[1]) * UPWAY[1], out: (x - FOOT[0]) * ACROSS[0] + (z - FOOT[1]) * ACROSS[1] });
/** The step at a place in the cleft (-1 before the first). */
function stepAt(up: number, out: number): number {
  let k = -1;
  for (const [i, { from, askew, left = -9, right = 9 }] of STEPS.entries()) {
    const chipped = 0.13 * (noise2(up * 3.2, i * 5, 24) - 0.5);
    if (up > from + askew * out + 0.13 * (noise2(out * 3.2 + 9, i * 7, 21) - 0.5) && out > left + chipped && out < right + chipped) k = i;
  }
  return k;
}
/**
 * The cleft's two walls. The stair does not go straight up: whoever cut it began well to the right, turned left with the
 * second step and wandered on, so the walls stand to one side and the other from step to step.
 */
const treadOf = (up: number, out: number): number => up - 0.84 * out;
const wallIn = (up: number, y: number, out: number): number => -0.66 - 0.32 * (noise2(up * 1.7, y * 2.1, 14) - 0.4) - 0.1 * (y - 1.6) + lut([[1.4, 0], [1.75, 0.16], [2.3, 0]], treadOf(up, out));
const wallOut = (up: number, y: number, out: number): number => 0.68 + 0.42 * (noise2(up * 1.5 + 20, y * 1.8, 15) - 0.4) + 0.22 * (y - 1.6) + lut([[0.82, 0.42], [0.98, 0.1], [1.2, 0], [1.6, 0], [1.8, 0.16], [2.3, 0]], treadOf(up, out));

/** A slab of the rock at a place on its face: which one, and how near its seam (0 on the seam). Slabs are wider than tall and lie askew. */
function slab(deg: number, y: number): { id: number; seam: number; over: number } {
  const u = (deg * DEG * 3.6 + 0.5 * noise2(y * 1.7, deg / 30, 18)) / 1.05 + 40, w = (y + 0.3 * Math.sin(deg * DEG * 2.3 + 1) + 0.12 * u) / 0.5 + 20;
  let best = 9, next = 9, id = 0, over = 0;
  for (let j = Math.floor(w) - 1; j <= Math.floor(w) + 1; j++) for (let i = Math.floor(u) - 1; i <= Math.floor(u) + 1; i++) {
    const cx = i + 0.5 + (hash2(i, j, 5) - 0.5) * 0.9, cy = j + 0.5 + (hash2(i, j, 6) - 0.5) * 0.9;
    const d = Math.max(Math.abs(u - cx) * 0.95, Math.abs(w - cy)) * 0.6 + 0.5 * Math.hypot(u - cx, w - cy) * (0.7 + 0.7 * hash2(i, j, 8));
    if (d < best) { next = best; best = d; id = i * 131 + j; over = w - cy; } else if (d < next) next = d;
  }
  return { id, seam: next - best, over };
}

/** How far out the uncut boulder reaches at a turn and a height. It carries a shoulder on the right, which the stair is cut into. */
function reach(deg: number, y: number): number {
  const t = turn(deg - 163), shoulder = Math.max(0, 1 - Math.abs(t / 60) ** 3);
  const plain = lut([[-0.6, 4.35], [0, 4.2], [1, 3.95], [2, 3.45], [2.6, 2.95], [2.95, 2.5]], y);
  const broad = lut([[-0.6, 4.75], [0, 4.6], [1, 4.35], [2, 4.15], [2.7, 3.9], [3.1, 3.55], [3.5, 2.7]], y);
  return plain + (broad - plain) * shoulder;
}

function inRock(x: number, height: number, z: number): boolean {
  const y = rockY(height);
  if (y > 3.6 || y < -0.6) return false;
  const r = Math.hypot(x, z);
  if (r > 5) return false;
  const deg = Math.atan2(z, x) / DEG, big = noise2(deg / 24 + 9, y * 1.1, 3) - 0.5;
  // the hut's stone: a thick worn plate that sticks out over the hollow, thicker toward its middle
  if (y < ROCK_FLOOR && r < 2.72 + 0.14 * big + 0.07 * (noise2(deg / 5 + 40, y * 3, 6) - 0.5) - Math.max(0, 2.74 - y) * 0.9 && y > 2.58 + 0.05 * (r > 1 ? r - 1 : 0) + 0.14 * (noise2(deg / 11 + 30, 1, 4) - 0.5)) return true;
  const s = slab(deg, y);
  if (r > reach(deg, y) + 0.4 * big + 0.26 * (hash2(s.id, 1, 9) - 0.5) - (s.seam < 0.07 ? 0.08 : 0)) return false;
  const { up, out } = cleft(x, z);
  // hollowed out on the side of the sea, down to a stalk that spreads at its foot
  const t = turn(deg - 33), edge = 91 + 12 * (noise2(y * 1.5 + 4, r * 0.7, 12) - 0.5) + 7 * (hash2(slab(deg, y).id, 4, 9) - 0.5) + 3 * (noise2(y * 7, r, 11) - 0.5) - (y < 1.5 ? (1.5 - y) * 5 : 0);
  if (Math.abs(t) < edge && r > lut([[-0.6, 2.5], [0, 1.9], [0.6, 1.35], [1.2, 1.02], [2, 0.98], [2.35, 1.12], [2.6, 1.6], [2.75, 2.5]], y) + 0.4 * (noise2(deg / 22 + 7, y * 1.3, 13) - 0.5) + 0.2 * (hash2(s.id, 3, 9) - 0.5)) return false;
  // the shoulder's top: low toward the viewer, a knob beside the door
  if (r > 2.5 && out > wallOut(up, y, out)) {
    const along = Math.max(-0.6, Math.min(3.2, up)), by = lut([[-0.6, 0.8], [0, 0.86], [2.6, 2.1], [2.95, 2.5], [3.1, 3.2]], along);
    // the rock left standing outside the steps: a broken rim, here knee high, there gone, that falls away outward
    if (y > by + 0.5 * (noise2(up * 2.1 + 5, 3, 19) - 0.45) - 0.3 * Math.max(0, out - 0.7) + 0.12 * (noise2(up * 6, out * 4, 20) - 0.5)) return false;
  }
  if (up > -1.4 && up < 3.75 && out > wallIn(up, y, out) && out < wallOut(up, y, out)) {
    const k = stepAt(up, out), step = STEPS[Math.max(0, k)]!, high = k < 0 ? 0.9 : step.high;
    if (y > high - 0.15 * clamp01(1 - (up - step.from - step.askew * out) / 0.4) - step.dip * Math.max(0, 1 - ((out - 0.5 * (hash2(k, 3, 22) - 0.5)) / 0.36) ** 2) + 0.04 * (noise2(x * 5, z * 5, 16) - 0.5) + 0.06 * Math.max(0, Math.abs(out) - 0.4)) return false;
  }
  return y < ROCK_FLOOR || (y < ROCK_FLOOR + Math.min(0.1, 0.8 * (r - 2.62)) + 0.12 * (noise2(deg / 4, 2, 17) - 0.5) && r > 2.62 && out > 0.3 && up > 1.6);
}

// ---- the hut

function hut(b: Build): void {
  const lean = (p: V3): V3 => [p[0] + (p[1] - FLOOR) * LEAN * 0.77, p[1], p[2] + (p[1] - FLOOR) * LEAN * 0.64];
  b.bend = lean;
  const posts = [204, 237, 270, 331, 392, 455, 520].map((deg, i) => ({ deg, out: 2.1, off: (hash2(i, 1, 31) - 0.5) * 9 }));
  for (const [i, q] of posts.entries()) {
    const foot = polar(q.deg, q.out, FLOOR - 0.08), top = polar(q.deg + q.off * 0.5, q.out + 0.05 + 0.12 * (hash2(i, 2, 31) - 0.5), EAVES + 0.3);
    const knee = add(mix(foot, top, 0.5), [0.07 * (hash2(i, 3, 31) - 0.5), 0, 0.09 * (hash2(i, 4, 31) - 0.5)]);
    b.pole([foot, mix(foot, knee, 0.5), knee, mix(knee, top, 0.5), top], (t) => 0.165 - 0.045 * t, MADE.pole);
  }
  const arc = (from: number, to: number, r: number, y: number, thick: number, seed: number): void => {
    const n = Math.max(2, Math.ceil((to - from) / 7));
    b.pole(Array.from({ length: n + 1 }, (_, i) => polar(from + ((to - from) * i) / n, r, y + 0.05 * (noise2(i * 0.6, seed, 33) - 0.5) - 0.02 * Math.sin((i / n) * Math.PI * 4))), () => thick, MADE.pole);
  };
  arc(0, 360, 2.12, EAVES + 0.05, 0.1, 1);
  for (const [from, to] of [[331, 520], [204, 296]] as const) {
    arc(from, to, 2.1, FLOOR + 0.07, 0.075, from);
    arc(from, to, 2.12, FLOOR + 0.94, 0.085, from + 1);
    arc(from, to, 2.12, FLOOR + 0.5, 0.045, from + 2);
    // few stout balusters, no two alike, one gone and one broken short
    for (let k = 0, a = from + 7; a < to - 4; k++, a += 8.6 + 3 * hash2(k, from, 34)) {
      if (hash2(k, from, 35) < 0.07) continue;
      const slant = (hash2(k, from, 36) - 0.5) * 5;
      b.pole([polar(a, 2.11, FLOOR + 0.1), polar(a + slant, 2.12, FLOOR + 0.92)], () => 0.036, MADE.pole, undefined, 6);
    }
  }
  roof(b);
}

/** The roof is a hat a size too big: a round bell of straw whose peak nods to one side and whose lip sags. */
function roof(b: Build): void {
  const n = 96, m = 16, wide = 2.98, high = 1.9;
  const at = (deg: number, q: number, inward = 0): V3 => {
    const a = deg * DEG, h = high * Math.pow(Math.max(0, 1 - Math.pow(q, 1.7)), 0.86);
    const sag = q * q * (0.13 * Math.sin(a * 2 + 0.6) + 0.1 * Math.sin(a * 3 + 2) - 0.05), nod = (1 - q) * 0.34;
    const r = wide * q * (1 + 0.035 * Math.sin(a * 3 + 1)) - inward;
    // the whole hat sits askew, lower on the side over the water
    const x = r * Math.cos(a) + nod * 0.77, z = r * Math.sin(a) + nod * 0.64, tilt = -0.055 * (r * Math.cos(a) * 0.77 + r * Math.sin(a) * 0.64);
    return [x, EAVES - 0.02 + h + sag + tilt - (q > 0.84 ? (q - 0.84) * 1.7 : 0), z];
  };
  const skin = b.part(), under = b.part();
  for (let i = 0; i < n; i++) for (let k = 0; k < m; k++) {
    const corner = (di: number, dk: number, inside: boolean): Corner => {
      const deg = ((i + di) / n) * 360, q = Math.max(0.02, (k + dk) / m), p = at(deg, q, inside ? 0.12 : 0);
      const du = sub(at(deg + 1, q), at(deg - 1, q)), dq = sub(at(deg, Math.min(1, q + 0.03)), at(deg, q - 0.03));
      const nn = norm(cross(dq, du)), up = nn[1] < 0 ? mul(nn, -1) : nn;
      return { p: inside ? add(p, [0, -0.2, 0]) : p, u: deg, v: q, n: inside ? mul(up, -1) : up };
    };
    b.quad(corner(0, 0, false), corner(1, 0, false), corner(1, 1, false), corner(0, 1, false), MADE.thatch, skin);
    b.quad(corner(0, 0, true), corner(1, 0, true), corner(1, 1, true), corner(0, 1, true), MADE.under, under);
  }
  // the lip: straw as thick as an arm, hanging in a ragged fringe (`v` over 1 is the fringe; the holes tear it)
  for (let i = 0; i < n; i++) {
    const c = (di: number, v: number): Corner => { const deg = ((i + di) / n) * 360, o = norm(polar(deg, 1, 0)); return { p: add(at(deg, 1), add([0, -(v - 1) * 0.62, 0], mul(o, 0.05 - (v - 1) * 0.12))), u: deg, v, n: norm(add(o, [0, 0.25, 0])) }; };
    b.quad(c(0, 1), c(1, 1), c(1, 2), c(0, 2), MADE.thatch, skin);
  }
  // rafters, dark under the straw
  for (let i = 0; i < 11; i++) { const deg = i * 32.7 + 6; b.pole([0.97, 0.6, 0.25].map((q) => add(at(deg, q, 0.15), [0, -0.3, 0])), () => 0.06, MADE.pole); }
  // the knob: a bundle tied off with rope
  const top = at(0, 0.02);
  b.pole([add(top, [0, -0.12, 0]), add(top, [0.02, 0.1, 0.01]), add(top, [0.05, 0.3, 0.03]), add(top, [0.08, 0.44, 0.05])], (t) => [0.2, 0.12, 0.17, 0.07][Math.min(3, Math.round(t * 3))]!, MADE.pole);
}

/** Straw hangs in ragged locks from the lip, longer here and there. */
const torn = (made: number, u: number, v: number): boolean => made === MADE.thatch && v > 1 && v - 1 > 0.22 + 0.42 * noise2(u / 7, 3, 41) * noise2(u / 1.6, 5, 42) * 2 + 0.2 * hash2(Math.floor(u * 1.7), 7, 43);

// ---- the walk

const WAY: readonly V3[] = [[-22, 0, -11.5], [-16.5, 0, -7.6], [-11.4, 0, -4.4], [-7.3, 0, -1.8], ...([[180, 5.3], [165, 5.05], [143, 5.15], [127, 5], [113, 4.45], [99, 3.7], [85, 3], [68, 2.5]] as const).map(([a, r]) => polar(a, r, 0))];
function way(t: number): V3 {
  const i = Math.max(0, Math.min(WAY.length - 2, Math.floor(t))), f = t - i, q = (k: number): V3 => WAY[Math.max(0, Math.min(WAY.length - 1, k))]!;
  const [a, b, c, d] = [q(i - 1), q(i), q(i + 1), q(i + 2)];
  return [0, 1, 2].map((k) => 0.5 * (2 * b[k]! + (c[k]! - a[k]!) * f + (2 * a[k]! - 5 * b[k]! + 4 * c[k]! - d[k]!) * f * f + (3 * b[k]! - a[k]! - 3 * c[k]! + d[k]!) * f * f * f)) as unknown as V3;
}

/**
 * Where the walk ends: a landing of long boards laid side by side under the overhang, up against the rock's stalk, so that
 * whoever stands there is out of the sun and the rain. It hardly reaches past the ledge, so the fisherman above has open water under his line.
 */
const LANDING = 38, LANDING_R = 2.95;
function landing(b: Build, feet: V3[]): void {
  const along = polar(LANDING, 1, 0), across = polar(LANDING + 90, 1, 0);
  for (let s = -2.7, k = 0; s < 2.75; k++) {
    const h = (n: number): number => hash2(k, n, 57) - 0.5, half = 0.34 + 0.07 * h(1);
    const end = Math.sqrt(Math.max(0.6, LANDING_R ** 2 - s * s)) + 0.3 * h(2), start = Math.abs(s) < 1.4 ? 0.5 : -0.9 + 0.5 * h(3);
    const mid = add(mul(along, (start + end) / 2), add(mul(across, s + half), [0, 0.9 + 0.035 * h(4), 0]));
    b.box(mid, mul(norm(add(across, mul(along, 0.05 * h(5)))), half - 0.015), [0, 0.05, 0], add(mul(along, (end - start) / 2), [0, 0.05 * h(6), 0]), MADE.plank);
    s += half * 2 + 0.03;
  }
  // the beam under the boards' ends and the posts that carry it
  const rim = (deg: number, y: number): V3 => polar(deg, 2.55, y);
  b.pole([78, 66, 50, 34, 18, 2, -14, -30].map((d) => rim(d, 0.74)), () => 0.09, MADE.pole);
  for (const [i, deg] of [74, 47, 16, -16].entries()) {
    feet.push(leg(b, polar(deg, 2.7, 0), 0.86, 30 + i));
  }
}

/**
 * A leg of the walk: a crooked trunk driven in askew, never a turned post. It comes out from under
 * the boards and bends in toward the boulder on its way down, each by its own measure (little where the walk is well on
 * its way to the shore); it is thick at the foot. Returns where it stands in the water.
 */
function leg(b: Build, f: V3, top: number, seed: number): V3 {
  const h = (n: number): number => hash2(seed, n, 59) - 0.5, [ix, , iz] = norm([-f[0], 0, -f[2]]);
  const far = Math.hypot(f[0], f[2]), inward = (0.5 + 0.24 * Math.abs(h(2))) * (far > 6.5 ? 0.35 : 1), bent = 1.7 + 0.4 * h(3), knot = 0.12 * h(1), fat = 0.17 + 0.05 * h(4);
  const at = (v: number): V3 => {
    const up = clamp01((v - 0.12) / (top - 0.12)), off = 0.16 + inward * (1 - up ** bent), side = knot * Math.sin(v * 5 + seed);
    return add(f, [ix * off + SIDEWAYS[0] * side, v, iz * off + SIDEWAYS[2] * side]);
  };
  b.pole([-1.2, -0.6, -0.25, 0, 0.2, 0.4, 0.55, 0.7, top - 0.06].map(at), (q) => fat * (1.14 - 0.3 * q + 0.07 * Math.sin(q * 11 + seed)), MADE.pole);
  return at(0);
}

/** Builds the walk; tells where its legs stand in the water. */
function walk(b: Build): V3[] {
  b.bend = (p) => p;
  const feet: V3[] = [];
  landing(b, feet);
  const edge: V3[] = [];
  let since = 0.3, stride = 0.6, k = 0;
  let before = way(0), sides: readonly V3[] = [];
  for (let t = 0; t < WAY.length - 1; t += 0.004) {
    const p = way(t), gone = Math.hypot(...sub(p, before));
    const dir = norm(sub(way(t + 0.01), way(t - 0.01))), side = cross([0, 1, 0], dir);
    // the boards lie as close as the outer edge of a bend asks, so a bend has no wedge of water in it
    const rims = [add(p, mul(side, -0.8)), add(p, mul(side, 0.8))];
    before = p; stride += gone;
    since += Math.max(gone, ...sides.map((q, i) => Math.hypot(...sub(rims[i]!, q))));
    sides = rims;
    const broad = Math.hypot(p[0] - EYE[0], p[2] - EYE[2]) > 14 ? 1.7 : 1.2;
    if (since > 0.5 * broad) {
      since = 0; k++;
      const h = (n: number): number => hash2(k, n, 51) - 0.5;
      if (k !== 5) b.box(add(p, add(mul(side, 0.16 * h(1)), [0, 0.93 + 0.05 * h(2) + 0.03 * Math.sin(k * 0.7), 0])), mul(norm(add(dir, mul(side, 0.16 * h(3)))), broad * (0.225 + 0.03 * h(4))), [0.03 * h(5), 0.05, 0], add(mul(side, 0.86 + 0.2 * h(6)), [0, 0.06 * h(7), 0]), MADE.plank);
    }
    if (k > 0 && gone > 0) edge.push(add(p, mul(side, -0.74)));
    if (stride > 2.75) {
      stride = 0;
      for (const s of [-1, 1]) feet.push(leg(b, add(p, mul(side, 0.86 * s)), 0.88, k * 2 + s));
      b.pole([add(p, add(mul(side, -1.02), [0, 0.74, 0])), add(p, add(mul(side, 1.0), [0, 0.78, 0]))], () => 0.085, MADE.pole);
    }
  }
  // the beam the boards lie on: it closes the gap under the front edge with dark
  b.pole(edge.filter((_, i) => i % 12 === 0).map((p) => add(p, [0, 0.81, 0])), () => 0.1, MADE.beam, undefined, 6);
  return feet;
}

// ---- the paint

/** Cuts a light into flat bands whose borders wander with `rag`. */
const banded = (t: number, bands: number, rag: number): number => Math.round((t + rag) * bands) / bands;

const ROCK = F.crag;
const RUST_RUN = F.rust;
const MOSS = [...F.bush.slice(1, 5), ...F.far];
const WOODS = [R.ink, ...F.wood], STRAW = F.thatch;

/** Paints the hut and what lies round it at an hour, all but its fire, which `hutFire.ts` lays over it for each moment. The hour changes the colours; only the moon, the stars and the far lights are drawn for it. */
export function paintHut(phase: SkyPhase = 'day'): HutStill {
  const w = HUT_W, h = HUT_H, view = hutView(), stage = new Stage(w, h, view), out = new Uint8Array(w * h);
  const b = new Build();
  hut(b);
  const feet = walk(b);
  stage.lay(b.tris, torn);
  stage.carve(inRock, { x: 190, y: 120, w: 400, h: 230 }, 7.5, 18.5, MADE.rock, 60000);
  // what the sun does not reach: the same shapes seen from the sun
  const sunAt = mul(SUN, 40), shade = new Stage(720, 720, viewFrom(sunAt, [-0.6, 2, 0.6], 2300, 360, 360));
  shade.lay(b.tris, torn);
  const shaded = (p: V3, n: V3): boolean => {
    if (dot(n, SUN) < 0) return true;
    const q = add(p, mul(n, 0.05)), s = seen(shade.view, q), x = Math.floor(s[0]), y = Math.floor(s[1]);
    if (x >= 0 && y >= 0 && x < 720 && y < 720 && shade.far[y * 720 + x]! < s[2] - 0.12) return true;
    if (Math.hypot(p[0], p[2]) < 6 && p[1] < 4) for (let t = 0.12; t < 4; t += 0.09) if (inRock(q[0] + SUN[0] * t, q[1] + SUN[1] * t, q[2] + SUN[2] * t)) return true;
    return false;
  };

  const put = (x: number, y: number, c: number): void => { const px = Math.round(x), py = Math.round(y); if (px >= 0 && py >= 0 && px < w && py < h) out[py * w + px] = c; };
  const brush = brushOn({ width: w, height: h, pixels: out }, SHARED, phase, 0.6);
  const ring = scenery(put, brush, view, feet, phase);
  shadeWater(out, view, stage, shaded, brush.hour.night);

  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x, made = stage.made[i]!;
    if (!made) continue;
    const p: V3 = [stage.at[i * 3]!, stage.at[i * 3 + 1]!, stage.at[i * 3 + 2]!], n: V3 = [stage.n[i * 3]!, stage.n[i * 3 + 1]!, stage.n[i * 3 + 2]!];
    if (p[1] < 0) continue;
    const u = stage.uv[i * 2]!, v = stage.uv[i * 2 + 1]!, part = stage.part[i]!, under = made === MADE.plank && Math.hypot(p[0], p[2]) < 2.75 + 0.2 * (noise2(p[0] * 2, p[2] * 2, 23) - 0.5), dark = under || shaded(p, n);
    out[i] = made === MADE.rock ? rock(p, n, dark) : made === MADE.thatch || made === MADE.under ? thatch(made, u, v, n, dark) : (fitting(made, u, v, n, dark) ?? wood(made, u, v, n, p, dark, part));
  }
  outline(stage, out);
  washed(stage, out);
  // what can take the fire's light: first what stands in metres, then the fairy, who covers the rock where she stands
  const lit = new Map<number, LitPlace>(), over = new Set<number>();
  paintFairy((x, y, c) => { put(x, y, c); over.add(y * w + x); }, (x, y, nx, ny, own) => {
    const k = 1 / Math.max(1, Math.hypot(nx, ny));
    lit.set(y * w + x, { from: [x - PAN.x, y - PAN.y, 0], faces: [nx * k, ny * k, Math.sqrt(Math.max(0, 1 - (nx * nx + ny * ny) * k * k))], dim: 0, own });
  }, (x, y) => { const i = y * w + x, k = ROCK.indexOf(out[i]!); return stage.made[i] !== MADE.rock ? undefined : k < 0 ? -1 : k / (ROCK.length - 1); });
  for (const i of over) stage.made[i] = 0;
  // the paint's grain (art-direction rule 12), low enough that wood and stone stay calm; the sky has none
  grain(out, w, [{ run: F.sea, dash: 3 }], { seed: 7, strength: brush.hour.night ? 0.14 : 0.3 });
  grain(out, w, [WOODS], { seed: 8, strength: 0.12 });
  grain(out, w, [STRAW, ROCK, RUST_RUN, MOSS], { seed: 9, strength: 0.18 });
  near(lit, out, stage, view);
  paintMooring(put, ring);
  gull(out, view);
  return { width: w, height: h, pixels: out, places: litPlaces(lit), water: waterUnder(out, stage, over) };
}

/** Finds what stands near the fire: the rock, the path under it and the straw's hanging ends, each place as the fire sees it. */
function near(lit: Map<number, LitPlace>, out: Uint8Array, stage: Stage, view: View): void {
  const own = new Map<number, number>();
  for (const run of [F.crag, F.wood, F.thatch, F.bush, F.far, F.rust]) run.forEach((c, k) => own.set(c, k / (run.length - 1)));
  // the pan hangs over the path, as far off as the rock's shoulder that carries it
  const far = stage.far[190 * HUT_W + 496]!, pan = add(view.eye, mul(rayOf(view, PAN.x, PAN.y), far));
  const seenFrom = (a: V3, k: number): [number, number, number] => [dot(a, view.right) * k, -dot(a, view.up) * k, -dot(a, view.ahead) * k];
  for (let i = 0; i < out.length; i++) {
    const made = stage.made[i]!, t = made ? own.get(out[i]!) : undefined;
    if (t === undefined || t < 0.2) continue;
    const p: V3 = [stage.at[i * 3]!, stage.at[i * 3 + 1]!, stage.at[i * 3 + 2]!], away = sub(p, pan);
    if (Math.hypot(...away) > 7) continue;
    let n: V3 = [stage.n[i * 3]!, stage.n[i * 3 + 1]!, stage.n[i * 3 + 2]!], dim = 0;
    if (made === MADE.thatch) {
      // only the straw's hanging ends, broken along the strands
      const u = stage.uv[i * 2]!, v = stage.uv[i * 2 + 1]!;
      dim = v < 0.97 ? 1 : 0.1 + 0.34 * noise2(u / 1.3, v * 2, 134);
    } else if (made === MADE.rock) {
      // each slab of the rock takes the light as one plane, so its border is a seam
      const s = slab(Math.atan2(p[2], p[0]) / DEG, rockY(p[1]));
      n = norm(add(n, [0.9 * (hash2(s.id, 1, 61) - 0.5), 0.7 * (hash2(s.id, 2, 61) - 0.5), 0.9 * (hash2(s.id, 3, 61) - 0.5)]));
      dim = 0.12 * hash2(s.id, 5, 61);
    }
    lit.set(i, { from: seenFrom(away, view.k / far), faces: seenFrom(n, 1), dim, own: t });
  }
}

/** The open water near under the fire, for its glitter. */
function waterUnder(out: Uint8Array, stage: Stage, over: ReadonlySet<number>): HutStill['water'] {
  const tone = new Map(F.sea.map((c, k) => [c, k / (F.sea.length - 1)])), found: [number, number][] = [];
  for (let y = HORIZON + 3; y < HUT_H; y++) for (let x = PAN.x - 46; x < HUT_W; x++) {
    const i = y * HUT_W + x, t = tone.get(out[i]!);
    if (t !== undefined && !(stage.made[i] && stage.at[i * 3 + 1]! >= 0) && !over.has(i)) found.push([i, t]);
  }
  return { at: Uint32Array.from(found, ([i]) => i), own: Uint8Array.from(found, ([, t]) => t * 255) };
}

/** Everything behind the hut, back to front: the sky and its clouds, the shore and the lighthouse, the sea, the boat; tells where the boat's mooring ring is. */
function scenery(put: (x: number, y: number, c: number) => void, brush: ReturnType<typeof brushOn>, view: View, feet: readonly V3[], phase: SkyPhase): { x: number; y: number } {
  const lens: Lens = { horizon: HORIZON, eye: EYE[1], k: view.k, middle: view.cx };
  const stands: SeaStand[] = feet.map((f) => { const [x, y, far] = seen(view, f); return { x, y, r: Math.max(1, (0.15 * view.k) / far), leg: true }; });
  // the rock's own foot at its two ends, and the boat
  stands.push({ x: 330, y: 344, r: 9, leg: false }, { x: 545, y: 326, r: 8, leg: false }, { x: BOAT.x + 2, y: BOAT.y, r: 14, leg: false });
  stands.push(...skerryStands());
  paintSky(put, HUT_W, HORIZON, phase);
  paintClouds(put);
  paintSea(brush, seaOf(lens, HUT_W, HUT_H, stands));
  paintShallows(put, HUT_W);
  paintVillage(brush, HUT_W, lampLit(brush));
  paintSkerries(put);
  return paintBoat(put, lens);
}

/** The shade of the hut, the rock and the walk on the water: a few steps down the sea's run, its edge broken along the swell. */
function shadeWater(out: Uint8Array, view: View, stage: Stage, shaded: (p: V3, n: V3) => boolean, night: boolean): void {
  const step = new Map(F.sea.map((c, k) => [c, F.sea[Math.max(0, k - (night ? 1 : 3))]!]));
  for (let y = Math.floor(HUT_H * 0.68); y < HUT_H; y++) for (let x = 0; x < HUT_W; x++) {
    const i = y * HUT_W + x, made = stage.made[i]!;
    if ((made && stage.at[i * 3 + 1]! >= 0) || !step.has(out[i]!)) continue;
    const q = rayOf(view, x + 5 * (noise2(x / 9, y / 1.6, 131) - 0.5), y), t = -EYE[1] / q[1];
    const p = add(EYE, mul(q, t));
    // the roof's own shade falls far out on open water, where it would read as a thing under the sea: only what lies close by is painted
    if (t > 0 && t < 30 && Math.hypot(p[0], p[2]) < 5.6 + 2 * noise2(x / 14, y / 1.8, 135) && shaded(p, [0, 1, 0])) out[i] = step.get(out[i]!)!;
  }
}

/** The pale line where the water laps at the rock and the legs, broken. */
function washed(stage: Stage, out: Uint8Array): void {
  const { w, h } = stage, on = (i: number): boolean => stage.made[i]! > 0 && stage.at[i * 3 + 1]! >= 0;
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    const i = y * w + x;
    if (on(i) || !on(i - w) || stage.at[(i - w) * 3 + 1]! > 0.16) continue;
    if (noise2(x / 6, y / 3, 132) > 0.36) out[i] = of(F.sea, hash2(x >> 2, y, 133) > 0.4 ? 0.9 : 0.7);
  }
}

/** A place on the rock's face, read once for the painter's questions about it. */
interface Spot { p: V3; n: V3; dark: boolean; deg: number; r: number; up: number; out: number; flat: boolean; cut: boolean; s: ReturnType<typeof slab>; h: (k: number) => number; stroke: number; fold: number }

/** The cleft: trodden steps, pale and worn along their front edge, a thin dark line under each, hewn fronts in the shade; its walls carry the marks of the pick. */
function cleftTone({ p, n, dark, up, out, flat, stroke, fold }: Spot): number {
  const k = Math.max(0, stepAt(up, out)), step = STEPS[k]!, under = step.high - 0.12 - p[1], along = up - step.from - step.askew * out;
  if (flat) return (dark ? 0.6 : along < 0.12 ? 0.97 : 0.85) + 0.16 * stroke;
  if (p[1] < step.high + 0.06 && out > wallIn(up, p[1], out) + 0.08) return under < 0.05 ? 0.12 : (dark ? 0.2 : 0.27) + 0.2 * stroke + 0.1 * fold;
  // the near wall lies in its own shade, so the way up is a dark gash with pale steps in it
  const c = (out < 0 ? 0.17 : dark ? 0.26 : 0.42 + 0.2 * clamp01(dot(n, SUN))) + 0.2 * fold;
  // the pick went slantwise
  return noise2(up * 6 + p[1] * 10, p[1] * 2.2 - up * 1.4, 63) > 0.76 ? c - 0.12 : c;
}

/** The uncut face: each slab faces its own way, so its light is one tone; light over dark, it is pale along its top and sinks under itself. */
function faceTone({ n, dark, r, up, out, flat, s, h, fold }: Spot): number {
  const own = flat ? n : norm(add(n, [0.9 * (h(1) - 0.5), 0.6 * (h(2) - 0.5), 0.9 * (h(3) - 0.5)]));
  let c = dark ? 0.1 + 0.13 * clamp01(0.5 + 0.7 * n[1] + 0.5 * n[2]) + 0.14 * (h(4) - 0.4) + 0.1 * fold : 0.2 + 0.56 * clamp01(dot(own, SUN)) + 0.34 * (h(4) - 0.5) + 0.34 * fold;
  if (!flat) c += (dark ? 0.12 : 0.44) * Math.max(-0.7, Math.min(0.5, s.over));
  else if (!dark) c = Math.max(c, 0.8);
  // the rim beside the steps lies a tone lower, so the trodden steps stand out as the way up
  return r > 2.3 && up > 0 && up < 3.2 && out > 0.4 ? c - 0.24 * clamp01(1.5 - out) : c;
}

/** The beds of the stone: thin dark level strokes inside each slab, broken, with a pale lip under each. */
function bedTone({ p, dark, deg, cut, h }: Spot): number {
  const bed = p[1] * 7.5 + 0.9 * noise2(deg / 7, h(5) * 9, 71) + 5 * h(6) + deg * 0.03 * (h(7) - 0.5), at = bed - Math.floor(bed);
  if (noise2(deg / 3.2 + Math.floor(bed) * 3, h(8) * 20, 72) <= (cut ? 0.62 : 0.42)) return 0;
  return at < 0.2 ? (dark ? -0.1 : -0.27) : at < 0.4 ? 0.08 : 0;
}

/** A seam between two slabs opens here and closes there, with a pale edge on the slab under it. */
function seamTone(c: number, { p, dark, deg, s }: Spot): number {
  const open = noise2(deg / 7 + 3, p[1] * 2.4, 68);
  if (s.seam < 0.035 + 0.12 * Math.max(0, open - 0.35)) return Math.min(c, dark ? 0.02 : open < 0.4 ? 0.3 : 0.06);
  return !dark && s.seam < 0.16 && s.over > 0 ? c + 0.14 : c;
}

/** What has settled on the rock: rust along the seams' undersides, lichen in small dabs where rain sits. */
function stain(c: number, { p, n, dark, deg, r, up, out, flat, cut, s }: Spot): number | undefined {
  const rag = 0.2 * (hash2(Math.floor(deg * 1.6), Math.floor(p[1] * 26), 73) - 0.5), under = s.seam < 0.12 && s.over < -0.1 ? 0.22 : 0;
  if (!dark && !flat && !cut && under > 0 && !(up > -0.5 && out < 0.2) && p[1] < 2.9 && fbm(deg / 14 + 3, p[1] * 2.6, 2, 65) + under > 0.72 + 0.3 * rag) return of(RUST_RUN, clamp01(c * 1.05));
  if (p[1] > 0.7 && !(cut && flat) && fbm(deg / 2.6 + 9, p[1] * 4.5 + r, 3, 66) + 0.1 * n[1] + (s.seam < 0.16 ? 0.07 : -0.08) > (cut ? 0.8 : 0.765)) return of(dark ? F.bush : MOSS, dark ? 0.35 : 0.2 + c * 0.75);
  return undefined;
}

function rock(at: V3, n: V3, dark: boolean): number {
  const p: V3 = [at[0], rockY(at[1]), at[2]];
  const deg = Math.atan2(p[2], p[0]) / DEG, s = slab(deg, p[1]), r = Math.hypot(p[0], p[2]), { up, out } = cleft(p[0], p[2]), flat = n[1] > 0.66;
  const cut = up > -0.4 && up < 3.75 && out > wallIn(up, p[1], out) - 0.09 && out < wallOut(up, p[1], out) + 0.05 && r > 2.78;
  const stroke = fbm(deg / 2.4 + p[1] * 1.4, p[1] * 8, 3, 62) - 0.5, fold = fbm(deg / 9 + p[1] * 0.8, p[1] * 2.6, 2, 67) - 0.5;
  const spot: Spot = { p, n, dark, deg, r, up, out, flat, cut, s, h: (k) => hash2(s.id, k, 61), stroke, fold };
  let c = cut ? cleftTone(spot) : faceTone(spot);
  if (!flat) c += bedTone(spot);
  if (!flat && !cut) c = seamTone(c, spot);
  c = banded(c, 9, 0.12 * stroke);
  if (p[1] < 0.3 + 0.14 * noise2(deg / 4, 1, 64)) return of(ROCK, Math.min(c * 0.5, 0.26)); // wet
  return stain(c, spot) ?? of(ROCK, 0.02 + 0.96 * clamp01(c));
}

function thatch(made: number, u: number, v: number, n: V3, dark: boolean): number {
  if (made === MADE.under) return of(STRAW, 0.02 + 0.16 * Math.max(0, noise2(u / 1.4, v * 3, 81) - 0.35));
  // straw runs down the slope: long strokes that waver, each a tone of its own; here and there a tuft lies over the next
  const wide = v > 0.62 ? 1.25 : v > 0.32 ? 2.5 : 5, drift = u + 5 * noise2(u / 26, v * 2.2, 82);
  const straw = noise2(drift / wide, v * 2.6 + 9 * hash2(Math.floor(drift / wide), 1, 87), 83) - 0.5, lock = noise2(drift / (wide * 3.4), v * 2, 84) - 0.5;
  const row = (v * 3.1 + 0.55 * noise2(u / 8, 2, 85) + 0.3 * noise2(drift / 1.7, 4, 86)) % 1;
  // four flat tones that meet in ragged strands, never a light that runs round the roof (art-direction rule 12)
  const lit = (dark && v < 1 ? 0.12 : 0.24 + 0.52 * clamp01(dot(n, SUN) * 1.15 - 0.1)) + 0.3 * straw + 0.22 * lock;
  let c = lit < 0.24 ? 0.26 : lit < 0.42 ? 0.46 : lit < 0.6 ? 0.66 : 0.86;
  c += 0.16 * straw - (row > 0.9 ? 0.1 : 0); // each course ends in a dark uneven line
  if (v > 0.9) c -= 0.14 * clamp01((v - 0.9) / 0.1); // the lip turns under
  if (v > 1) c -= 0.3 * clamp01((v - 1) / 0.4);
  return of(STRAW, clamp01(c));
}

/** The small things: the lamp, its arm, the beam under the walk; nothing when it is timber. */
function fitting(made: number, u: number, v: number, n: V3, dark: boolean): number | undefined {
  if (made === MADE.glass) return of(F.shingle, 0.4 + 0.5 * clamp01(dot(n, SUN) + 0.4));
  if (made === MADE.metal) return of(ROCK, dark ? 0.12 : 0.2 + 0.4 * clamp01(dot(n, SUN)));
  if (made === MADE.beam) return of(WOODS, 0.07);
  if (made === MADE.rope) return of(STRAW, (dark ? 0.35 : 0.62) + 0.2 * n[1] - (Math.floor(u * 14 + v * 3) % 2 ? 0.16 : 0));
  return undefined;
}

function wood(made: number, u: number, v: number, n: V3, p: V3, dark: boolean, part: number): number {
  const h = (k: number): number => hash2(part, k, 91);
  const along = made === MADE.plank ? noise2(u * 2.2, v * 7 + part * 3, 92) - 0.5 : noise2(u * 1.7, v * 9 + part * 5, 92) - 0.5;
  if (made === MADE.plank) {
    if (n[1] < 0.5) return of(WOODS, n[1] < -0.5 ? 0.04 : dark ? 0.12 : 0.24 + 0.1 * dot(n, SUN));
    // broad boards, each its own tone, worn pale along one edge
    // far off, where a board is a few pixels deep, it is one tone: strokes and edges there only flicker
    if (Math.hypot(p[0] - EYE[0], p[2] - EYE[2]) > 9.2) return of(WOODS, clamp01((dark ? 0.26 : 0.54) + (dark ? 0.1 : 0.2) * (h(1) - 0.5) + 0.06 * (noise2(u * 0.8 + part, 3, 93) - 0.5)));
    let c = 0.56 + 0.26 * (h(1) - 0.5) + 0.2 * along + (h(2) > 0.78 ? 0.12 : 0);
    if (v < 0.1 || v > 0.93) c += v < 0.1 ? 0.24 : -0.26;
    if (noise2(u * 1.1 + part, v * 2, 93) > 0.8) c -= 0.16;
    return of(WOODS, clamp01(banded(dark ? c * 0.48 : c, 12, 0)));
  }
  if (u < 0) return of(WOODS, dark ? 0.5 : n[1] > 0.4 ? 0.98 : 0.5); // a cut end
  // a round timber in three tones: a lit side toward the sun, its body, and a side gone near black
  const side = 0.5 + 0.5 * dot(n, norm([-0.84, 0.25, -0.2]));
  let c = dark ? 0.1 + 0.26 * side : side < 0.36 ? 0.12 : side < 0.66 ? 0.34 : side < 0.9 ? 0.56 : 0.74;
  c += 0.16 * along + 0.1 * (h(1) - 0.5);
  if (p[1] < 0.35) c *= 0.6;
  // the far half of the hut is one dark tone, so the near rail and posts stand clear of it
  if (p[1] > FLOOR && Math.hypot(p[0] - EYE[0], p[2] - EYE[2]) > 13.7) return of(WOODS, 0.2);
  return of(WOODS, clamp01(banded(c, 10, 0)));
}

/** A dark line where one thing stands before another, in the nearer thing's own darkest tones; broken on the sunny side. */
function outline(stage: Stage, out: Uint8Array): void {
  const { w, h } = stage;
  const line = (made: number): number => (made === MADE.rock ? ROCK[0]! : made === MADE.thatch ? STRAW[0]! : WOODS[1]!);
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    const i = y * w + x, made = stage.made[i]!;
    if (!made || made === MADE.under || made === MADE.rope) continue;
    if (stage.at[i * 3 + 1]! < 0) continue;
    const board = made === MADE.plank;
    const gap = made === MADE.rock ? 0.5 : 0.16;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      const j = i + dy * w + dx;
      if (stage.part[j] === stage.part[i] && !(made === MADE.rock && stage.far[j]! > stage.far[i]! + gap)) continue;
      if (stage.far[j]! < stage.far[i]! + (stage.part[j] === stage.part[i] ? gap : 0.05)) continue;
      // between two boards the line lies only along the nearer one's far edge, so it is one pixel and whole
      if (board && stage.made[j] === MADE.plank && dy >= 0) continue;
      // toward the sun the line gives way to the light
      if ((dy < 0 || dx > 0) && made !== MADE.rock && !board && hash2(x >> 2, y >> 2, 95) < 0.55) continue;
      if (made === MADE.pole && dx !== 0 && dx > 0) continue;
      out[i] = line(made);
      break;
    }
  }
}

const GULL = ['......WWW...', '.....WWKWYY.', '.....WWWW...', 'SS..WWWWW...', '.SSSSSWWW...', '..SSSSWW....', '....YY......', '....Y.Y.....'];
function gull(out: Uint8Array, view: View): void {
  const [cx, cy] = seen(view, [0.33 + 0.24, EAVES + 1.9 + 0.36, 0.33 + 0.2]);
  GULL.forEach((row, j) => [...row].forEach((ch, i) => {
    if (ch === '.') return;
    const x = Math.round(cx) - 5 + i, y = Math.round(cy) - 7 + j;
    if (y >= 0) out[y * HUT_W + x] = ch === 'W' ? of(F.shingle, 1) : ch === 'S' ? of(F.crag, 0.6) : ch === 'K' ? R.ink : of(F.wood, 0.85);
  }));
}
