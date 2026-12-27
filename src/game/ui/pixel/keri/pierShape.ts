import { clamp01 } from '../paint/ease.ts';
import { hash2, noise2 } from '../paint/noise.ts';
import { add, Build, mul, norm, sub, viewFrom, type Corner, type V3, type View } from '../paint/stage.ts';
import { corner, DEG, lathe, type Flat } from './plazaBuild.ts';

/**
 * Where everything in the pier's picture stands (`shelf/docs/keri/scene-port.md`), in metres, y up from the sea. The picture has
 * its own ground, turned a quarter from the map: x runs to its right, z into its depth (both about), and the shore lies
 * beyond its right edge. The pier comes in from there, curls round behind the statue and runs into the boulder she is
 * carved from; from its end the stairs go on down to the round platform. Shapes only: `pierPicture.ts` paints them.
 */

/** The viewer: out on the water, a boat's mast up, looking at the statue with nothing but the open sea beyond her. */
export const EYE: V3 = [73, 13, -113];
export const HORIZON = 130;
export const pierView = (): View => viewFrom(EYE, [48.6, 6.95, -93.5], 422, 320, 211.5);
/** The sun stands high at the viewer's left. */
export const SUN = norm([-0.55, 0.78, -0.8]);

export const MADE = { deck: 1, wall: 2, vault: 3, parapet: 4, coping: 5, tread: 6, riser: 7, side: 8, floor: 9, lip: 10, post: 11, bollard: 12, hewn: 13, hewnSide: 14 } as const;

// ---- the pier

/** The statue's place, the platform's level and half width, the level of the pier's end. */
export const STATUE: Flat = [49, -95], LOW = 0.45, ROUND = 7.4, END = 2.4;
/** Half the pier's width. */
export const HALF = 2.15;
const BEND: readonly Flat[] = [[92, -36], [76, -37], [60, -41], [47, -49], [39, -60], [33, -70], [30, -79], [30.4, -88], [35.4, -95.2], [42.5, -97.6], [46, -97.4]];
/** The pier's middle line: places a third of a metre apart or nearer, each with its way and how far along it lies. */
interface Along { at: Flat; way: Flat; s: number }
const LINE: readonly Along[] = ((): Along[] => {
  const q = (i: number): Flat => BEND[Math.max(0, Math.min(BEND.length - 1, i))]!, line: { at: Flat; way: Flat; s: number }[] = [];
  for (let i = 0; i + 1 < BEND.length; i++) for (let j = 0; j < 24; j++) {
    const t = j / 24, [a, b, c, d] = [q(i - 1), q(i), q(i + 1), q(i + 2)], at = [0, 1].map((k) => 0.5 * (2 * b[k]! + (c[k]! - a[k]!) * t + (2 * a[k]! - 5 * b[k]! + 4 * c[k]! - d[k]!) * t * t + (3 * b[k]! - a[k]! - 3 * c[k]! + d[k]!) * t * t * t)) as unknown as Flat, last = line[line.length - 1];
    line.push({ at, way: [0, 1], s: last ? last.s + Math.hypot(at[0] - last.at[0], at[1] - last.at[1]) : 0 });
  }
  line.forEach((p, i) => { const a = line[Math.max(0, i - 1)]!.at, b = line[Math.min(line.length - 1, i + 1)]!.at, k = Math.hypot(b[0] - a[0], b[1] - a[1]); p.way = [(b[0] - a[0]) / k, (b[1] - a[1]) / k]; });
  return line;
})();
export const LONG = LINE[LINE.length - 1]!.s;
/** How far along the big arch in the bend has its middle: the other arches and the deck's rise are counted from it. */
const BIG = LINE.reduce((best, p) => (Math.hypot(p.at[0] - 30.2, p.at[1] + 80) < Math.hypot(best.at[0] - 30.2, best.at[1] + 80) ? p : best)).s;
const fromHer = ([x, z]: Flat): number => Math.hypot(x - STATUE[0], z - STATUE[1]);
/** Where the pier's free part ends and the boulder begins. */
export const FREE = LINE.filter((p) => fromHer(p.at) > 8.3).pop()!.s;
/** A place on the pier: `s` metres along it, `n` metres across toward the harbour. */
export function onPier(s: number, n: number): Flat {
  let i = 0;
  while (i + 2 < LINE.length && LINE[i + 1]!.s < s) i++;
  const a = LINE[i]!, b = LINE[i + 1]!, t = (s - a.s) / (b.s - a.s), m = (k: 0 | 1, f: 'at' | 'way'): number => a[f][k] + (b[f][k] - a[f][k]) * t;
  return [m(0, 'at') - m(1, 'way') * n, m(1, 'at') + m(0, 'way') * n];
}
/** Its arches: how far along each has its middle, its half width and its height over the water. The big one lies out in the bend. */
export const ARCHES = ([[-56.6, 2.2, 2], [-46.6, 1.9, 1.7], [-34.6, 2.4, 2], [-22.6, 1.9, 1.7], [-8.8, 1.7, 1.5], [0, 3.1, 3.7], [9.3, 1.8, 1.55]] as const).map(([at, r, high]) => [BIG + at, r, high] as const);
/** The deck's height: it rises over the big arch and comes down to its end. */
export function deckAt(s: number): number {
  const d = s - BIG, y = 1.75 + 0.65 * Math.max(0.6, Math.min(1, d / 12 + 2.13)) + 2.35 * Math.exp(-((d / 5.4) ** 2)) + 0.1 * Math.sin(d * 0.7 - 1), u = clamp01((s - (FREE - 6)) / 6);
  return y + (END - y) * u * u * (3 - 2 * u);
}
/** How far outside an arch's opening a place on the pier's side lies, in metres (below 0 in the opening). */
export const offArch = (s: number, y: number): number => Math.min(...ARCHES.map(([at, r, high]) => (Math.hypot((s - at) / r, Math.max(0, (y + 0.35) / (high + 0.35))) - 1) * Math.min(r, high)));
/** The pier's half width at a height: its sides belly out a little and lean. */
const halfAt = (s: number, y: number): number => HALF + 0.12 * Math.sin(s * 0.55 + 1) + 0.16 * Math.max(0, deckAt(s) - y) + 0.3 * Math.sin(clamp01((deckAt(s) - y) / 3.2) * Math.PI);
/** The parapet's blocks, each a little higher or lower than the last. */
const BLOCK = 1.55;
export const parapetAt = (s: number): number => 0.58 + 0.2 * hash2(Math.floor(s / BLOCK), 3, 701);

/** Whether a place on the water lies under the pier. */
export const underPier = (x: number, z: number): boolean => LINE.some((p) => Math.hypot(x - p.at[0], z - p.at[1]) < HALF + 0.1);

const UP: V3 = [0, 1, 0];
const deg = ([x, z]: Flat): number => Math.atan2(z - STATUE[1], x - STATUE[0]) / DEG;
/** The stairs: between which turns round her they lie, how far out, their steps. Down from the pier's end toward the viewer. */
const STAIR = { from: -133, to: -90, in: 3.6, out: 6.9, steps: 6 } as const;
const round = (r: number, a: number, y: number): V3 => [STATUE[0] + r * Math.cos(a * DEG), y, STATUE[1] + r * Math.sin(a * DEG)];
/** Whether a place on the pier is still the pier's own: not over the stairs. */
const firm = (p: Flat): boolean => { const a = deg(p); return !(a > STAIR.from && a < 60 && fromHer(p) < STAIR.out + 0.4); };

function pier(b: Build): void {
  const step = 0.4, count = Math.floor((LONG - 0.01) / step), v3 = ([x, z]: Flat, y: number): V3 => [x, y, z];
  const deck = b.part(), walls = [b.part(), b.part()], inner = b.part(), top = b.part();
  const across = (s: number): V3 => { const a = onPier(s, 0), c = onPier(s, 1); return [c[0] - a[0], 0, c[1] - a[1]]; };
  for (let i = 0; i < count; i++) {
    const s0 = i * step, s1 = s0 + step, cell = (made: number, part: number, at: (s: number, k: number) => Corner): void => b.quad(at(s0, 0), at(s1, 0), at(s1, 1), at(s0, 1), made, part);
    for (let k = 0; k < 10; k++) {
      const n = (e: number): number => -HALF + (2 * HALF * (k + e)) / 10;
      if (!firm(onPier(s0 + step / 2, n(0.5)))) continue;
      cell(MADE.deck, deck, (s, e) => corner(v3(onPier(s, n(e) * (halfAt(s, deckAt(s)) / HALF)), deckAt(s) + 0.05 * (noise2(s * 0.8, n(e), 702) - 0.5)), s, n(e), UP));
    }
    for (const g of [-1, 1]) {
      if (s1 > FREE + 4 || (g < 0 && !firm(onPier(s0 + step / 2, -HALF - 0.2)))) continue;
      const rows = 12, y = (s: number, k: number): number => -0.7 + ((deckAt(s) + 0.7) * k) / rows;
      for (let k = 0; k < rows; k++) cell(MADE.wall, walls[g > 0 ? 1 : 0]!, (s, e) => corner(v3(onPier(s, g * (halfAt(s, y(s, k + e)) + 0.05 * noise2(s * 1.1, y(s, k + e) * 1.5, 703))), y(s, k + e)), s, y(s, k + e), mul(across(s), g)));
    }
    // the parapet along the side of the open sea: its inner face, its worn top, and its outer face over the wall
    if (s0 < 0.1 || s1 > FREE - 0.6) continue;
    const high = parapetAt(s0 + step / 2), n1 = -HALF + 0.62, rim = (s: number): number => -halfAt(s, deckAt(s)) - 0.03;
    cell(MADE.parapet, inner, (s, e) => corner(v3(onPier(s, n1), deckAt(s) + high * e), s, high * e, across(s)));
    cell(MADE.coping, top, (s, e) => corner(v3(onPier(s, n1 + (rim(s) - n1) * e), deckAt(s) + high + 0.05 * Math.sin(e * Math.PI)), s, e, UP));
    cell(MADE.wall, walls[0]!, (s, e) => corner(v3(onPier(s, rim(s)), deckAt(s) + high * (1 - e)), s, deckAt(s) + high * (1 - e), mul(across(s), -1)));
  }
  // the parapet's two ends, and the square post with a cap that closes it by the stairs
  for (const s of [0.4, FREE - 0.6]) { const n1 = -HALF + 0.62, n0 = -halfAt(s, deckAt(s)), at = (n: number, y: number): Corner => corner(v3(onPier(s, n), deckAt(s) + y), n, y, norm(sub(v3(onPier(s + 0.1, 0), 0), v3(onPier(s, 0), 0)))); b.quad(at(n0, 0), at(n1, 0), at(n1, 0.66), at(n0, 0.66), MADE.parapet, inner); }
  const [px, pz] = onPier(FREE - 0.35, -HALF + 0.2), foot = deckAt(FREE - 0.35), [ax, , az] = across(FREE), turn: V3 = [ax, 0, az], along: V3 = [az, 0, -ax], post = (y: number, high: number, half: number): number => b.box([px + 0.04 * y, foot + y + high / 2, pz], mul(turn, half), [0, high / 2, 0], mul(along, half), MADE.post);
  post(-0.2, 1.35, 0.42);
  post(1.15, 0.2, 0.54);
  // under the arches
  for (const [at, r, high] of ARCHES) {
    const part = b.part();
    for (let i = 0; i < 18; i++) {
      const c = (di: number, e: number): Corner => { const a = ((i + di) / 18) * Math.PI, s = at + r * Math.cos(a), y = -0.35 + (high + 0.35) * Math.sin(a), g = e * 2 - 1; return corner(v3(onPier(s, g * halfAt(s, y)), y), a, e, [0, -Math.sin(a), 0]); };
      b.quad(c(0, 0), c(1, 0), c(1, 1), c(0, 1), MADE.vault, part);
    }
  }
}
/** The openings, for the stage: a place on the pier's side that is no stone. */
export const openArch = (made: number, u: number, v: number): boolean => made === MADE.wall && offArch(u, v) < 0;

/** The platform's rim at a turn: a true round, its middle a little off hers toward the open deck, so that it just holds the foot of the whole stairs. */
export const rimAt = (a: number): number => ROUND - 0.33 * Math.cos(a + 112 * DEG) + 0.04 * Math.sin(a * 7);
function platform(b: Build): void {
  const floor = b.part(), rim = b.part(), n = 120;
  for (let i = 0; i < n; i++) {
    const a = (k: number): number => ((i + k) / n) * Math.PI * 2 - Math.PI, p = (k: number, q: number, y: number, out = 0): V3 => { const t = a(k), r = rimAt(t) * q + out; return [STATUE[0] + r * Math.cos(t), y, STATUE[1] + r * Math.sin(t)]; };
    for (let j = 0; j < 8; j++) { const c = (k: number, e: number): Corner => { const q = (j + e) / 8; return corner(p(k, q, LOW + 0.03 * (noise2(p(k, q, 0)[0], p(k, q, 0)[2], 704) - 0.5)), a(k), q, UP); }; b.quad(c(0, 0), c(1, 0), c(1, 1), c(0, 1), MADE.floor, floor); }
    const c = (k: number, y: number): Corner => corner(p(k, 1, y, 0.25 * (LOW - y)), a(k), y, [Math.cos(a(k)), 0, Math.sin(a(k))]);
    b.quad(c(0, -0.5), c(1, -0.5), c(1, LOW), c(0, LOW), MADE.lip, rim);
  }
}
/** The height of a step's tread. */
export const treadAt = (k: number): number => END - ((END - LOW) * (k + 1)) / (STAIR.steps + 1);
function stairs(b: Build): void {
  const wide = (STAIR.to - STAIR.from) / STAIR.steps, treads = b.part(), risers = b.part(), side = b.part(), h = (k: number, i: number): number => hash2(k, i, 705) - 0.5;
  for (let k = 0; k < STAIR.steps; k++) {
    const a0 = STAIR.from + wide * k + (k ? 1.4 * h(k, 1) : 0), a1 = STAIR.from + wide * (k + 1) + (k + 1 < STAIR.steps ? 1.4 * h(k + 1, 1) : 0), y = treadAt(k), above = k ? treadAt(k - 1) : END, out = STAIR.out + 0.16 * h(k, 2);
    for (let i = 0; i < 6; i++) {
      const r = (e: number): number => STAIR.in + ((out - STAIR.in) * (i + e)) / 6, worn = (e: number): number => -0.05 * Math.exp(-(((r(e) - 5.5) / 0.7) ** 2));
      const t = (a: number, e: number, u: number): Corner => corner(round(r(e), a, y + worn(e)), k + u, r(e), UP), f = (e: number, up: number): Corner => corner(round(r(e), a0, up ? above + (k ? worn(e) : 0.05) : y + worn(e)), r(e), k + up, norm(sub(round(1, a0 + 90, 0), round(0, 0, 0))));
      b.quad(t(a0, 0, 0), t(a0, 1, 0), t(a1, 1, 1), t(a1, 0, 1), MADE.tread, treads);
      b.quad(f(0, 0), f(1, 0), f(1, 1), f(0, 1), MADE.riser, risers);
    }
    const s = (a: number, up: number): Corner => corner(round(out, a, up), a, up, sub(round(1, a, 0), round(0, 0, 0)));
    b.quad(s(a0, LOW - 0.2), s(a1, LOW - 0.2), s(a1, y), s(a0, y), MADE.side, side);
  }
  // the last riser, down to the platform
  const end = STAIR.to, f = (r: number, y: number): Corner => corner(round(r, end, y), r, STAIR.steps + y, norm(sub(round(1, end + 90, 0), round(0, 0, 0))));
  b.quad(f(STAIR.in, LOW), f(STAIR.out, LOW), f(STAIR.out, treadAt(STAIR.steps - 1)), f(STAIR.in, treadAt(STAIR.steps - 1)), MADE.riser, risers);
}

/**
 * The way under the water: no stair anyone built, only fallen rocks that happen to serve as one. From the third step of the
 * stairs they lead back along the pier's foot, turn, and come down into the sea; the view under the water shows where they
 * go. Each has its middle on the ground, how high its top lies and half its width, all in metres.
 */
export const STONES: readonly { at: Flat; top: number; r: number }[] = [
  { at: [45.55, -101.75], top: 1.42, r: 0.6 }, { at: [44.3, -101.35], top: 1.3, r: 0.68 }, { at: [43.2, -101.75], top: 1, r: 0.56 }, { at: [43.75, -102.65], top: 0.74, r: 0.52 },
  { at: [44.85, -102.75], top: 0.46, r: 0.56 }, { at: [45.75, -103.3], top: 0.18, r: 0.5 }, { at: [46.85, -103.2], top: -0.2, r: 0.6 }, { at: [47.6, -103.8], top: -0.55, r: 0.5 }, { at: [48.5, -103.7], top: -0.95, r: 0.6 }, { at: [49.3, -104.3], top: -1.4, r: 0.55 },
];
/** Rocks among them that are no step: what else has fallen there. */
const FALLEN: typeof STONES = [{ at: [42.3, -101.3], top: 0.5, r: 0.5 }, { at: [46.3, -102.35], top: 0.5, r: 0.44 }, { at: [42.6, -102.6], top: 0.2, r: 0.4 }, { at: [44.5, -103.7], top: 0.1, r: 0.32 }];
/** How far a place on the water lies from the nearest of the rocks, over it or under it. */
export const offStones = (x: number, z: number): number => Math.min(...[...STONES, ...FALLEN].map(({ at, r }) => Math.hypot(x - at[0], z - at[1]) - r));
/** One rock: few and uneven sides, widest below its top, the top broken off askew. */
function rock(b: Build, { at: [x0, z0], top, r }: (typeof STONES)[number], seed: number): void {
  const sides = 6 + Math.floor(2.99 * hash2(seed, 1, 791)), crown = b.part(), flank = b.part(), tilt: Flat = [0.3 * (hash2(seed, 2, 791) - 0.5), 0.3 * (hash2(seed, 3, 791) - 0.5)];
  const ring = (k: number, out: number, y: number, slope: number): V3 => {
    const n = ((k % sides) + sides) % sides, a = ((n + 0.7 * (hash2(seed, n, 792) - 0.5)) / sides) * 2 * Math.PI, q = r * out * (0.8 + 0.45 * hash2(seed, n, 793)), dx = q * Math.cos(a), dz = q * Math.sin(a) * 0.9;
    return [x0 + dx, y + slope * (tilt[0] * dx + tilt[1] * dz) + 0.1 * (hash2(seed, n, 794) - 0.5), z0 + dz];
  };
  const face = (p: V3, q: V3, u: V3, w: V3, made: number, part: number): void => {
    const e = sub(q, p), f = sub(w, p), n = norm([e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]]), out = n[0] * (p[0] - x0) + n[1] * 0.5 + n[2] * (p[2] - z0) < 0 ? mul(n, -1) : n, c = (v: V3): Corner => corner(v, v[0] + v[1], v[2] - v[1], out);
    b.quad(c(p), c(q), c(u), c(w), made, part);
  };
  const peak: V3 = [x0, top + 0.03, z0];
  for (let k = 0; k < sides; k++) {
    face(ring(k, 0.84, top, 1), ring(k + 1, 0.84, top, 1), peak, peak, MADE.hewn, crown);
    face(ring(k, 1, top - 0.34 * r - 0.1, 1), ring(k + 1, 1, top - 0.34 * r - 0.1, 1), ring(k + 1, 0.84, top, 1), ring(k, 0.84, top, 1), MADE.hewnSide, flank);
    face(ring(k, 1.3, top - 2, 0), ring(k + 1, 1.3, top - 2, 0), ring(k + 1, 1, top - 0.34 * r - 0.1, 1), ring(k, 1, top - 0.34 * r - 0.1, 1), MADE.hewnSide, flank);
  }
}

/** The bollards: on the platform by their turn round her, on the pier by how far along it. Fat iron mushrooms, each leaning its own way. */
export const BOLLARDS: readonly V3[] = [...[13, 52].map((a): V3 => round(ROUND - 0.5, a, LOW)), ...[-29.6, -12.6, 4.9].map((d): V3 => { const s = BIG + d, [x, z] = onPier(s, -1.1); return [x, deckAt(s), z]; })];
function bollards(b: Build): void {
  BOLLARDS.forEach((foot, i) => {
    const s = i < 2 ? 0.85 : 1.1, lean: Flat = [0.16 * (hash2(i, 1, 706) - 0.5), 0.16 * (hash2(i, 2, 706) - 0.5)];
    b.bend = (p) => add(p, [lean[0] * (p[1] - foot[1]), 0, lean[1] * (p[1] - foot[1])]);
    lathe(b, foot, ([[0.3, -0.2], [0.27, 0.25], [0.2, 0.6], [0.22, 0.72], [0.4, 0.8], [0.42, 0.95], [0.3, 1.08], [0, 1.13]] as const).map(([r, y]): Flat => [r * s, y * s]), () => MADE.bollard, b.part(), 18);
  });
  b.bend = (p) => p;
}

/** Everything that stands in the picture but the statue. */
export function buildPier(): Build {
  const b = new Build();
  pier(b);
  platform(b);
  stairs(b);
  [...FALLEN, ...STONES].forEach((one, i) => rock(b, one, i));
  bollards(b);
  return b;
}
/** The statue and her boulder, roughly: only what the sun meets, for the shade they cast. */
export function statueShape(): Build {
  const b = new Build(), foot: V3 = [STATUE[0], LOW, STATUE[1]];
  lathe(b, foot, [[4.4, -0.3], [4.2, 1.6], [3.1, 4.6], [1.7, 5.2], [1.3, 8], [1.35, 10.4], [0.8, 11.2], [0.75, 12.7], [0, 13]], () => MADE.vault, b.part(), 24);
  lathe(b, foot, [[0.5, 14.2], [2, 14.6], [2.9, 15.6], [0, 15.6]], () => MADE.vault, b.part(), 24);
  return b;
}
