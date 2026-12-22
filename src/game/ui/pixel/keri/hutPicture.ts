import type { SkyPhase } from '../../../../core/sky/skyPhase.ts';
import { clamp01 } from '../paint/ease.ts';
import { hash2, noise2 } from '../paint/noise.ts';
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
const EYE: V3 = [-8.8, 2.6, 10.4], AT: V3 = [-0.3, 3, 0.1];
export const hutView = (): View => viewFrom(EYE, AT, 476, 378, 187);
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

const MADE = { none: 0, rock: 1, wood: 2, thatch: 3, under: 4, plank: 5, rope: 6, metal: 7, glass: 8, pole: 9, board: 10, post: 11, skirt: 12 } as const;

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
/** The steps, whose fronts were cut to face the water: how far up the cleft each begins, its height, how askew its front runs, how deep feet have worn it. No two alike. */
const STEPS: readonly { from: number; high: number; askew: number; dip: number }[] = [
  { from: 0.05, high: 1.2, askew: 0.86, dip: 0.05 },
  { from: 0.6, high: 1.53, askew: 0.72, dip: 0.07 },
  { from: 1.12, high: 1.86, askew: 0.9, dip: 0.04 },
  { from: 1.66, high: 2.24, askew: 0.76, dip: 0.08 },
  { from: 2.14, high: 2.58, askew: 0.88, dip: 0.05 },
  { from: 2.66, high: 2.93, askew: 0.8, dip: 0.02 },
];
const cleft = (x: number, z: number): { up: number; out: number } => ({ up: (x - FOOT[0]) * UPWAY[0] + (z - FOOT[1]) * UPWAY[1], out: (x - FOOT[0]) * ACROSS[0] + (z - FOOT[1]) * ACROSS[1] });
/** The step at a place in the cleft (-1 before the first). */
function stepAt(up: number, out: number): number {
  let k = -1;
  for (let i = 0; i < STEPS.length; i++) if (up > STEPS[i]!.from + STEPS[i]!.askew * out + 0.08 * (noise2(out * 3.2 + 9, i * 7, 21) - 0.5)) k = i;
  return k;
}
const wallIn = (up: number, y: number): number => -0.78 - 0.3 * (noise2(up * 1.7, y * 2.1, 14) - 0.4) - 0.1 * (y - 1.6);
const wallOut = (up: number, y: number): number => 0.72 + 0.42 * (noise2(up * 1.5 + 20, y * 1.8, 15) - 0.4) + 0.22 * (y - 1.6);

/** A slab of the rock at a place on its face: which one, and how near its seam (0 on the seam). Slabs are wider than tall and lie askew. */
function slab(deg: number, y: number): { id: number; seam: number; over: number } {
  const u = (deg * DEG * 3.6 + 0.5 * noise2(y * 1.7, deg / 30, 18)) / 1.45 + 40, w = (y + 0.3 * Math.sin(deg * DEG * 2.3 + 1) + 0.12 * u) / 0.74 + 20;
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
  if (r > 2.5 && out > wallOut(up, y)) {
    const along = Math.max(-0.6, Math.min(3.2, up)), by = lut([[-0.6, 0.8], [0, 0.86], [2.6, 2.1], [2.95, 2.5], [3.1, 3.2]], along);
    // the rock left standing outside the steps: a broken rim, here knee high, there gone, that falls away outward
    if (y > by + 0.5 * (noise2(up * 2.1 + 5, 3, 19) - 0.45) - 0.3 * Math.max(0, out - 0.7) + 0.12 * (noise2(up * 6, out * 4, 20) - 0.5)) return false;
  }
  if (up > -1.4 && up < 3.75 && out > wallIn(up, y) && out < wallOut(up, y)) {
    const k = stepAt(up, out), step = STEPS[Math.max(0, k)]!, high = k < 0 ? 0.9 : step.high;
    if (y > high - 0.15 * clamp01(1 - (up - step.from - step.askew * out) / 0.4) - step.dip * Math.max(0, 1 - (out / 0.42) ** 2) + 0.04 * (noise2(x * 5, z * 5, 16) - 0.5) + 0.06 * Math.max(0, Math.abs(out) - 0.4)) return false;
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
    b.pole([top, mix(knee, top, 0.5), knee, mix(foot, knee, 0.5), foot], (t) => 0.12 + 0.045 * t, MADE.post);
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
    const a = deg * DEG, h = high * (1 - Math.pow(q, 1.28)) + 0.035 * (noise2(deg / 9, q * 3, 46) - 0.5);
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
const torn = (made: number, u: number, v: number): boolean => made === MADE.skirt ? (v > 0.42 && v < 0.9 && noise2(u * 1.7, 2, 45) > 0.66) : made === MADE.thatch && v > 1 && v - 1 > 0.22 + 0.42 * noise2(u / 7, 3, 41) * noise2(u / 1.6, 5, 42) * 2 + 0.2 * hash2(Math.floor(u * 1.7), 7, 43);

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
    const h = (n: number): number => hash2(k, n, 57) - 0.5, half = 0.33 + 0.08 * h(1);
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
    b.pole([add(f, [lx, 0.95 + tall, lz]), add(f, [0, 0.2, 0]), add(f, [-lx, -1.2, -lz])], (q) => 0.14 + 0.03 * q, MADE.post);
  }
}

/** What stands under the deck's edge: piles and braces lost in the dark, `u` along the edge in metres, `v` from the deck (0) to the water (1). */
function skirt(b: Build, edge: readonly V3[]): void {
  const part = b.part();
  let u = 0;
  for (let i = 1; i < edge.length; i++) {
    const p = edge[i - 1]!, q = edge[i]!, on = u + Math.hypot(...sub(q, p)), n = norm(cross(sub(q, p), [0, 1, 0]));
    b.quad({ p: add(p, [0, 0.88, 0]), u, v: 0, n }, { p: add(q, [0, 0.88, 0]), u: on, v: 0, n }, { p: add(q, [0, 0.02, 0]), u: on, v: 1, n }, { p: add(p, [0, 0.02, 0]), u, v: 1, n }, MADE.skirt, part);
    u = on;
  }
}

function walk(b: Build): void {
  // the deck is tipped a little toward the viewer, as the 1991 pier is, so that its boards show
  const ahead = norm([AT[0] - EYE[0], 0, AT[2] - EYE[2]]);
  b.bend = (p) => [p[0], p[1] + (p[1] > 0.1 ? 0.06 * Math.min(6, dot(sub(p, EYE), ahead) - 11) : 0), p[2]];
  landing(b);
  skirt(b, Array.from({ length: 28 }, (_, i) => polar(100 - i * 5, 3.45, 0)));
  skirt(b, Array.from({ length: 90 }, (_, i) => { const t = (i / 89) * (WAY.length - 1), d = norm(sub(way(t + 0.01), way(t - 0.01))); return add(way(t), mul(cross([0, 1, 0], d), -0.8)); }));
  const tops: V3[] = [];
  let since = 0.3, leg = 0.1, k = 0;
  let before = way(0);
  for (let t = 0; t < WAY.length - 1; t += 0.004) {
    const p = way(t), gone = Math.hypot(...sub(p, before));
    before = p; since += gone; leg += gone;
    const dir = norm(sub(way(t + 0.01), way(t - 0.01))), side = cross([0, 1, 0], dir);
    if (since > 0.62) {
      since = 0; k++;
      const h = (n: number): number => hash2(k, n, 51) - 0.5;
      if (k % 23 !== 9) b.box(add(p, add(mul(side, 0.16 * h(1)), [0, 0.93 + 0.05 * h(2) + 0.03 * Math.sin(k * 0.7), 0])), mul(norm(add(dir, mul(side, 0.16 * h(3)))), 0.275 + 0.05 * h(4)), [0.03 * h(5), 0.05, 0], add(mul(side, 0.86 + 0.2 * h(6)), [0, 0.06 * h(7), 0]), MADE.plank);
    }
    if (leg > 2.75) {
      leg = 0;
      for (const s of [-1, 1]) {
        const g = hash2(k, s + 5, 52), tall = s < 0 ? 0.85 + 0.45 * g : 0.12 + 0.3 * g, f = add(p, mul(side, 0.86 * s));
        const lx = 0.28 * (hash2(k, s + 5, 53) - 0.5), lz = 0.28 * (hash2(k, s + 5, 54) - 0.5);
        const foot = add(f, [-lx, -1.2, -lz]), top = add(f, [lx, 0.98 + tall, lz]);
        b.pole([top, add(mix(foot, top, 0.72), [lz * 0.2, 0, -lx * 0.2]), mix(foot, top, 0.4), foot], (q) => 0.15 + 0.035 * q, MADE.post);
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

/**
 * How it is painted: as a drawing, not as a lit model (the 1991 game's fisherman's pier, mi2-bg-2-028, is the model for the
 * wood). Every thing has one flat colour of its own, an ink line round it and a few hatched strokes; its shade is one dark
 * mass with a sharp edge. Nothing shades off round a form.
 *
 * `hatch` gives the stroke at a place: `row` across the thing, `along` down it in pixels, `len` how long strokes are.
 */
function hatch(row: number, along: number, len: number, seed: number): number {
  const own = len * (0.6 + 0.9 * hash2(row, seed, 97));
  return hash2(row * 131 + seed, Math.floor(along / own + 9 * hash2(row, seed, 98)), 96);
}
/** Pixels to a metre at a place. */
const scaleAt = (p: V3): number => 476 / Math.hypot(p[0] - EYE[0], p[1] - EYE[1], p[2] - EYE[2]);

const ROCK = F.crag, STRAW = F.thatch, WOODS = [R.ink, ...F.wood];
const MOSS = [...F.bush.slice(1, 5), ...F.far];
const INK = R.ink;

export function paintHut(): Uint8Array {
  const w = HUT_W, h = HUT_H, view = hutView(), stage = new Stage(w, h, view), out = new Uint8Array(w * h);
  const b = new Build();
  hut(b);
  walk(b);
  stage.lay(b.tris, torn);
  stage.carve(inRock, { x: 190, y: 110, w: 400, h: 240 }, 7.5, 18.5, MADE.rock, 60000);
  // only the boulder throws a shade, as one mass: under the overhang and in its own hollow
  const inShade = (p: V3, n: V3): boolean => {
    if (Math.hypot(p[0], p[2]) > 6 || p[1] > FLOOR + 0.4) return false;
    if (stage.made.length && dot(n, SUN) < -0.15) return true;
    const q = add(p, mul(n, 0.05));
    for (let t = 0.12; t < 4; t += 0.09) if (inRock(q[0] + SUN[0] * t, q[1] + SUN[1] * t, q[2] + SUN[2] * t)) return true;
    return false;
  };
  ground(out, view);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x, made = stage.made[i]!;
    if (!made) continue;
    const p: V3 = [stage.at[i * 3]!, stage.at[i * 3 + 1]!, stage.at[i * 3 + 2]!], n: V3 = [stage.n[i * 3]!, stage.n[i * 3 + 1]!, stage.n[i * 3 + 2]!];
    if (p[1] < 0) continue;
    const u = stage.uv[i * 2]!, v = stage.uv[i * 2 + 1]!, part = stage.part[i]!;
    if (made === MADE.rock) out[i] = rock(p, n, inShade(p, n), x, y);
    else if (made === MADE.thatch || made === MADE.under) out[i] = thatch(made, u, v, n);
    else if (made === MADE.plank || made === MADE.board) out[i] = deck(u, v, n, scaleAt(p), inShade(p, n), part, made === MADE.board);
    else if (made === MADE.skirt) out[i] = below(u, v);
    else out[i] = wood(made, u, v, n, p, part, dot(n, view.right));
  }
  rims(stage, out);
  outline(stage, out);
  meetsWater(stage, out);
  hairs(stage, out);
  gull(out, view);
  return out;
}

/** The sky and the sea, plain for now: level strokes in few tones, the sea darkest far off. */
function ground(out: Uint8Array, view: View): void {
  const w = HUT_W, h = HUT_H, horizon = Math.round(seen(view, [500 * 0.63 + EYE[0], EYE[1], -500 * 0.77 + EYE[2]])[1]);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x, row = y >> 1;
    if (y < horizon) {
      const streak = noise2(x / 90 + row * 0.13, row / 3.5, 76) - 0.5, q = hatch(row, x, 26, 5) - 0.5;
      out[i] = of(F.sky, clamp01(Math.pow(y / horizon, 1.2) * 0.94 + 0.16 * streak + 0.045 * q));
      continue;
    }
    const d = (y - horizon) / (h - horizon), wave = noise2(x / (16 + 70 * d), (y - horizon) / (2 + 5 * d), 71), q = hatch(row, x, 7 + 12 * d, 6);
    const c = y - horizon < 2 ? 0 : d < 0.22 ? 0.06 : d < 0.4 ? 0.22 : 0.42;
    out[i] = of(F.sea, c + (wave > 0.68 ? 0.2 : wave < 0.3 ? -0.08 : 0) + (q > 0.86 ? 0.13 : q < 0.14 ? -0.09 : 0));
  }
}

/** The boulder: pale blocks drawn round with ink, each one flat tone with a few strokes along its beds; its shade one dark violet mass. */
function rock(at: V3, n: V3, dark: boolean, x: number, y: number): number {
  const p: V3 = [at[0], rockY(at[1]), at[2]], deg = Math.atan2(p[2], p[0]) / DEG, r = Math.hypot(p[0], p[2]), { up, out } = cleft(p[0], p[2]);
  if (p[1] < 0.26 + 0.12 * noise2(deg / 4, 1, 64)) return of(ROCK, 0.05);
  const px = scaleAt(at);
  if (stepAt(up + 0.1, out) >= 0 && up < 3.7 && out > wallIn(up, p[1]) - 0.1 && out < wallOut(up, p[1]) + 0.06 && r > 2.3) return stair(p, n, up, out, x, y);
  const s = slab(deg, p[1]), own = hash2(s.id, 4, 61), bow = 0.05 * noise2(x / 22, own * 90, 74);
  const q = hatch(Math.floor(((p[1] + 9 + bow) * px) / 2), x, 13, s.id % 997);
  if (s.seam < 0.055 + 0.05 * noise2(deg / 7, p[1] * 2.4, 68)) return of(ROCK, dark ? 0 : 0.04);
  if (dark) return q > 0.86 ? of(ROCK, 0.3) : q > 0.72 ? of(ROCK, 0.2) : of(ROCK, own > 0.5 ? 0.12 : 0.08);
  // rust hangs under a seam, lichen lies on top of a block
  if (s.over < -0.12 && s.seam < 0.3 && noise2(deg / 13 + 3, p[1] * 1.7, 65) > 0.56) return of(F.rust, q > 0.7 ? 0.7 : q < 0.3 ? 0.2 : 0.45);
  if (s.over > 0.05 && noise2(deg / 7 + 9, p[1] * 2.6 + r, 66) > 0.78) return of(MOSS, q > 0.6 ? 0.92 : 0.7);
  if (s.over > 0.2 && s.seam < 0.34 && q > 0.25) return of(ROCK, 0.78); // the block's upper edge
  if (s.over < -0.1 && s.seam < 0.26 && q < 0.75) return of(ROCK, 0.3); // hatched dark under its belly
  const base = 0.48 + 0.14 * (own - 0.5);
  return q > 0.9 ? of(F.cold, 0.66) : of(ROCK, base + (q > 0.76 ? 0.12 : q < 0.16 ? -0.14 : 0));
}

/** The stair: pale trodden steps over black risers, set in a cleft of one quiet grey, so it is told from the blocky rock at a glance. */
function stair(p: V3, n: V3, up: number, out: number, x: number, y: number): number {
  const k = Math.max(0, stepAt(up, out)), high = STEPS[k]!.high, q = hatch(y >> 1, x, 14, 11 + k), wall = out < wallIn(up, p[1]) + 0.08 || p[1] > high + 0.06;
  const pick = hatch((x + (y >> 1)) >> 1, y, 7, 12), step = STEPS[k]!, along = up - step.from - step.askew * out;
  if (!wall && n[1] > 0.45 && p[1] > high - 0.36) {
    // the front edge is worn pale and chipped, the back of the step is greyer with grit
    if (along < 0.1) return noise2(x / 5, k * 5, 80) > 0.7 ? of(ROCK, 0.42) : of(ROCK, 1);
    return q < 0.2 ? of(ROCK, 0.68) : q > 0.86 ? of(ROCK, 0.96) : of(ROCK, 0.84);
  }
  // the riser: ink right under the edge, then rough hewn stone, darker than any rock in the sun
  if (!wall) return of(ROCK, high - 0.15 - p[1] < 0.07 ? 0.02 : pick > 0.8 ? 0.38 : pick < 0.3 ? 0.12 : 0.22);
  // the cleft's walls: long marks of the pick, few of them
  return of(ROCK, pick > 0.9 ? 0.52 : pick < 0.12 ? 0.26 : 0.4);
}

/** Straw: three flat tones that meet in strands, not in a shade; dark strands between, a hatched lip. */
function thatch(made: number, u: number, v: number, n: V3): number {
  if (made === MADE.under) return hatch(Math.floor(u / 1.6), v * 90, 16, 2) > 0.8 ? of(STRAW, 0.16) : of(STRAW, 0.02);
  const wide = v > 0.62 ? 1 : v > 0.36 ? 1.6 : v > 0.18 ? 3 : 6, drift = u + 5 * noise2(u / 26, v * 2.2, 82) + 1.6 * noise2(u / 5, v * 6, 83), row = Math.floor(drift / wide);
  const q = hatch(row, v * 130, 24, Math.round(wide * 8)), lit = dot(n, SUN) + 0.4 * (hash2(row, Math.floor(v * 5 + 3 * hash2(row, 2, 88)), 89) - 0.5);
  let tone = lit < 0.3 ? 0 : lit < 0.62 ? 1 : lit < 0.86 ? 2 : 3;
  if (v > 0.99 - 0.24 * hash2(row, 7, 88)) tone--;
  if (v > 1.12) tone--;
  if (q < 0.1) return of(STRAW, tone > 1 ? 0.3 : 0.04);
  if (tone >= 3 && q > 0.7) return of(F.cold, 0.98);
  return of(STRAW, [0.03, 0.14, 0.42, 0.68, 0.9][Math.max(0, tone + 1)]! + (q > 0.8 ? 0.09 : q < 0.3 ? -0.08 : 0));
}

/** Round timber and the small things. `a` is where across the thing the pixel lies, from its left edge (-1) to its right (1). */
function wood(made: number, u: number, v: number, n: V3, p: V3, part: number, a: number): number {
  if (made === MADE.glass) return of(F.shingle, a > 0.3 ? 0.95 : 0.7);
  if (made === MADE.metal) return of(ROCK, a > 0.4 ? 0.5 : 0.06);
  if (made === MADE.rope) return of(STRAW, Math.floor(u * 12 + v * 14) % 2 ? 0.42 : 0.72);
  const px = scaleAt(p);
  if (made !== MADE.post) {
    // rails, braces and beams: a dark stick with one lit stroke along its upper side
    const q = hatch(0, u * px, 20, part);
    return n[1] > 0.35 && q > 0.25 ? of(q > 0.75 ? F.flush : F.wood, q > 0.75 ? 0.75 : 0.62) : of(WOODS, q > 0.6 ? 0.22 : 0.1);
  }
  // a post: black in the middle, a thin warm line down its left edge, a pale one down its right, a bleached cap that drips
  const wide = 2 * 0.15 * px, col = Math.floor(((a * 0.5 + 0.5) * wide) / 2), last = Math.floor(wide / 2) - 1, q = hatch(col, u * px, 22, part);
  const drip = (0.09 + 0.2 * hash2(col, part, 99)) * (p[1] < FLOOR ? 1 : 0);
  if (u < drip) return u < 0 || col >= last - 1 || q > 0.4 ? of(F.shingle, 0.96) : of(F.cold, 0.62);
  if (p[1] < 0.3) return of(WOODS, col >= last ? 0.2 : 0.05);
  if (col >= last - (q > 0.7 ? 1 : 0)) return q < 0.16 ? of(WOODS, 0.3) : q > 0.55 ? of(F.flush, 0.86) : of(WOODS, 0.72);
  if (col === 1 && q > 0.35) return of(WOODS, 0.5);
  return q > 0.84 ? of(F.flush, 0.24) : q > 0.66 ? of(WOODS, 0.24) : of(WOODS, 0.07);
}

/** A board of the deck: one warm colour of its own, hatched down its length with red, brown, orange and ochre. Its sides are black. */
function deck(u: number, v: number, n: V3, px: number, dark: boolean, part: number, long: boolean): number {
  if (n[1] < 0.5) return INK;
  const h = (k: number): number => hash2(part, k, 91), rows = long ? 3 : Math.max(3, Math.round((0.55 * px) / 2.2)), row = Math.floor(v * rows), q = hatch(row, u * px, long ? 22 : 44, part);
  if (row === rows - 1 && rows > 3) return INK;
  const base = 0.56 + 0.22 * (h(1) - 0.5) + (h(2) > 0.74 ? 0.12 : 0);
  if (dark) return q > 0.84 ? of(WOODS, 0.42) : q < 0.3 ? of(WOODS, 0.1) : of(WOODS, base * 0.52);
  if (row === 0 && q > 0.34) return of(F.flush, q > 0.7 ? 0.98 : 0.8); // the worn edge
  if (q < 0.24) return of(F.flush, 0.22);
  if (q < 0.4) return of(WOODS, base - 0.14);
  return q > 0.9 ? of(WOODS, 0.86) : q > 0.72 ? of(WOODS, base + 0.12) : of(WOODS, base);
}

/** Under the deck: black, with the warm ends of piles and braces as short slanted ticks. */
function below(u: number, v: number): number {
  const wide = 0.25, k = Math.floor(u / wide), h = (i: number): number => hash2(k, i, 94), f = u / wide - k + (h(3) - 0.5) * 1.3 * (v - 0.4);
  const from = 0.18 + 0.3 * h(1), to = from + 0.12 + 0.42 * h(2);
  if (h(4) < 0.72 && v > from && v < to && f > 0.34 && f < 0.62) return f > 0.48 ? of(F.flush, 0.55 + 0.4 * h(6)) : of(WOODS, 0.3 + 0.35 * h(7));
  return hatch(Math.floor(u * 22), v * 40, 9, 8) > 0.84 ? of(WOODS, 0.2) : INK;
}

const isBoard = (made: number): boolean => made === MADE.plank || made === MADE.board;

/** The pale worn line along the deck's front edge, broken here and there. */
function rims(stage: Stage, out: Uint8Array): void {
  const { w, h } = stage;
  const top = (i: number): boolean => isBoard(stage.made[i]!) && stage.n[i * 3 + 1]! > 0.5;
  for (let y = 0; y < h - 2; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x;
    if (!top(i) || stage.part[i + 2 * w] !== stage.part[i] || top(i + 2 * w)) continue;
    const q = hatch(0, x, 11, stage.part[i]!);
    if (q > 0.22) out[i] = of(F.flush, q > 0.6 ? 1 : 0.78);
  }
}

/** The ink: a line two pixels wide where one thing stands before another, one on each side of the edge; thin sticks get only the outer one. */
function outline(stage: Stage, out: Uint8Array): void {
  const { w, h } = stage, ink = out.slice();
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    const i = y * w + x, made = stage.made[i]!;
    if (!made || made === MADE.under || made === MADE.rope || made === MADE.skirt || stage.at[i * 3 + 1]! < 0) continue;
    const thin = made === MADE.pole || made === MADE.metal || made === MADE.glass;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      const j = i + dy * w + dx, same = stage.part[j] === stage.part[i];
      if (stage.far[j]! < stage.far[i]! + (same ? (made === MADE.rock ? 0.5 : 9) : 0.05) || stage.made[j] === MADE.rope) continue;
      if (isBoard(made) && isBoard(stage.made[j]!)) { if (dy < 0 && stage.far[i]! < 15) ink[i] = INK; continue; }
      if (!thin) ink[i] = INK;
      if (!thin || dy > 0 || dx < 0) ink[j] = INK;
    }
  }
  out.set(ink);
}

/** Where a thing stands in the water: dark broken blots of its reflection, and pale bands that curl away from it. */
function meetsWater(stage: Stage, out: Uint8Array): void {
  const { w, h } = stage;
  for (let x = 0; x < w; x++) {
    let y = h - 1;
    while (y > 0 && !(stage.made[y * w + x] && stage.at[(y * w + x) * 3 + 1]! >= 0)) y--;
    if (y < 200 || stage.at[(y * w + x) * 3 + 1]! > 0.25) continue;
    for (let k = 1; k < 34 && y + k < h; k++) {
      const row = (y + k) >> 1, bend = k + 7 * (noise2(x / 26, 1, 77) - 0.5) + 5 * (noise2(x / 9, row / 3, 78) - 0.5), blot = noise2(x / 11, row / 2.2, 79);
      const i = (y + k) * w + x;
      if (k < 4) out[i] = blot > 0.45 ? of(F.sea, 0.98) : INK;
      else if (k < 20 && blot > 0.6 + k * 0.009) out[i] = blot > 0.72 ? INK : of(WOODS, 0.16);
      else if ((bend > 7 && bend < 9.5) || (bend > 15 && bend < 17) || (bend > 24 && bend < 25.5)) out[i] = of(F.sea, bend < 10 ? 0.92 : bend < 18 ? 0.78 : 0.64);
    }
  }
}

/** Loose straws that stick out of the thatch's outline, so it is no clean curve. */
function hairs(stage: Stage, out: Uint8Array): void {
  const { w } = stage;
  for (let y = 4; y < HUT_H - 4; y++) for (let x = 4; x < w - 4; x++) {
    const i = y * w + x;
    if (stage.made[i] !== MADE.thatch || stage.made[i - w] || hash2(x, y, 90) > 0.34) continue;
    const way = x > 352 ? 1 : -1, long = 2 + Math.floor(3 * hash2(x, y, 92));
    for (let k = 0; k <= long; k++) { const j = i + way * k - w * (k < 2 ? 1 : 0); if (!stage.made[j]) out[j] = hash2(x, y, 93) > 0.6 ? of(STRAW, 0.5) : STRAW[0]!; }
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
