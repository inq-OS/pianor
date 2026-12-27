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

export const MADE = { deck: 1, wall: 2, vault: 3, parapet: 4, coping: 5, tread: 6, riser: 7, side: 8, floor: 9, lip: 10, post: 11, bollard: 12, hewn: 13, hewnRise: 14, hewnSide: 15 } as const;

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

/** From which step of the stairs one leaves them for the water, and how high that is. */
const LEAVE = 2, LEDGE = treadAt(LEAVE);
/**
 * The way under the water: from the third step of the stairs a ledge leads back along the pier's foot; there it turns round
 * and a stair of its own comes down beside the platform and goes on under the sea, all of it hewn out of the living rock.
 * `from` is the middle of its first edge, `way` where it goes, both on the ground; each step is `tread` long and lies `fall`
 * lower than the last. The view under the water shows the rest of it.
 */
export const DIVE = { from: [43.4, -102.35] as Flat, way: [0.985, -0.172] as Flat, half: 0.74, tread: 0.62, fall: (END - LOW) / (STAIR.steps + 1), top: LEDGE, steps: 13, back: 1.4 } as const;
/** Where a place lies on that stair: metres along it and across it (above 0 toward the open sea). */
export const onDive = (x: number, z: number): Flat => { const dx = x - DIVE.from[0], dz = z - DIVE.from[1]; return [dx * DIVE.way[0] + dz * DIVE.way[1], dx * DIVE.way[1] - dz * DIVE.way[0]]; };
/** Its half width, chipped along both edges, a little wider as it goes down. */
const diveHalf = (s: number, side: number): number => DIVE.half + 0.02 * s + 0.2 * (noise2(s * 1.5, side * 9, 791) - 0.5);
function dive(b: Build): void {
  const treads = b.part(), risers = b.part(), side = b.part(), at = (s: number, n: number, y: number): V3 => [DIVE.from[0] + s * DIVE.way[0] + n * DIVE.way[1], y, DIVE.from[1] + s * DIVE.way[1] - n * DIVE.way[0]], out: V3 = [DIVE.way[0], 0, DIVE.way[1]], sea: V3 = [DIVE.way[1], 0, -DIVE.way[0]];
  // no edge is straight: each step's is worn back in the middle and chipped, its top hollowed by feet
  const edge = (k: number, n: number): number => k * DIVE.tread + (k ? 0.26 * (noise2(n * 1.9, k * 3, 792) - 0.5) - 0.1 * Math.exp(-((n / 0.4) ** 2)) + 0.12 * n * (hash2(k, 1, 793) - 0.5) : 0);
  const top = (k: number, n: number, e: number): number => LEDGE - DIVE.fall * (k + 1) - 0.07 * Math.exp(-((n / 0.36) ** 2)) - 0.05 * e + 0.05 * (noise2(n * 3, k + e, 794) - 0.5);
  for (let k = 0; k < DIVE.steps; k++) {
    const l = -diveHalf(k * DIVE.tread, -1), r = diveHalf(k * DIVE.tread, 1), y = top(k, r, 0), c = (e: number, h: number): Corner => corner(at(edge(k, r) * (1 - e) + edge(k + 1, r) * e, r, h), k + e, h, sea);
    for (let i = 0; i < 10; i++) {
      const n = (d: number): number => l + ((r - l) * (i + d)) / 10, t = (d: number, e: number): Corner => corner(at(edge(k, n(d)) * (1 - e) + edge(k + 1, n(d)) * e, n(d), top(k, n(d), e)), k + e, n(d), UP);
      const f = (d: number, up: number): Corner => corner(at(edge(k, n(d)), n(d), up ? (k ? top(k - 1, n(d), 1) : LEDGE) : top(k, n(d), 0)), k + up, n(d), out);
      b.quad(t(0, 0), t(1, 0), t(1, 1), t(0, 1), MADE.hewn, treads);
      b.quad(f(0, 0), f(1, 0), f(1, 1), f(0, 1), MADE.hewnRise, risers);
    }
    b.quad(c(0, y - 2.6), c(1, y - 2.6), c(1, y), c(0, y), MADE.hewnSide, side);
  }
  ledge(b, at, sea, out);
}
/** The ledge: from the stairs back to the turn it runs between the pier's foot and the stair, and at the turn it is as wide as both. */
function ledge(b: Build, at: (s: number, n: number, y: number) => V3, sea: V3, out: V3): void {
  const floor = b.part(), side = b.part(), end = 2.75, inner = -2.7, cells = 14, sAt = (i: number): number => -DIVE.back + ((end + DIVE.back) * i) / cells;
  const outer = (s: number): number => (s < 0 ? diveHalf(s, 1) - 0.5 * clamp01((-s - 0.7) / 0.7) ** 2 : -diveHalf(s, -1)), wall = (p: Corner, q: Corner, r: Corner, t: Corner, made: number): void => { b.quad(p, q, r, t, made, side); };
  for (let i = 0; i < cells; i++) {
    const s0 = sAt(i), s1 = sAt(i + 1), o0 = outer(s0), o1 = s0 < 0 === s1 < 0 ? outer(s1) : o0, y = (s: number, n: number): number => LEDGE + 0.05 * (noise2(s * 2, n * 2, 796) - 0.5);
    for (let j = 0; j < 8; j++) { const c = (s: number, o: number, e: number): Corner => { const n = inner + ((o - inner) * (j + e)) / 8; return corner(at(s, n, y(s, n)), -1 + s / 9, n, UP); }; b.quad(c(s0, o0, 0), c(s1, o1, 0), c(s1, o1, 1), c(s0, o0, 1), MADE.hewn, floor); }
    const w = (s: number, o: number, h: number): Corner => corner(at(s, o, h), s, h, sea);
    wall(w(s0, o0, -1), w(s1, o1, -1), w(s1, o1, LEDGE), w(s0, o0, LEDGE), MADE.hewnSide);
  }
  // its end, over the platform
  const f = (n: number, h: number): Corner => corner(at(end, n, h), h, n, out);
  wall(f(inner, -1), f(outer(end), -1), f(outer(end), LEDGE), f(inner, LEDGE), MADE.hewnRise);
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
  dive(b);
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
