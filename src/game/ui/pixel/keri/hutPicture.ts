import type { SkyPhase } from '../../../../core/sky/skyPhase.ts';
import { clamp01 } from '../paint/ease.ts';
import { grain } from '../paint/grain.ts';
import { fbm, hash2, noise2 } from '../paint/noise.ts';
import { add, Build, cross, dot, mix, mul, norm, seen, Stage, sub, viewFrom, type Corner, type V3, type View } from '../paint/stage.ts';
import { scenePalette } from './keriPalette.ts';
import { KIT_WOOD } from './kit/wood.ts';

/**
 * The docks hut from the sea (`docs/keri/scene-docks.md`, "The hut's own scenes"): the round thatched hut on its boulder,
 * the stair hacked into the rock, the rock hollowed out under the hut on the left, the walk that hugs it. In work: the
 * hut, the rock and the walk are painted, by day; the sea, the sky and what is far off are plain grounds.
 *
 * Metres: the hut's middle is the origin, `y` up from the sea, `z` away from the shore. After the 1991 game: the rock's
 * slabs and seams from its grey cliff (mi2-bg-1-058), the thatch from its treehouse (mi2-bg-1-061), the wood from its dock
 * (mi2-bg-2-028).
 */

export const HUT_W = 640, HUT_H = 360;
const DEG = Math.PI / 180;

/** The floor's height, the eaves' height and how far the hut leans out over the water (sideways metres per metre up). */
const FLOOR = 3.35, EAVES = 5.55, LEAN = 0.075;
/** The viewer: on the water off the walk's bend, a standing eye. */
const EYE: V3 = [-8.8, 2.2, 10.4], AT: V3 = [-0.3, 3, 0.1];
export const hutView = (): View => viewFrom(EYE, AT, 494, 378, 197);
/** Where the light comes from: the sun high at the right, a little behind the hut, so the stair is lit and the hollow is dark. */
const SUN = norm([-0.62, 0.74, 0.10]);

/** The rock: violet in its shade, a warm pale grey in the sun (the hue turns as MI2's cliff does). */
const CRAG = [0x120c18, 0x2a2236, 0x463d54, 0x6a6274, 0x918b94, 0xb9b4b0, 0xe0dccd] as const;
/** What weeps out of the rock's seams. */
const RUST = [0x34161e, 0x683430, 0x9c5c46, 0xc89474] as const;
const THATCH = [0x180c12, 0x3a2220, 0x623e2a, 0x8c6640, 0xb48e58, 0xd6b680, 0xeedfb4] as const;
/** The touches of another hue that keep a surface alive, as in the 1991 rooms: red and pink in the wood, cold light on the stone. */
const FLUSH = [0x4a141c, 0x8c2c28, 0xc86c50, 0xf0bc9c] as const;
const COLD = [0x343c58, 0x6c7488, 0xa8b2be, 0xe2eaee] as const;
const SHARED = scenePalette({ wood: KIT_WOOD, thatch: THATCH, crag: CRAG, rust: RUST, flush: FLUSH, cold: COLD }, ['far', 'bush', 'shingle'], { sky: 3 });
const R = SHARED.run, F = SHARED.fine;
export const hutPalette = (phase: SkyPhase): readonly number[] => SHARED.at(phase);

const MADE = { none: 0, rock: 1, wood: 2, thatch: 3, under: 4, plank: 5, rope: 6, metal: 7, glass: 8, pole: 9, board: 10 } as const;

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
/** The steps: how far up the cleft each begins, its height, how askew its front runs, how deep feet have worn it. No two alike. */
const STEPS: readonly { from: number; high: number; askew: number; dip: number }[] = [
  { from: 0, high: 1.24, askew: 0.1, dip: 0.05 },
  { from: 0.5, high: 1.47, askew: -0.14, dip: 0.07 },
  { from: 0.82, high: 1.7, askew: 0.16, dip: 0.04 },
  { from: 1.32, high: 2.0, askew: 0.02, dip: 0.09 },
  { from: 1.66, high: 2.18, askew: -0.2, dip: 0.05 },
  { from: 2.14, high: 2.48, askew: 0.12, dip: 0.08 },
  { from: 2.46, high: 2.68, askew: -0.06, dip: 0.05 },
  { from: 2.92, high: 2.93, askew: 0.1, dip: 0.02 },
];
const cleft = (x: number, z: number): { up: number; out: number } => ({ up: (x - FOOT[0]) * UPWAY[0] + (z - FOOT[1]) * UPWAY[1], out: (x - FOOT[0]) * ACROSS[0] + (z - FOOT[1]) * ACROSS[1] });
/** The step at a place in the cleft (-1 before the first). */
function stepAt(up: number, out: number): number {
  let k = -1;
  for (let i = 0; i < STEPS.length; i++) if (up > STEPS[i]!.from + STEPS[i]!.askew * out + 0.13 * (noise2(out * 3.2 + 9, i * 7, 21) - 0.5)) k = i;
  return k;
}
const wallIn = (up: number, y: number): number => -0.62 - 0.3 * (noise2(up * 1.7, y * 2.1, 14) - 0.4) - 0.1 * (y - 1.6);
const wallOut = (up: number, y: number): number => 0.52 + 0.42 * (noise2(up * 1.5 + 20, y * 1.8, 15) - 0.4) + 0.22 * (y - 1.6);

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
  if (r > 2.5 && out > 0) {
    const along = Math.max(-0.6, Math.min(3.2, up)), by = lut([[-0.6, 0.95], [0, 1.08], [2.7, 2.42], [3.05, 3.25]], along);
    // the rock left standing outside the steps: a broken rim, here knee high, there gone, that falls away outward
    if (y > by + 0.5 * (noise2(up * 2.1 + 5, 3, 19) - 0.45) - 0.3 * Math.max(0, out - 0.7) + 0.12 * (noise2(up * 6, out * 4, 20) - 0.5)) return false;
  }
  if (up > -1.4 && up < 3.75 && out > wallIn(up, y) && out < wallOut(up, y)) {
    const k = stepAt(up, out), step = STEPS[Math.max(0, k)]!, high = k < 0 ? 0.9 : step.high;
    if (y > high - step.dip * Math.max(0, 1 - (out / 0.42) ** 2) + 0.07 * (noise2(x * 5, z * 5, 16) - 0.5) + 0.1 * Math.max(0, Math.abs(out) - 0.4)) return false;
  }
  return y < ROCK_FLOOR || (r > 2.62 && out > 0.3 && up > 1.6);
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
    for (const g of [-1, 1]) b.pole([polar(q.deg, 2.12, EAVES - 0.62), polar(q.deg + g * 16, 2.14, EAVES + 0.02)], () => 0.06, MADE.pole);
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
  // the lantern on its arm at the entrance post
  const p = polar(202, 2.12, EAVES - 0.42), o = norm(polar(200, 1, 0));
  b.pole([p, add(p, add(mul(o, 0.3), [0, 0.1, 0])), add(p, add(mul(o, 0.62), [0, 0.06, 0]))], () => 0.04, MADE.metal);
  const l = add(p, add(mul(o, 0.58), [0, -0.42, 0]));
  b.pole([add(l, [0, 0.46, 0]), add(l, [0, 0.3, 0])], () => 0.014, MADE.metal, undefined, 5);
  b.pole([add(l, [0, 0.32, 0]), add(l, [0, 0.18, 0])], (t) => 0.05 + 0.14 * t, MADE.metal);
  b.pole([add(l, [0, 0.18, 0]), l, add(l, [0, -0.12, 0])], (t) => 0.12 + 0.05 * Math.sin(t * Math.PI), MADE.glass);
  b.pole([add(l, [0, -0.12, 0]), add(l, [0, -0.19, 0])], () => 0.15, MADE.metal);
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

const WAY: readonly V3[] = [[1, 0, -26.7], [0, 0, -18.9], [-1.6, 0, -12.6], [-3.7, 0, -7.6], ...([[212, 5.35], [190, 5.05], [165, 5.05], [143, 5.15], [126, 5.1], [112, 4.8], [98, 4.4], [84, 3.95]] as const).map(([a, r]) => polar(a, r, 0))];
function way(t: number): V3 {
  const i = Math.max(0, Math.min(WAY.length - 2, Math.floor(t))), f = t - i, q = (k: number): V3 => WAY[Math.max(0, Math.min(WAY.length - 1, k))]!;
  const [a, b, c, d] = [q(i - 1), q(i), q(i + 1), q(i + 2)];
  return [0, 1, 2].map((k) => 0.5 * (2 * b[k]! + (c[k]! - a[k]!) * f + (2 * a[k]! - 5 * b[k]! + 4 * c[k]! - d[k]!) * f * f + (3 * b[k]! - a[k]! - 3 * c[k]! + d[k]!) * f * f * f)) as unknown as V3;
}

/**
 * Where the walk ends: a landing of long boards laid side by side under the overhang, up against the rock's stalk, so that
 * whoever stands there is out of the sun and the rain. It reaches a little past the ledge, into the light.
 */
const LANDING = 38, LANDING_R = 3.75;
function landing(b: Build): void {
  const along = polar(LANDING, 1, 0), across = polar(LANDING + 90, 1, 0);
  for (let s = -3.3, k = 0; s < 3.35; k++) {
    const h = (n: number): number => hash2(k, n, 57) - 0.5, half = 0.3 + 0.07 * h(1);
    const end = Math.sqrt(Math.max(0.6, LANDING_R ** 2 - s * s)) + 0.3 * h(2), start = Math.abs(s) < 1.4 ? 0.5 : -0.9 + 0.5 * h(3);
    const mid = add(mul(along, (start + end) / 2), add(mul(across, s + half), [0, 0.9 + 0.035 * h(4), 0]));
    b.box(mid, mul(norm(add(across, mul(along, 0.05 * h(5)))), half - 0.015), [0, 0.05, 0], add(mul(along, (end - start) / 2), [0, 0.05 * h(6), 0]), MADE.board);
    s += half * 2 + 0.03;
  }
  // the beam under the boards' ends and the posts that carry it
  const rim = (deg: number, y: number): V3 => polar(deg, 3.35, y);
  b.pole([78, 66, 50, 34, 18, 2, -14, -30].map((d) => rim(d, 0.74)), () => 0.09, MADE.pole);
  for (const [i, [deg, tall]] of ([[74, 0.8], [47, 0.24], [16, 0.95], [-16, 0.3]] as const).entries()) {
    const f = polar(deg, 3.6, 0), lx = 0.22 * (hash2(i, 1, 58) - 0.5), lz = 0.22 * (hash2(i, 2, 58) - 0.5);
    b.pole([add(f, [-lx, -1.2, -lz]), add(f, [0, 0.2, 0]), add(f, [lx, 0.95 + tall, lz])], (q) => 0.16 - 0.03 * q, MADE.pole);
  }
}

function walk(b: Build): void {
  b.bend = (p) => p;
  landing(b);
  const tops: V3[] = [];
  let since = 0.3, leg = 0.1, k = 0;
  let before = way(0);
  for (let t = 0; t < WAY.length - 1; t += 0.004) {
    const p = way(t), gone = Math.hypot(...sub(p, before));
    before = p; since += gone; leg += gone;
    const dir = norm(sub(way(t + 0.01), way(t - 0.01))), side = cross([0, 1, 0], dir);
    if (since > 0.5) {
      since = 0; k++;
      const h = (n: number): number => hash2(k, n, 51) - 0.5;
      if (k % 23 !== 9) b.box(add(p, add(mul(side, 0.16 * h(1)), [0, 0.93 + 0.05 * h(2) + 0.03 * Math.sin(k * 0.7), 0])), mul(norm(add(dir, mul(side, 0.16 * h(3)))), 0.215 + 0.04 * h(4)), [0.03 * h(5), 0.05, 0], add(mul(side, 0.86 + 0.2 * h(6)), [0, 0.06 * h(7), 0]), MADE.plank);
    }
    if (leg > 2.75) {
      leg = 0;
      for (const s of [-1, 1]) {
        const g = hash2(k, s + 5, 52), tall = s < 0 ? 0.85 + 0.45 * g : 0.12 + 0.3 * g, f = add(p, mul(side, 0.86 * s));
        const lx = 0.28 * (hash2(k, s + 5, 53) - 0.5), lz = 0.28 * (hash2(k, s + 5, 54) - 0.5);
        const foot = add(f, [-lx, -1.2, -lz]), top = add(f, [lx, 0.98 + tall, lz]);
        b.pole([foot, mix(foot, top, 0.4), add(mix(foot, top, 0.72), [lz * 0.2, 0, -lx * 0.2]), top], (q) => 0.165 - 0.03 * q, MADE.pole);
        if (s < 0) tops.push(mix(foot, top, 0.93));
      }
      b.pole([add(p, add(mul(side, -1.02), [0, 0.74, 0])), add(p, add(mul(side, 1.0), [0, 0.78, 0]))], () => 0.085, MADE.pole);
    }
  }
  for (let i = 0; i + 1 < tops.length; i++) {
    if (i === 6) continue; // the rope is gone here: the way down to the boat
    const slack = 0.28 + 0.2 * hash2(i, 1, 55);
    b.pole(Array.from({ length: 13 }, (_, j) => add(mix(tops[i]!, tops[i + 1]!, j / 12), [0, -4 * slack * (j / 12) * (1 - j / 12), 0])), () => 0.034, MADE.rope, undefined, 6);
  }
}

// ---- the paint

/** One tone of a run at `t` (0 dark, 1 light). */
const of = (run: readonly number[], t: number): number => run[Math.max(0, Math.min(run.length - 1, Math.round(t * (run.length - 1))))]!;
/** Cuts a light into flat bands whose borders wander with `rag`. */
const banded = (t: number, bands: number, rag: number): number => Math.round((t + rag) * bands) / bands;

/**
 * The brush: every surface is laid in short strokes that run with its form, one to two pixels wide and each one tone.
 * `row` is the stroke's place across the form, `along` its way down it in pixels, `len` how long strokes are.
 */
function brushed(row: number, along: number, len: number, seed: number): number {
  const own = len * (0.6 + 0.9 * hash2(row, seed, 97));
  return hash2(row * 131 + seed, Math.floor(along / own + 9 * hash2(row, seed, 98)), 96);
}
/** How far a stroke lies from the tone under it: most near it, some a clear step darker or lighter. */
const touch = (q: number): number => (q < 0.12 ? -1.9 : q < 0.36 ? -0.9 : q < 0.62 ? 0 : q < 0.87 ? 0.9 : 1.8);
/** Pixels to a metre at a place. */
const scaleAt = (p: V3): number => 494 / Math.hypot(p[0] - EYE[0], p[1] - EYE[1], p[2] - EYE[2]);

const ROCK = F.crag;
const RUST_RUN = F.rust;
const MOSS = [...F.bush.slice(1, 5), ...F.far];
const WOODS = [R.ink, ...F.wood], STRAW = F.thatch;

export function paintHut(): Uint8Array {
  const w = HUT_W, h = HUT_H, view = hutView(), stage = new Stage(w, h, view), out = new Uint8Array(w * h);
  const b = new Build();
  hut(b);
  walk(b);
  stage.lay(b.tris, torn);
  stage.carve(inRock, { x: 190, y: 120, w: 400, h: 230 }, 7.5, 18.5, MADE.rock, 60000);
  // what the sun does not reach: the same shapes seen from the sun
  const sunAt = mul(SUN, 40), shade = new Stage(720, 720, viewFrom(sunAt, [-0.6, 2, 0.6], 2300, 360, 360));
  shade.lay(b.tris.filter((t) => t.made !== MADE.rope), torn); // a rope's thin shadow only makes stray dashes
  const shaded = (p: V3, n: V3): boolean => {
    if (dot(n, SUN) < 0) return true;
    const q = add(p, mul(n, 0.05)), s = seen(shade.view, q), x = Math.floor(s[0]), y = Math.floor(s[1]);
    if (x >= 0 && y >= 0 && x < 720 && y < 720 && shade.far[y * 720 + x]! < s[2] - 0.12) return true;
    if (Math.hypot(p[0], p[2]) < 6 && p[1] < 4) for (let t = 0.12; t < 4; t += 0.09) if (inRock(q[0] + SUN[0] * t, q[1] + SUN[1] * t, q[2] + SUN[2] * t)) return true;
    return false;
  };

  const horizon = Math.round(seen(view, [500 * 0.63 + EYE[0], EYE[1], -500 * 0.77 + EYE[2]])[1]);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x;
    if (y < horizon) { out[i] = of(F.sky, Math.pow(y / horizon, 1.15)); continue; }
    const d = (y - horizon) / (h - horizon), wave = noise2(x / (14 + 60 * d), (y - horizon) / (1.4 + 4 * d), 71);
    out[i] = of(F.sea, y - horizon < 2 ? 0 : 0.14 + 0.42 * d + (wave > 0.7 ? 0.16 : wave < 0.28 ? -0.1 : 0));
  }

  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x, made = stage.made[i]!;
    if (!made) continue;
    const p: V3 = [stage.at[i * 3]!, stage.at[i * 3 + 1]!, stage.at[i * 3 + 2]!], n: V3 = [stage.n[i * 3]!, stage.n[i * 3 + 1]!, stage.n[i * 3 + 2]!];
    if (p[1] < 0) continue;
    const u = stage.uv[i * 2]!, v = stage.uv[i * 2 + 1]!, part = stage.part[i]!, dark = shaded(p, n);
    out[i] = made === MADE.rock ? rock(p, n, dark, x, y) : made === MADE.thatch || made === MADE.under ? thatch(made, u, v, n, dark) : wood(made, u, v, n, p, dark, part);
  }
  outline(stage, out);
  // the sea's own dashes; everything else is laid in strokes that follow its form
  grain(out, w, [{ run: F.sea, dash: 4 }], { seed: 7, strength: 0.24 });
  gull(out, view);
  return out;
}

/** A place on the rock's face, read once for the painter's questions about it. */
interface Spot { p: V3; n: V3; dark: boolean; deg: number; r: number; up: number; out: number; flat: boolean; cut: boolean; s: ReturnType<typeof slab>; h: (k: number) => number; stroke: number; fold: number }

/** The cleft: trodden steps with a pale worn nose, dark fronts, walls that sink into shade and carry the marks of the pick. */
function cleftTone({ p, n, dark, up, out, flat, stroke, fold }: Spot): number {
  const k = stepAt(up, out), foot = STEPS[Math.max(0, k)]!.high, front = STEPS[Math.max(0, stepAt(up + 0.07, out))]!.high, under = front - p[1];
  let c: number;
  if (flat) c = (dark ? 0.56 : 0.96) + 0.12 * stroke;
  else if (Math.abs(out) < 0.6 && under > -0.05 && under < 0.4) {
    if (under < 0.05 + 0.03 * noise2(out * 6, k, 69)) c = dark ? 0.62 : 0.97;
    else c = (dark ? 0.13 : 0.2) + 0.2 * stroke + 0.13 * clamp01(1 - under / 0.26);
  } else c = (dark ? 0.17 : 0.34 + 0.25 * clamp01(dot(n, SUN))) + 0.26 * fold - 0.14 * clamp01(1 - (p[1] - foot) / 0.3);
  // the pick went slantwise
  return !flat && noise2(up * 6 + p[1] * 10, p[1] * 2.2 - up * 1.4, 63) > 0.76 ? c - 0.12 : c;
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
  if (s.seam < 0.05 + 0.12 * Math.max(0, open - 0.35)) return Math.min(c, dark ? 0.02 : open < 0.35 ? 0.24 : 0.05);
  return !dark && s.seam < 0.16 && s.over > 0 ? c + 0.14 : c;
}

/** What has settled on the rock: rust along the seams' undersides, lichen in small dabs where rain sits. */
function stain(c: number, { p, n, dark, deg, r, flat, cut, s }: Spot): number | undefined {
  const rag = 0.2 * (noise2(deg * 0.7, p[1] * 9, 73) - 0.5), under = s.seam < 0.12 && s.over < -0.1 ? 0.22 : 0;
  if (!dark && !flat && !cut && p[1] < 2.9 && fbm(deg / 14 + 3, p[1] * 2.6, 2, 65) + under > 0.7 + rag) return of(RUST_RUN, clamp01(c * 1.05));
  if (p[1] > 0.7 && !(cut && flat) && fbm(deg / 2.6 + 9, p[1] * 4.5 + r, 2, 66) + 0.1 * n[1] + (s.over > 0.1 ? 0.05 : 0) > (cut || dark ? 0.8 : 0.765)) return of(dark ? F.bush : MOSS, dark ? 0.35 : 0.2 + c * 0.75);
  return undefined;
}

function rock(at: V3, n: V3, dark: boolean, x: number, y: number): number {
  const p: V3 = [at[0], rockY(at[1]), at[2]];
  const deg = Math.atan2(p[2], p[0]) / DEG, s = slab(deg, p[1]), r = Math.hypot(p[0], p[2]), { up, out } = cleft(p[0], p[2]), flat = n[1] > 0.66;
  const cut = up > -0.4 && up < 3.75 && out > wallIn(up, p[1]) - 0.09 && out < wallOut(up, p[1]) + 0.05 && r > 2.3;
  const stroke = fbm(deg / 2.4 + p[1] * 1.4, p[1] * 6, 2, 62) - 0.5, fold = fbm(deg / 9 + p[1] * 0.8, p[1] * 2.6, 2, 67) - 0.5;
  const spot: Spot = { p, n, dark, deg, r, up, out, flat, cut, s, h: (k) => hash2(s.id, k, 61), stroke, fold };
  let c = cut ? cleftTone(spot) : faceTone(spot);
  if (!flat) c += bedTone(spot);
  if (!flat && !cut) c = seamTone(c, spot);
  c = banded(c, 9, 0.12 * stroke);
  // strokes that lie with the beds, longer on a tread; on some slabs one in four catches the cold of the sky
  const bow = 0.05 * noise2(x / 22, spot.h(9) * 9, 74) + 0.004 * (spot.h(10) - 0.5) * (x - 400);
  const q = brushed(flat ? y >> 1 : Math.floor(((p[1] + 9 + bow) * scaleAt(at)) / 1.6), x, flat ? 16 : 11, flat ? 3 : s.id % 997);
  c += touch(q) * (dark ? 0.05 : 0.062);
  if (p[1] < 0.3 + 0.14 * noise2(deg / 4, 1, 64)) return of(ROCK, Math.min(c * 0.5, 0.26)); // wet
  const settled = stain(c, spot);
  if (settled !== undefined) return settled;
  if ((q * 41) % 1 < (dark ? 0.12 : 0.05 + 0.24 * noise2(deg / 13, p[1] * 1.6, 75)) && c > 0.12) return of(F.cold, clamp01(c * 0.95));
  return of(ROCK, 0.02 + 0.96 * clamp01(c));
}

function thatch(made: number, u: number, v: number, n: V3, dark: boolean): number {
  if (made === MADE.under) return of(STRAW, 0.02 + 0.16 * Math.max(0, noise2(u / 1.4, v * 3, 81) - 0.35));
  // straw runs down the slope in single hairs that waver, each a tone of its own, dark ones between pale ones; locks lie over them
  const wide = v > 0.62 ? 0.75 : v > 0.36 ? 1.2 : v > 0.18 ? 2.2 : 4, drift = u + 5 * noise2(u / 26, v * 2.2, 82) + 1.6 * noise2(u / 5, v * 6, 83);
  const hair = brushed(Math.floor(drift / wide), v * 130, 17, Math.round(wide * 8)), lock = noise2(drift / 6, v * 2, 84) - 0.5;
  const row = (v * 3.1 + 0.55 * noise2(u / 8, 2, 85) + 0.3 * noise2(drift / 1.7, 4, 86)) % 1;
  let c = clamp01(dot(n, SUN));
  c = dark && v < 1 ? 0.15 + 0.2 * clamp01(0.5 + 0.5 * n[1]) : 0.08 + 0.92 * Math.pow(c, 1.5);
  c += 0.22 * lock - (row > 0.9 ? 0.1 : 0);
  if (v > 0.9) c -= 0.14 * clamp01((v - 0.9) / 0.1); // the lip turns under
  if (v > 1) c -= 0.3 * clamp01((v - 1) / 0.4);
  if (v < 0.09) c -= 0.12;
  c = banded(clamp01(c), 9, 0) + touch(hair) * 0.075 - (hair < 0.05 ? 0.16 : 0);
  // the straw full in the sun is bleached cold
  if (!dark && c > 0.86 && (hair * 41) % 1 < 0.34) return of(F.cold, 0.97);
  return of(STRAW, clamp01(c));
}

function wood(made: number, u: number, v: number, n: V3, p: V3, dark: boolean, part: number): number {
  const h = (k: number): number => hash2(part, k, 91);
  if (made === MADE.glass) return of(F.shingle, 0.4 + 0.5 * clamp01(dot(n, SUN) + 0.4));
  if (made === MADE.metal) return of(ROCK, dark ? 0.12 : 0.2 + 0.4 * clamp01(dot(n, SUN)));
  if (made === MADE.rope) return of(STRAW, (dark ? 0.35 : 0.62) + 0.2 * n[1] - (Math.floor(u * 14 + v * 14) % 2 ? 0.2 : 0));
  const px = scaleAt(p);
  if (made === MADE.plank || made === MADE.board) return deck(made, u, v, n, px, dark, part);
  if (u < 0) return n[1] > 0.4 ? of(dark ? WOODS : F.shingle, dark ? 0.55 : 0.92) : of(WOODS, 0.4); // a cut end, bleached
  // a round timber: near black away from the sun, a dark warm body, and a pale line, broken, down its sunny edge
  const side = 0.5 + 0.5 * dot(n, norm([-0.84, 0.25, -0.2])), q = brushed(Math.floor(v * px / 1.5), u * px, 15, part);
  let c = dark ? 0.06 + 0.24 * side : side < 0.34 ? 0.08 : side < 0.62 ? 0.3 : side < 0.86 ? 0.5 : 0.7;
  c += 0.08 * (h(1) - 0.5) + touch(q) * (side < 0.34 ? 0.035 : 0.07);
  const wet = p[1] < 0.35 ? 0.55 : 1;
  if (!dark && side > 0.9 && q > 0.35 && wet === 1) return of(F.flush, 0.72 + 0.28 * q);
  if ((q * 41) % 1 < 0.16) return of(F.flush, clamp01(c * 0.8 * wet));
  return of(WOODS, clamp01(c * wet));
}

/** A board of the walk: strokes down its length, a broken pale line along the edge toward the sun, a dark one along the other. */
function deck(made: number, u: number, v: number, n: V3, px: number, dark: boolean, part: number): number {
  const h = (k: number): number => hash2(part, k, 91), far = made === MADE.board || px < 494 / 9.2;
  // seen nearly along the water a far board is a few pixels deep: two strokes across it, long ones
  const row = far ? Math.floor(v * 2) : Math.floor((v * 0.45 * px) / 1.5), q = brushed(row, u * px, far ? 15 : 34, part);
  if (n[1] < 0.5) return of(WOODS, clamp01((n[1] < -0.5 ? 0.03 : dark ? 0.08 : 0.17 + 0.08 * dot(n, SUN)) + 0.035 * touch(q)));
  let c = (dark ? 0.22 : 0.5) + (dark ? 0.12 : 0.24) * (h(1) - 0.5) + (h(2) > 0.78 && !dark ? 0.1 : 0) + touch(q) * (dark ? 0.045 : far ? 0.07 : 0.08);
  if (!far && v > 0.92) return of(WOODS, dark ? 0.04 : 0.14);
  if (!far && v < 0.09 && q > 0.3) return of(F.flush, dark ? 0.42 : 0.74 + 0.26 * q);
  if (far && row === 0 && !dark && q > 0.72) c += 0.2;
  return (q * 41) % 1 < 0.2 ? of(F.flush, Math.min(0.55, clamp01(c * 0.8))) : of(WOODS, clamp01(c));
}

/** A dark line where one thing stands before another, in the nearer thing's own darkest tones; broken on the sunny side. */
function outline(stage: Stage, out: Uint8Array): void {
  const { w, h } = stage;
  const line = (made: number): number => (made === MADE.rock ? ROCK[0]! : made === MADE.thatch ? STRAW[0]! : WOODS[1]!);
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    const i = y * w + x, made = stage.made[i]!;
    if (!made || made === MADE.under || made === MADE.rope) continue;
    if (stage.at[i * 3 + 1]! < 0) continue;
    const board = made === MADE.plank || made === MADE.board;
    const gap = made === MADE.rock ? 0.5 : 0.16;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      const j = i + dy * w + dx;
      if (stage.part[j] === stage.part[i] && !(made === MADE.rock && stage.far[j]! > stage.far[i]! + gap)) continue;
      if (stage.far[j]! < stage.far[i]! + (stage.part[j] === stage.part[i] ? gap : 0.05)) continue;
      // between two boards the line lies only along the nearer one's far edge, so it is one pixel and whole
      if (board && (stage.made[j] === MADE.plank || stage.made[j] === MADE.board) && dy >= 0) continue;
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
