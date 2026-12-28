import { clamp01 } from '../paint/ease.ts';
import { hash2, noise2 } from '../paint/noise.ts';
import { add, dot, mul, norm, type Build, type V3 } from '../paint/stage.ts';
import { cragAt, cragInk, type Crag } from './pierCrag.ts';
import { F, of } from './pierInks.ts';
import { BLOCK, BOLLARDS, deckAt, END, FREE, HALF, LOW, MADE, onPier, parapetAt, rimAt, STAIR, STATUE, stepAt, SUN, treadAt } from './pierShape.ts';
import { rockRing, WAY } from './pierStones.ts';
import { corner, DEG, lathe, type Flat } from './plazaBuild.ts';

/**
 * The masonry as one who stands beside it sees it (`pierRound.ts`): every stone of the stairs, the platform's kerb and the
 * parapet a stone of its own, its edges long since worn round by feet and sea, no two alike, dark gaps between them. They lie over the
 * plain shapes of `pierShape.ts`, which from here on are only the dark in the gaps. Then what people have left standing there.
 */

/** Where a place of a stone, told in metres from its middle, lies in the world; and which way a direction of it points there. */
interface Lies { at: (p: V3) => V3; way: (n: V3) => V3 }
/** One worn stone, `half` its half sides, `round` how far its edges are worn off: here more, there less, a corner broken now and then. */
function wornStone(b: Build, half: V3, round: number, seed: number, { at, way }: Lies, made: number = MADE.worn): void {
  const part = b.part(), keep = (v: number, h: number, r: number): number => Math.max(r - h, Math.min(h - r, v));
  const spot = (c: V3): ReturnType<typeof corner> => {
    const chip = noise2(c[0] * 2.7 + seed, c[2] * 2.7 + c[1] * 3.1, 851), r = Math.min(round * (0.55 + 0.7 * chip + (chip > 0.72 ? 1.1 : 0)), 0.46 * Math.min(...half) + 0.4 * round), inner: V3 = [keep(c[0], half[0], r), keep(c[1], half[1], r), keep(c[2], half[2], r)];
    const out = norm([c[0] - inner[0], c[1] - inner[1], c[2] - inner[2]]), swell = 0.035 * (noise2(c[0] * 1.9 + seed * 3, c[2] * 1.9 - c[1] * 2.3, 852) - 0.5);
    return corner(at(add(inner, mul(out, r + swell))), seed, c[1] / half[1], way(out));
  };
  const cuts = (h: number): number[] => { const q = Math.min(0.5, (2.2 * round) / h), side = [1, 1 - 0.2 * q, 1 - 0.45 * q, 1 - 0.75 * q, 1 - q].map((t) => t * h), n = Math.max(1, Math.round(h * (1 - q) / 0.16)); return [...side.map((t) => -t), ...Array.from({ length: Math.max(0, 2 * n - 1) }, (_, i) => (i + 1 - n) * ((h * (1 - q)) / n)), ...side.reverse()]; };
  const ts = half.map(cuts);
  for (const axis of [0, 1, 2] as const) for (const g of [-1, 1]) {
    if (axis === 1 && g < 0) continue;
    const [u, v] = [(axis + 1) % 3, (axis + 2) % 3] as [0 | 1 | 2, 0 | 1 | 2], put = (i: number, j: number): ReturnType<typeof corner> => { const c: [number, number, number] = [0, 0, 0]; c[axis] = g * half[axis]; c[u] = ts[u]![i]!; c[v] = ts[v]![j]!; return spot(c); };
    for (let i = 0; i + 1 < ts[u]!.length; i++) for (let j = 0; j + 1 < ts[v]!.length; j++) b.quad(put(i, j), put(i + 1, j), put(i + 1, j + 1), put(i, j + 1), made, part);
  }
}
/** A stone laid in a ring round her: its middle at `r` metres and `turn` degrees, across its own x, along the ring its z; `tilt` lifts its outer edge. */
const inRing = (r: number, turn: number, y: number, tilt = 0): Lies => {
  const dir = (a: number): V3 => [Math.cos(a), 0, Math.sin(a)];
  return {
    at: ([x, up, z]) => { const a = turn * DEG + z / r, d = dir(a); return [STATUE[0] + (r + x) * d[0], y + up + tilt * x, STATUE[1] + (r + x) * d[2]]; },
    way: ([x, up, z]) => { const d = dir(turn * DEG); return norm([x * d[0] - z * d[2], up, x * d[2] + z * d[0]]); },
  };
};
/** How far the stones stand out over the plain shapes. */
const OVER = 0.05;

function stairStones(b: Build): void {
  for (let k = 0; k < STAIR.steps; k++) {
    const { from, to, out } = stepAt(k), y = treadAt(k), below = k + 1 < STAIR.steps ? treadAt(k + 1) : LOW, cuts = [STAIR.in - 0.3, 4.35 + 0.7 * hash2(k, 1, 853), 5.5 + 0.6 * hash2(k, 2, 853), out + OVER];
    const lay = (r0: number, r1: number, low: number, high: number, seed: number, worn: number): void => { const r = (r0 + r1) / 2, hz = ((to - from) / 2) * DEG * r + OVER; wornStone(b, [(r1 - r0) / 2 - 0.012, (high - low) / 2, hz], worn, seed, inRing(r, (from + to) / 2, (low + high) / 2, 0.02 * (hash2(seed, 3, 853) - 0.5))); };
    for (let i = 0; i < 3; i++) lay(cuts[i]!, cuts[i + 1]!, below - 0.06, y + OVER - 0.02 * hash2(k, i, 854), k * 7 + i, 0.085);
    // the courses under its outer end, down to the platform, and the first of them into the deck above
    for (let j = k + 1; j < STAIR.steps; j++) lay(out - 0.7, out + OVER + 0.04 * (hash2(k, j, 855) - 0.5), (j + 1 < STAIR.steps ? treadAt(j + 1) : LOW) - 0.03, treadAt(j) + 0.015, 60 + k * 9 + j, 0.07);
  }
  // the edge of the pier's end, over the first step
  const cuts = [STAIR.in - 0.3, 4.7, 5.9, STAIR.out + 0.25];
  for (let i = 0; i < 3; i++) { const r = (cuts[i]! + cuts[i + 1]!) / 2; wornStone(b, [(cuts[i + 1]! - cuts[i]!) / 2 - 0.012, 0.18, 0.32], 0.08, 130 + i, inRing(r, STAIR.from - (0.27 / r) / DEG, END - 0.12)); }
}
/** The stones of the platform's edge. */
function kerb(b: Build): void {
  const n = 31, at = (k: number): number => ((k + 0.5 * (hash2(k % n, 1, 856) - 0.5)) / n) * 360 - 180;
  for (let k = 0; k < n; k++) {
    const a0 = at(k), a1 = k + 1 < n ? at(k + 1) : at(0) + 360, turn = (a0 + a1) / 2, rim = rimAt(turn * DEG) + OVER + 0.03 * hash2(k, 2, 856), wide = KERB + 0.1 * (hash2(k, 3, 856) - 0.5), r = rim - wide / 2;
    wornStone(b, [wide / 2, 0.42, ((a1 - a0) / 2) * DEG * r - 0.012], 0.075, 200 + k, inRing(r, turn, LOW - 0.42 + 0.035 + 0.025 * hash2(k, 4, 856), 0.05 * (hash2(k, 5, 856) - 0.7)));
  }
}
/** How wide the platform's kerb is. */
export const KERB = 0.52;
/** The parapet's stones along the pier, and the post that ends it. */
function parapetStones(b: Build): void {
  const across = (s: number): V3 => { const p = onPier(s, 0), q = onPier(s, 1); return norm([q[0] - p[0], 0, q[1] - p[1]]); };
  const inWall = (s: number, n: number, y: number): Lies => { const c = across(s), l: V3 = [c[2], 0, -c[0]]; return { at: ([x, up, z]) => { const p = onPier(s + z, n + x); return [p[0], y + up + deckAt(s + z) - deckAt(s), p[1]]; }, way: ([x, up, z]) => norm(add(add(mul(c, x), [0, up, 0]), mul(l, z))) }; };
  for (let k = 0; (k + 1) * BLOCK < FREE - 0.7; k++) {
    const s = (k + 0.5) * BLOCK, high = parapetAt(s) + 0.06;
    wornStone(b, [0.44, high / 2 + 0.04, BLOCK / 2 - 0.02], 0.09, 300 + k, inWall(s, -HALF + 0.24, deckAt(s) + high / 2 - 0.02));
  }
  const s = FREE - 0.35, foot = deckAt(s);
  for (const [y, high, half, seed] of [[-0.2, 0.7, 0.46, 420], [0.48, 0.68, 0.45, 421], [1.13, 0.25, 0.6, 422]] as const) wornStone(b, [half, high / 2, half], 0.08, seed, inWall(s, -HALF + 0.2, foot + y + high / 2));
}
/** What the fallen rocks' numbers count from, over those of the laid stones. */
export const FALLEN = 500;
/** The fallen rocks beside the stairs, leaning wedges with a slanted top, their edges worn by the sea: where `pierStones.ts` has them, as high and as wide. */
function rollers(b: Build): void {
  WAY.forEach((one, seed) => {
    const { at: [x0, z0], top, r } = one, { sides, ring } = rockRing(one, seed), part = b.part(), reach = Array.from({ length: sides }, (_, k) => { const p = ring(k, 1, 0, 0); return [Math.atan2(p[2] - z0, p[0] - x0), Math.hypot(p[0] - x0, p[2] - z0)] as const; });
    const wide = (a: number): number => { let sum = 0, all = 0; for (const [b0, q] of reach) { const w = Math.exp(11 * Math.cos(a - b0)); sum += w * q; all += w; } return sum / all; };
    const place = (i: number, j: number): V3 => { const a = (i / 32) * 2 * Math.PI, t = (j / 16) * 1.5 - 0.5, up = t < 0 ? 0 : Math.sin((t * Math.PI) / 2) ** 0.62, out = t < 0 ? 1 - 0.25 * t : Math.cos((t * Math.PI) / 2) ** 0.62, q = wide(a) * out * (1 + 0.16 * (noise2(3 * Math.cos(a) + seed * 5, 3 * Math.sin(a) + 2 * t, 857) - 0.5)); return [x0 + q * Math.cos(a), t < 0 ? top - 0.6 * r + 3.4 * t : top - 0.6 * r * (1 - up) - 0.34 * q * (1 + Math.cos(a - seed * 2.3)) * 0.5 + 0.05 * (noise2(q * 4 * Math.cos(a) + seed, q * 4 * Math.sin(a), 858) - 0.5), z0 + q * Math.sin(a)]; };
    const c = (i: number, j: number): ReturnType<typeof corner> => { const p = place(i, j), e = place(i + 0.2, Math.min(j, 15.6)), f = place(i, Math.min(j, 15.4) + 0.3), g = place(i, Math.min(j, 15.4)), u: V3 = [e[0] - g[0], e[1] - g[1], e[2] - g[2]], v: V3 = [f[0] - g[0], f[1] - g[1], f[2] - g[2]], n = norm([v[1] * u[2] - v[2] * u[1], v[2] * u[0] - v[0] * u[2], v[0] * u[1] - v[1] * u[0]]), out = n[0] * (g[0] - x0) + n[2] * (g[2] - z0) + n[1] * 0.4 < 0 ? mul(n, -1) : n; return corner(p, FALLEN + seed, 0.5, j > 15.5 ? [0, 1, 0] : out); };
    for (let i = 0; i < 32; i++) for (let j = 0; j < 16; j++) b.quad(c(i, j), c(i + 1, j), c(i + 1, j + 1), c(i, j + 1), MADE.worn, part);
  });
}
/** The bollards' outline, foot to crown: how wide at which height. */
const CAST: readonly Flat[] = ((): Flat[] => {
  const knots: readonly Flat[] = [[0.33, -0.2], [0.33, 0], [0.3, 0.08], [0.235, 0.2], [0.2, 0.42], [0.205, 0.6], [0.26, 0.7], [0.37, 0.76], [0.425, 0.84], [0.42, 0.93], [0.36, 1.02], [0.22, 1.09], [0, 1.12]], q = (i: number): Flat => knots[Math.max(0, Math.min(knots.length - 1, i))]!;
  return knots.slice(1).flatMap((_, i) => [0, 1, 2].map((k): Flat => { const t = k / 3, m = (n: 0 | 1): number => 0.5 * (2 * q(i)[n] + (q(i + 1)[n] - q(i - 1)[n]) * t + (2 * q(i - 1)[n] - 5 * q(i)[n] + 4 * q(i + 1)[n] - q(i + 2)[n]) * t * t + (3 * q(i)[n] - q(i - 1)[n] - 3 * q(i + 1)[n] + q(i + 2)[n]) * t ** 3); return [Math.max(0, m(0)), m(1)]; })).concat([[0, 1.12]]);
})();
function casts(b: Build): void {
  BOLLARDS.forEach((foot, i) => {
    const s = foot[1] === LOW ? 0.85 : 1.1, lean: Flat = [0.16 * (hash2(i, 1, 706) - 0.5), 0.16 * (hash2(i, 2, 706) - 0.5)];
    b.bend = (p) => add(p, [lean[0] * (p[1] - foot[1]), 0, lean[1] * (p[1] - foot[1])]);
    lathe(b, foot, CAST.map(([r, y]): Flat => [r * s, y * s]), () => MADE.cast, b.part(), 40);
  });
  b.bend = (p) => p;
}

/** What stands on the platform: a tarred barrel, and a heap of net with its corks. Mine to move, not part of the pier. */
export const BARREL: V3 = [STATUE[0] + 5.35 * Math.cos(83 * DEG), LOW, STATUE[1] + 5.35 * Math.sin(83 * DEG)], HEAP: V3 = [STATUE[0] + 5.75 * Math.cos(68 * DEG), LOW, STATUE[1] + 5.75 * Math.sin(68 * DEG)];
function left(b: Build): void {
  lathe(b, BARREL, Array.from({ length: 13 }, (_, i): Flat => { const t = i / 12; return [0.27 + 0.075 * Math.sin(Math.PI * t), 0.86 * t]; }), () => MADE.wood, b.part(), 40);
  lathe(b, BARREL, [[0.27, 0.86], [0.24, 0.862], [0.235, 0.81], [0, 0.81]], () => MADE.wood, b.part(), 40);
  const part = b.part(), n = 40, m = 12, place = (i: number, j: number): V3 => { const a = (i / n) * 2 * Math.PI, t = j / m, r = 0.62 * (1 + 0.2 * Math.sin(2 * a + 1) + 0.12 * Math.sin(5 * a)) * Math.cos((t * Math.PI) / 2) ** 0.7, x = r * Math.cos(a), z = 0.8 * r * Math.sin(a); return [HEAP[0] + x, HEAP[1] + 0.34 * Math.sin((t * Math.PI) / 2) * (0.75 + 0.6 * noise2(x * 4 + 3, z * 4, 859)), HEAP[2] + z]; };
  const c = (i: number, j: number): ReturnType<typeof corner> => { const p = place(i, j), q = place(i + 0.3, j), r = place(i, j + 0.3), u: V3 = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], v: V3 = [r[0] - p[0], r[1] - p[1], r[2] - p[2]], k = norm([v[1] * u[2] - v[2] * u[1], v[2] * u[0] - v[0] * u[2], v[0] * u[1] - v[1] * u[0]]); return corner(p, (i / n) * 9, j / 3, j > m - 2 ? [0, 1, 0] : k[1] < 0 ? mul(k, -1) : k); };
  for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) b.quad(c(i, j), c(i + 1, j), c(i + 1, j + 1), c(i, j + 1), MADE.net, part);
  for (let k = 0; k < 6; k++) { const p = place(3 + k * 6.3 + 3 * hash2(k, 1, 860), 2 + 7 * hash2(k, 2, 860)), r = 0.075; lathe(b, add(p, [0, 0.02, 0]), Array.from({ length: 9 }, (_, i): Flat => [r * Math.sin((i / 8) * Math.PI), r * (1 - Math.cos((i / 8) * Math.PI)) * 0.8 - r]), () => MADE.wood, b.part(), 14); }
}

/** Lays it all. */
export function layWorn(b: Build): void {
  stairStones(b); kerb(b); parapetStones(b); rollers(b); casts(b); left(b);
}

// ---- how it is painted

/** What the sea does to a stone's side: black and wet at the water, weed over it. */
function washed(along: number, y: number, dark: boolean, fine: number): number | undefined {
  if (y < 0.05) return of(F.crag, 0.04);
  if (y >= 0.13 + 0.24 * noise2(along * 1.4, 3, 865)) return undefined;
  return noise2(along * 7, y * 12, 866) > 0.42 ? of(F.bush, (dark ? 0.1 : 0.24) + 0.24 * fine) : of(F.crag, dark ? 0.1 : 0.2);
}
/** Short loaded strokes of the brush side by side, as on the boulder: how much lighter or darker one is. */
const brushed = (dab: number, fleck: number): number => (dab > 0.62 ? 0.27 : dab < 0.36 ? -0.27 : 0) + (fleck > 0.78 ? 0.22 : fleck < 0.2 ? -0.22 : 0);
/** How light the top of a stone, the round of its edge and its side are. */
const turned = (round: number): number => (round > 0.9 ? 0.68 : round > 0.45 ? 0.86 : round > 0.2 ? 0.46 : 0.26);
/** A fallen rock at a place: cracked and lit as the boulder is, its blocks smaller, its foot wet. */
export function fallenTone(seed: number, [x, y, z]: V3, n: V3, dark: boolean): number {
  const along = x * 0.8 + z * 0.9, wet = n[1] < 0.75 || y < 0.05 ? washed(along, y, dark, noise2(along * 17, y * 30, 862)) : undefined, sun = Math.max(0, dot(n, SUN));
  return wet ?? cragInk(cragAt((x - STATUE[0] + 0.9 * (z - STATUE[1])) * 74 + Math.round(seed) * 90, (0.5 * (x - z - STATUE[0] + STATUE[1]) - 1.2 * y) * 74, () => (dark ? 0.24 + 0.12 * n[1] : 0.36 + 0.3 * sun), { dip: 9 }));
}
/** The stone at a place: `seed` which one, `up` how far over (to 1) or under its middle, `n` the way it faces there. The same rock as the boulder's, so of more than one colour. */
export function wornTone(seed: number, up: number, [x, y, z]: V3, n: V3, dark: boolean): number {
  const own = hash2(Math.round(seed), 1, 861), ring = Math.atan2(z - STATUE[1], x - STATUE[0]) * 6.5, out = Math.hypot(x - STATUE[0], z - STATUE[1]), along = ring + 0.9 * out, over = n[1] > 0.55 ? 1.1 * out - 0.5 * ring : 1.9 * y + 0.1 * (ring - out), fine = noise2(along * 17, over * 17, 862), dab = noise2(along * 5 + 7 * own, over * 8, 863), fleck = noise2(along * 13, over * 21, 896), stroke = brushed(dab, fleck), sun = Math.max(0, dot(n, SUN)), wob = 0.1 * (noise2(along * 5, over * 5, 864) - 0.5);
  const wet = n[1] < 0.75 || y < 0.05 ? washed(along, y, dark, fine) : undefined;
  if (wet !== undefined) return wet;
  // three flat lights over the round of the edge: the top, the turn, the side
  const flat = turned(n[1] + wob);
  const lit = (dark ? 0.12 + 0.34 * flat : 0.18 + 0.5 * flat + 0.32 * Math.round((sun + wob) * 4) / 4) + 0.16 * (own - 0.5) + 0.34 * stroke - (fine > 0.86 ? 0.12 : 0) + (fine < 0.1 ? 0.06 : 0) - (n[1] < 0.5 && up < -0.62 + 0.3 * (fine - 0.5) ? 0.2 : 0);
  if (up < -0.9 && n[1] < 0.5) return of(F.crag, 0.06);
  if (noise2(along * 3.1, over * 3.1, 867) > 0.83 && Math.abs(noise2(along * 6 + 2, over * 4, 868) - 0.5) < 0.05) return of(F.crag, lit - 0.34);
  const spot = noise2(along * 2.1 + 5, over * 2.1, 869) + 0.24 * stroke, cold = noise2(along * 0.9 + 11 * own, over * 1.2, 870) + 0.4 * stroke;
  const crag = (stone: Crag['stone'], tone: number): number => cragInk({ stone, tone: Math.round(clamp01(tone) * 12) / 12 });
  // lichen in small ragged rosettes, only where the sun comes; rust as the rain leaves it, down the side
  if (!dark && n[1] > 0.2 && spot > 0.7 && noise2(along * 8, over * 8, 894) + 0.5 * (fine - 0.5) > 0.64) return crag(own > 0.5 ? 'ochre' : 'lichen', lit * (own > 0.5 ? 0.9 : 0.66));
  if (n[1] < 0.6 && Math.abs(up) > 0.5 && noise2(along * 1.8, over * 1.4, 895) > 0.62 && dab + 0.5 * fleck > 0.8) return crag('rust', lit * 0.9 + 0.05);
  if (cold > 0.64) return dark || lit < 0.5 ? crag('slate', lit * 1.3) : crag('violet', lit * 0.95 + 0.08);
  return crag('crag', lit);
}
/** Old iron, smooth and round: bands of light along it, the crown and the neck rubbed bright by ropes, rust where the rain stands. */
export function castTone(turn: number, y: number, p: V3, n: V3, dark: boolean): number {
  const c = Math.cos(turn), s = Math.sin(turn), pit = noise2(c * 9 + 20, s * 9 + y * 16, 871), wob = 0.1 * (noise2(c * 4 + 9, s * 4 + y * 5, 872) - 0.5), sun = Math.max(0, dot(n, SUN)), t = (dark ? 0.12 + 0.2 * clamp01(n[1]) : 0.2 + 0.62 * sun) + wob + (y < 0.14 ? -0.1 : 0);
  const run = noise2(turn * 3.1, 2, 873) + 0.35 * (noise2(c * 5 + p[0], s * 5 + y * 3, 874) - 0.5), rusty = (y < 0.7 && run > 0.74 + 0.12 * y) || (y >= 0.7 && y < 0.79 && run > 0.58) || pit > 0.92;
  if (rusty) return of(F.rust, clamp01(0.1 + 0.95 * t + 0.2 * (pit - 0.5)));
  const rubbed = !dark && sun > 0.72 && n[1] > 0.4 && pit > 0.25 ? 0.2 : 0;
  return of(F.iron, Math.round(clamp01(t + rubbed) * 9) / 9);
}
/** The barrel's staves and hoops, and the corks of the net. */
export function woodTone(turn: number, y: number, n: V3, dark: boolean, barrel: boolean): number {
  const sun = Math.max(0, dot(n, SUN)), t = (dark ? 0.2 : 0.3 + 0.55 * sun) + 0.08 * clamp01(n[1]);
  if (!barrel) return of(F.tan, clamp01(t + 0.1));
  if (n[1] > 0.7) return of(F.boards, y > 0.84 ? t + 0.2 : 0.14 + 0.12 * noise2(turn * 2, 1, 875));
  if ([0.09, 0.3, 0.57, 0.77].some((h) => Math.abs(y - h) < 0.026)) return noise2(turn * 5, y * 9, 876) > 0.6 ? of(F.rust, t) : of(F.iron, t + 0.05);
  const stave = (turn / (2 * Math.PI)) * 17, k = Math.floor(stave);
  if (stave - k < 0.09) return of(F.boards, 0.04);
  return of(F.boards, t + 0.16 * (hash2(k, 1, 877) - 0.5) + 0.2 * (noise2(stave * 5, y * 2.4, 878) - 0.5) - (y < 0.12 ? 0.1 : 0));
}
/** The net: its knotted meshes over the dark of the heap. */
export function netTone(u: number, v: number, n: V3, dark: boolean, p: V3): number {
  const a = (u * 2.2 + v * 2.2 + 0.7 * noise2(p[0] * 5, p[2] * 5, 879)) % 1, b = (((u * 2.2 - v * 2.2 + 0.7 * noise2(p[0] * 5 + 9, p[2] * 5, 880)) % 1) + 1) % 1, t = (dark ? 0.16 : 0.24) + 0.45 * Math.max(0, dot(n, SUN)) * (dark ? 0.3 : 1);
  return a < 0.2 || b < 0.2 ? of(F.tan, t + 0.12) : of(F.crag, 0.04 + 0.3 * t);
}
