import { clamp01 } from '../paint/ease.ts';
import { hash2, noise2 } from '../paint/noise.ts';
import { add, Build, cross, mix, mul, norm, sub, viewFrom, type Corner, type V3, type View } from '../paint/stage.ts';
import { DRUM, drumReach } from './plazaTower.ts';
import { chimney, corner, DEG, house, lathe, MADE as VILLAGE, onRidge, type Flat, type House } from './plazaBuild.ts';

/**
 * Where everything in the pier's picture stands (`docs/keri/scene-port.md`), in metres as in the world model: the lighthouse is
 * the origin, x east, z north, y up from the sea. The pier curls out from the shore round a small harbour and runs into the
 * boulder the statue is carved from; from its end the stairs go on down to the round platform. Shapes only: `pierPicture.ts`
 * paints them. The village stands on a hill here, higher than on the island, so that it looks out over the pier.
 */

/** The viewer: out on the water, a boat's mast up, looking at the statue with the village beyond her. */
export const EYE: V3 = [73, 13, -113];
export const HORIZON = 74;
export const pierView = (): View => viewFrom(EYE, [48.6, 6.95, -93.5], 548.7, 320, 180);
/** The sun stands high at the viewer's left. */
export const SUN = norm([-0.55, 0.78, -0.8]);

export const MADE = { ...VILLAGE, deck: 20, wall: 21, vault: 22, parapet: 23, coping: 24, tread: 25, riser: 26, side: 27, floor: 28, lip: 29, bollard: 30, land: 31, plank: 32, pale: 33, keep: 34 } as const;

// ---- the pier

/** The statue's place, the platform's level and half width, the level of the pier's end. */
export const STATUE: Flat = [49, -95], LOW = 0.45, ROUND = 7.7, END = 2.4;
/** Half the pier's width. */
export const HALF = 2.15;
const BEND: readonly Flat[] = [[38.2, -55], [37, -61], [33, -70], [30, -79], [30.4, -88], [35.4, -95.2], [42.5, -97.6], [46, -97.4]];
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
export const ARCHES = [[16.8, 1.7, 1.5], [25.6, 3.1, 3.7], [34.9, 1.8, 1.55]] as const;
/** The deck's height: it rises over the big arch and comes down to its end. */
export function deckAt(s: number): number {
  const y = 1.75 + 0.65 * Math.min(1, s / 12) + 2.35 * Math.exp(-(((s - 25.6) / 5.4) ** 2)) + 0.1 * Math.sin(s * 0.7), u = clamp01((s - (FREE - 6)) / 6);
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
const STAIR = { from: -133, to: -90, in: 3.6, out: 6.75, steps: 6 } as const;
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
    if (s0 < 4 || s1 > FREE - 0.6) continue;
    const high = parapetAt(s0 + step / 2), n1 = -HALF + 0.62, rim = (s: number): number => -halfAt(s, deckAt(s)) - 0.03;
    cell(MADE.parapet, inner, (s, e) => corner(v3(onPier(s, n1), deckAt(s) + high * e), s, high * e, across(s)));
    cell(MADE.coping, top, (s, e) => corner(v3(onPier(s, n1 + (rim(s) - n1) * e), deckAt(s) + high + 0.05 * Math.sin(e * Math.PI)), s, e, UP));
    cell(MADE.wall, walls[0]!, (s, e) => corner(v3(onPier(s, rim(s)), deckAt(s) + high * (1 - e)), s, deckAt(s) + high * (1 - e), mul(across(s), -1)));
  }
  // the parapet's two ends, and the square post with a cap that closes it by the stairs
  for (const s of [4, FREE - 0.6]) { const n1 = -HALF + 0.62, n0 = -halfAt(s, deckAt(s)), at = (n: number, y: number): Corner => corner(v3(onPier(s, n), deckAt(s) + y), n, y, norm(sub(v3(onPier(s + 0.1, 0), 0), v3(onPier(s, 0), 0)))); b.quad(at(n0, 0), at(n1, 0), at(n1, 0.66), at(n0, 0.66), MADE.parapet, inner); }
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
/** The arches' openings, for the stage: a place on the pier's side that is no stone. */
export const openArch = (made: number, u: number, v: number): boolean => made === MADE.wall && offArch(u, v) < 0;

/** The platform's rim at a turn: hewn by eye, no circle. */
export const rimAt = (a: number): number => ROUND + 0.18 * Math.sin(a * 3 + 1) + 0.12 * Math.sin(a * 5) + 0.1 * Math.sin(a * 11);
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

/** The bollards: on the platform by their turn round her, on the pier by how far along it. Fat iron mushrooms, each leaning its own way. */
export const BOLLARDS: readonly V3[] = [...[13, 52, -97].map((a): V3 => round(ROUND - 0.75, a, LOW)), ...[13, 30.5].map((s): V3 => { const [x, z] = onPier(s, -1.1); return [x, deckAt(s), z]; })];
function bollards(b: Build): void {
  BOLLARDS.forEach((foot, i) => {
    const s = i < 3 ? 0.85 : 1.1, lean: Flat = [0.16 * (hash2(i, 1, 706) - 0.5), 0.16 * (hash2(i, 2, 706) - 0.5)];
    b.bend = (p) => add(p, [lean[0] * (p[1] - foot[1]), 0, lean[1] * (p[1] - foot[1])]);
    lathe(b, foot, ([[0.3, -0.2], [0.27, 0.25], [0.2, 0.6], [0.22, 0.72], [0.4, 0.8], [0.42, 0.95], [0.3, 1.08], [0, 1.13]] as const).map(([r, y]): Flat => [r * s, y * s]), () => MADE.bollard, b.part(), 18);
  });
  b.bend = (p) => p;
}

// ---- the village on its hill

/** The heights the land is drawn over: a place, how far round it is level, how high it lies. */
const HILLS: readonly (readonly [number, number, number, number])[] = [
  [0, 0, 11.5, 17], [15, -5, 7, 14.5], [-14.5, -27.5, 7, 5], [33, -11.8, 7.5, 10], [3.5, -41, 5.6, 3.2], [55.7, -34, 2.5, 1.4], [38, -48, 2, 1.2], [14, -36, 1, 2.6], [45, -14, 2, 4.5], [44, 2, 3, 5], [20, 16, 4, 7], [-20, 2, 3, 16.6],
  [-20, -8, 3, 14.2], [-36, 6, 3, 14.5], [-35, -4, 3, 12], [-54, 16, 4, 11.5], [-54, 5, 3, 9.3], [-78, 20, 6, 7], [-100, 42, 10, 6], [33, -31, 2, 5], [18, -31.5, 1.2, 8.2], [25.5, -34.6, 1.4, 6.1], [29, -39.6, 1.4, 4.3], [37, -45, 1.4, 1.7],
];
/** The plaza: its middle, its half widths, its level up here. */
const PLAZA = { x: 12, z: -22.5, wide: 12.5, deep: 8.6, level: 8.5 } as const;
/** How high the land lies at a place that is `inland` metres from the water. */
export function landAt(x: number, z: number, inland: number): number {
  if (inland < 0) return Math.max(-0.6, 0.12 * inland);
  const q = Math.hypot((x - PLAZA.x) / PLAZA.wide, (z - PLAZA.z) / PLAZA.deep);
  if (q < 1) return PLAZA.level;
  let w = 0, sum = 0;
  const near = (off: number, y: number): void => { const k = 1 / (Math.max(0, off) ** 2.6 + 0.02); w += k; sum += k * y; };
  near(inland * 0.8, 0.15);
  for (const [hx, hz, r, y] of HILLS) near(Math.hypot(x - hx, z - hz) - r, y);
  if (z > PLAZA.z - 3) near((q - 1) * 9, PLAZA.level - 0.3);
  return sum / w + 0.5 * (noise2(x * 0.3, z * 0.3, 707) - 0.5);
}
function land(b: Build, inland: (x: number, z: number) => number): void {
  const part = b.part(), step = 1.3, x0 = -112, z0 = -76, nx = 148, nz = 100, deep = new Float32Array((nx + 1) * (nz + 1)), at = (i: number, j: number): number => j * (nx + 1) + i;
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) deep[at(i, j)] = inland(x0 + i * step, z0 + j * step);
  const p = (i: number, j: number): V3 => { const x = x0 + i * step, z = z0 + j * step; return [x, landAt(x, z, deep[at(i, j)]!), z]; };
  const spots = Array.from({ length: (nx + 1) * (nz + 1) }, (_, k) => p(k % (nx + 1), Math.floor(k / (nx + 1))));
  const c = (i: number, j: number): Corner => {
    const q = (a: number, d: number): V3 => spots[at(Math.max(0, Math.min(nx, a)), Math.max(0, Math.min(nz, d)))]!;
    return corner(spots[at(i, j)]!, deep[at(i, j)]!, 0, norm(cross(sub(q(i, j + 1), q(i, j - 1)), sub(q(i + 1, j), q(i - 1, j)))));
  };
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) if (Math.max(deep[at(i, j)]!, deep[at(i + 1, j)]!, deep[at(i, j + 1)]!, deep[at(i + 1, j + 1)]!) > -4) b.quad(c(i, j), c(i + 1, j), c(i + 1, j + 1), c(i, j + 1), MADE.land, part);
}

/** The houses as on the plaza, drawn larger on their hill: each with the level it stands on. The keeper's side building, the cinema, the red shed, the old boat shed. */
const at = (h: Omit<House, 'walls' | 'tiles'>, level: number): { h: House; level: number } => ({ h: { ...h, walls: [], tiles: [] }, level });
export const HOUSES: readonly { h: House; level: number }[] = [
  at({ at: [14, -5.5], long: 18.6, short: 8.2, turn: -14, wall: 5.2, roof: 4.8, flare: 0.2, lean: [0.6, -1], eaves: 1, hip: true, look: 'tin' }, 14.3),
  at({ at: [33, -11.8], long: 15, short: 9.2, turn: -76, wall: 5.4, roof: 5.4, flare: 0.2, lean: [0.5, -0.4], eaves: 1.1, hip: false, look: 'cinema' }, 9.8),
  at({ at: [-14.5, -27.5], long: 16.2, short: 7.2, turn: 71, wall: 4.1, roof: 3.9, flare: 0.15, lean: [-0.7, 0.2], eaves: 0.8, hip: false, look: 'shed' }, 5.2),
  at({ at: [3.5, -40], long: 11.8, short: 6.5, turn: 80, wall: 4.2, roof: 4.4, flare: 0.22, lean: [1, 0.45], eaves: 0.9, hip: false, look: 'boats' }, 3.6),
];
/** How much smaller than on the plaza the lighthouse's drum is drawn, and the height its foot stands at. */
export const DRUM_K = 0.8, DRUM_FOOT = 16.4;
/** The wooden steps from the plaza down to the pier: the ends of their three flights. */
export const STEPS: readonly V3[] = [[17.5, 9, -30.6], [25.5, 6.4, -34.6], [29, 4.6, -39.6], [37.4, 1.9, -45]];
function steps(b: Build): void {
  for (let i = 0; i + 1 < STEPS.length; i++) {
    const from = STEPS[i]!, to = STEPS[i + 1]!, n = Math.max(4, Math.round((from[1] - to[1]) / 0.32)), way = norm([to[0] - from[0], 0, to[2] - from[2]]), side: V3 = [-way[2], 0, way[0]], far = Math.hypot(to[0] - from[0], to[2] - from[2]);
    for (let j = 0; j < n; j++) { const p = mix(from, to, (j + 0.5) / n), h = hash2(i * 20 + j, 1, 708) - 0.5; b.box(add(p, add(mul(side, 0.2 * h), [0, -0.3, 0])), mul(way, (far / n) * 0.52), [0, 0.5, 0], add(mul(side, 1.75 + 0.2 * h), [0, 0.06 * h, 0]), MADE.plank); }
    for (const g of [-1, 1]) for (let j = 0; j <= 3; j++) { const p = add(mix(from, to, j / 3), mul(side, 1.95 * g)), h = hash2(i * 7 + j, g + 2, 709) - 0.5; b.pole([add(p, [0, -1, 0]), add(p, [0.3 * h, 1.3, 0.2 * h])], () => 0.13, MADE.pale, undefined, 6); }
  }
}
/** The wall that holds the plaza on its seaward side. */
function keep(b: Build): void {
  const part = b.part(), n = 60, rim = (a: number, q: number, y: number): V3 => [PLAZA.x + PLAZA.wide * q * Math.cos(a), y, PLAZA.z + PLAZA.deep * q * Math.sin(a)], top = PLAZA.level + 0.75;
  for (let i = 0; i < n; i++) {
    const a = (k: number): number => (-168 + (134 * (i + k)) / n) * DEG, out = (k: number): V3 => [Math.cos(a(k)), 0, Math.sin(a(k))];
    const c = (k: number, y: number, q: number): Corner => corner(rim(a(k), q, y), a(k) * 11, y - top, out(k));
    b.quad(c(0, top - 7, 1.13), c(1, top - 7, 1.13), c(1, top, 1), c(0, top, 1), MADE.keep, part);
  }
}
/** The lighthouse's own foot: the plaza's drum. */
const drum = (b: Build): void => lathe(b, [0, DRUM_FOOT, 0], Array.from({ length: 25 }, (_, i): Flat => [DRUM_K * drumReach((DRUM * i) / 24), (DRUM_K * DRUM * i) / 24]), () => VILLAGE.tower, 900, 96);

/** Everything that stands in the picture but the statue. `inland` tells how far inside the coast a place is. The houses and the drum number their own parts below 1000, everything else counts from there. */
export function buildPier(inland: (x: number, z: number) => number): Build {
  const b = new Build();
  while (b.part() < 1000);
  pier(b);
  platform(b);
  stairs(b);
  bollards(b);
  land(b, inland);
  HOUSES.forEach(({ h, level }, k) => house(b, h, k + 1, level));
  drum(b);
  chimney(b, onRidge(HOUSES[0]!.h, -2.2, 1, HOUSES[0]!.level), 1.5, 910);
  steps(b);
  keep(b);
  return b;
}
/** The statue and her boulder, roughly: only what the sun meets, for the shade they cast. */
export function statueShape(): Build {
  const b = new Build(), foot: V3 = [STATUE[0], LOW, STATUE[1]];
  lathe(b, foot, [[4.4, -0.3], [4.2, 1.6], [3.1, 4.6], [1.7, 5.2], [1.3, 8], [1.35, 10.4], [0.8, 11.2], [0.75, 12.7], [0, 13]], () => MADE.vault, b.part(), 24);
  lathe(b, foot, [[0.5, 14.2], [2, 14.6], [2.9, 15.6], [0, 15.6]], () => MADE.vault, b.part(), 24);
  return b;
}
