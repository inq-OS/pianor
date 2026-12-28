import { hash2, noise2 } from '../paint/noise.ts';
import { add, Build, cross, mul, norm, sub, type Corner, type V3 } from '../paint/stage.ts';
import { bent, landHeight, onLand, SLIP, SPOT, type Flat } from './mapTopGround.ts';

/**
 * What stands on the island map, built in map metres (`mapTopGround.ts`): crooked and drawn far larger than life, as the
 * 1991 maps draw their towns. Only shapes: which thing is seen where. The colours are `mapTopTones.ts`.
 */

export const MADE = {
  none: 0, land: 1, plaster: 2, ochre: 3, boards: 4, sauna: 5, tin: 6, redTin: 7, plank: 8, drum: 9, rim: 10, iron: 11, glass: 12, dome: 13, brick: 14, post: 15,
  thatch: 16, deck: 17, pier: 18, pierSide: 19, carved: 20, pan: 21, bed: 22, hull: 23, hollow: 24, cloth: 25, slab: 26, log: 27, ash: 28, hutWall: 29, pot: 30, sign: 31, plaque: 32, walk: 33, leg: 34, rail: 35,
} as const;

const DEG = Math.PI / 180;
const corner = (p: V3, u: number, v: number, n: V3): Corner => ({ p, u, v, n });

interface House { at: Flat; long: number; short: number; turn: number; wall: number; roof: number; flare: number; lean: Flat; made: number; tiles: number; seed: number }
/** Half sizes in metres; `turn` from the east. The tall roofs, the flared walls and the lean are the maps' own. */
export const HOUSES: readonly House[] = [
  { at: [36.2, 17], long: 18, short: 8.8, turn: -30, wall: 10, roof: 11, flare: 0.1, lean: [-0.4, 1.4], made: MADE.plaster, tiles: MADE.tin, seed: 1 },
  { at: [73, -1], long: 12, short: 9, turn: -68, wall: 10.5, roof: 11, flare: 0.12, lean: [0.8, -1.8], made: MADE.plaster, tiles: MADE.tin, seed: 2 },
  { at: [-6, -26], long: 14, short: 8, turn: 79, wall: 9, roof: 11, flare: 0.1, lean: [-0.8, 0.8], made: MADE.ochre, tiles: MADE.redTin, seed: 3 },
  { at: [15.5, -43], long: 12, short: 7, turn: 80, wall: 8, roof: 9.5, flare: 0.14, lean: [1, -1.4], made: MADE.boards, tiles: MADE.plank, seed: 4 },
  { at: [-33, 104], long: 8, short: 6.6, turn: -17, wall: 9, roof: 9, flare: 0.14, lean: [-0.6, 1.2], made: MADE.sauna, tiles: MADE.tin, seed: 5 },
  { at: [-184, 67], long: 24, short: 9.5, turn: -4, wall: 10.4, roof: 11.8, flare: 0.05, lean: [0, 0.6], made: MADE.plaster, tiles: MADE.tin, seed: 6 },
];

/** Walls that widen upward, a roof that sags along its ridge and turns up at its corners. Parts: 0 to 3 the walls (3 the gable toward the viewer), 4 and 5 the roof. */
function house(b: Build, h: House, k: number): void {
  const u: V3 = [Math.cos(h.turn * DEG), 0, Math.sin(h.turn * DEG)], w: V3 = [-u[2], 0, u[0]], L = h.long, W = h.short, foot = landHeight(h.at[0], h.at[1]);
  const at = (a: number, c: number, y: number, s: number): V3 => add([h.at[0] + (h.lean[0] * y) / h.wall, foot + y, h.at[1] + (h.lean[1] * y) / h.wall], add(mul(u, a * s), mul(w, c * s)));
  const wide = (y: number): number => 1 + h.flare * Math.max(0, Math.min(1, y / h.wall)) ** 1.6;
  const rings: readonly (readonly [Flat, Flat, V3, number])[] = [[[-1, 1], [1, 1], w, L], [[1, -1], [-1, -1], mul(w, -1), L], [[1, 1], [1, -1], u, W], [[-1, -1], [-1, 1], mul(u, -1), W]];
  for (const [f, [from, to, n, half]] of rings.entries()) for (let j = -1; j < 4; j++) {
    const c = (t: number, dj: number): Corner => { const y = j + dj < 0 ? -7 : (h.wall * (j + dj)) / 4; return corner(at((from[0] + (to[0] - from[0]) * t) * L, (from[1] + (to[1] - from[1]) * t) * W, y, wide(y)), (t * 2 - 1) * half, y, n); };
    b.quad(c(0, 0), c(1, 0), c(1, 1), c(0, 1), h.made, k * 10 + f);
  }
  const over = 1.5, EX = 1 + (over * 0.8) / L, EY = 1 + over / W;
  const roofAt = (s: number, a: number, q: number): V3 => {
    const sg = s ? -1 : 1, al = a * EX, y = h.wall - 0.9 + (h.roof + 0.9) * q ** 1.2 - 0.15 * h.roof * (1 - Math.min(1, a * a)) * q + 0.9 * Math.abs(a) ** 6 * (1 - q);
    return at(al * L, sg * EY * (1 - q) * W, y, 1 + h.flare);
  };
  for (let s = 0; s < 2; s++) {
    const n0 = norm(cross(sub(roofAt(s, 0.2, 0.5), roofAt(s, -0.2, 0.5)), sub(roofAt(s, 0, 0.7), roofAt(s, 0, 0.3)))), n = n0[1] < 0 ? mul(n0, -1) : n0;
    for (let i = 0; i < 12; i++) for (let j = 0; j < 5; j++) {
      const c = (di: number, dj: number): Corner => corner(roofAt(s, -1 + (i + di) / 6, (j + dj) / 5), (-1 + (i + di) / 6) * L, (j + dj) / 5, n);
      b.quad(c(0, 0), c(1, 0), c(1, 1), c(0, 1), h.tiles, k * 10 + 4 + s);
      if (j === 0) { const lip = (q: Corner): Corner => ({ ...q, p: add(q.p, [0, -0.8, 0]), v: -0.1 }); b.quad(lip(c(0, 0)), lip(c(1, 0)), c(1, 0), c(0, 0), h.tiles, k * 10 + 4 + s); }
    }
  }
  for (const g of [-1, 1]) for (let i = 0; i < 8; i++) {
    const c = (t: number, top: boolean): Corner => { const y = top ? h.wall - 0.3 + (h.roof - 0.5) * (1 - Math.abs(t)) ** 1.2 : h.wall; return corner(at(g * L, t * W, y, 1 + h.flare), -g * t * W, y, mul(u, g)); };
    b.quad(c(-1 + i / 4, false), c(-1 + (i + 1) / 4, false), c(-1 + (i + 1) / 4, true), c(-1 + i / 4, true), h.made, k * 10 + (g > 0 ? 2 : 3));
  }
}
/** A crooked chimney on a house's ridge, `along` metres from its middle. */
function chimney(b: Build, k: number, along: number, s: number, part: number): void {
  const h = HOUSES[k]!, u: V3 = [Math.cos(h.turn * DEG), 0, Math.sin(h.turn * DEG)], y = h.wall + 0.82 * h.roof, lean = y / h.wall;
  const at: V3 = [h.at[0] + h.lean[0] * lean + u[0] * along, landHeight(h.at[0], h.at[1]) + y - 2.6, h.at[1] + h.lean[1] * lean + u[2] * along];
  for (let i = 0; i < 3; i++) b.box(add(at, [0.25 * s * i * (i % 2 ? 1 : 0.4), (1 + 1.9 * i) * s, 0.2 * s * i]), [1.25 * s, 0, 0], [0, s, 0], [0, 0, 1.25 * s], MADE.brick, part);
  b.box(add(at, [0.3 * s, 5.8 * s, 0.3 * s]), [1.55 * s, 0, 0], [0, 0.45 * s, 0], [0, 0, 1.55 * s], MADE.pot, part + 1);
}

/** A round thing turned on its own upright: rings of [half width, height]. `u` is the turn in radians, `v` the height. */
function lathe(b: Build, foot: V3, rings: readonly Flat[], made: number | ((i: number) => number), part: number, sides: number): void {
  for (let i = 1; i < rings.length; i++) for (let k = 0; k < sides; k++) {
    const [r0, y0] = rings[i - 1]!, [r1, y1] = rings[i]!, c = (j: number, r: number, y: number): Corner => {
      const a = (j / sides) * Math.PI * 2;
      return corner(add(foot, [r * Math.cos(a), y, r * Math.sin(a)]), a, y, norm([(y1 - y0) * Math.cos(a), r0 - r1, (y1 - y0) * Math.sin(a)]));
    };
    b.quad(c(k, r0, y0), c(k + 1, r0, y0), c(k + 1, r1, y1), c(k, r1, y1), typeof made === 'number' ? made : made(i), part);
  }
}

/** The lighthouse, twice its size: the fat stone drum, the red iron tower on it, the lantern under its dome. Heights in the lighthouse's own metres, times `TALL`. */
export const TALL = 2.1;
export const drumHalf = (y: number): number => 5.9 + 1.7 * (1 - y / 15.7) ** 1.7;
function tower(b: Build): void {
  const foot = onLand(SPOT.light), s = (r: readonly Flat[]): Flat[] => r.map(([a, y]) => [a * TALL, y * TALL]);
  lathe(b, foot, s([[8.6, -4], ...Array.from({ length: 13 }, (_, i): Flat => [drumHalf((15.7 * i) / 12), (15.7 * i) / 12])]), MADE.drum, 900, 48);
  lathe(b, foot, s([[5.9, 15.5], [6.9, 16], [7, 16.8], [0, 16.9]]), MADE.rim, 901, 48);
  lathe(b, foot, s([[2.7, 16.7], [2.1, 18.4], [1.8, 23], [2, 26], [3.5, 28], [3.6, 28.8], [0, 28.8]]), MADE.iron, 902, 28);
  lathe(b, foot, s([[2.2, 28.8], [2.2, 32.6]]), MADE.glass, 903, 24);
  lathe(b, foot, s([[2.9, 32.4], [2.6, 33.3], [1.8, 34.7], [0.6, 35.6], [0.35, 36.4], [0.6, 36.9], [0, 37.6]]), MADE.dome, 904, 24);
}

/** A pine is a sprite; its foot stands here. */
function signpost(b: Build): void {
  const o = onLand([SPOT.crossroads[0] - 1, SPOT.crossroads[1] - 7]);
  b.pole([o, add(o, [0.4, 10, 0.4]), add(o, [0.2, 18, 1])], () => 1.25, MADE.post, 920, 8);
  // three crooked boards; the ends point down the ways
  for (const [n, [y, turn, long]] of ([[15.4, 118, 5.8], [11.6, 292, 5.6], [7.8, 62, 4.8]] as const).entries()) {
    const d: V3 = [Math.cos(turn * DEG), [0.3, 0.16, -0.24][n]!, Math.sin(turn * DEG)], c = add(add(o, [-0.9, y, 0.8]), mul(d, long * 0.7));
    b.box(c, mul(norm(cross(d, [0, 1, 0])), 0.4), [0, 1.7, 0], mul(d, long), MADE.sign, 921 + n);
    // the board's pointed end
    b.box(add(c, mul(d, long + 0.8)), mul(norm(cross(d, [0, 1, 0])), 0.4), [0, 0.8, 0], mul(d, 1), MADE.sign, 921 + n);
  }
}
function well(b: Build): void {
  const o = onLand(SPOT.well);
  lathe(b, o, [[5.2, -1], [5, 3.8], [4, 4], [3.8, 2.4], [0, 2.4]], (i) => (i > 3 ? MADE.hollow : MADE.slab), 930, 24);
  for (const g of [-1, 1]) b.pole([add(o, [0.6 * g, 0, 4.3 * g]), add(o, [0.8 * g, 11.5, 4.6 * g])], () => 0.7, MADE.post, 931, 6);
  lathe(b, add(o, [0, 10.6, 0]), [[7.4, 0], [4, 3], [0, 6.6]], MADE.redTin, 933, 6);
}
const FLAGPOLE = 945, FLAG = 946, CROSS = 9421;
/** These thin things cast no shade: a line or a crumb of it on the grass reads as a crack. */
export const SHADELESS: ReadonlySet<number> = new Set([FLAGPOLE, FLAG, CROSS]);
function memorial(b: Build): void {
  const o = onLand(SPOT.memorial);
  b.box(add(o, [0, 0.8, 0]), [7.4, 0, -3], [0, 1.4, 0], [2.7, 0, 6.6], MADE.slab, 940);
  for (let i = 0; i < 3; i++) { const a = 0.5 + i * 2.09; b.pole([add(o, [4.6 * Math.cos(a), 1, 4.6 * Math.sin(a)]), add(o, [0, 15, 0])], (t) => 0.8 - 0.2 * t, MADE.log, 941 + i, 6); }
  // shore stones heaped round the dark plaques, and the cross the poles carry
  for (let i = 0; i < 11; i++) { const a = i * 0.571, s = 1.3 + 0.9 * hash2(i, 1, 623); lathe(b, add(o, [5 * Math.cos(a), 2, 5 * Math.sin(a)]), [[s, -0.5], [s * 0.9, s * 0.8], [s * 0.4, s * 1.3], [0, s * 1.3]], MADE.slab, 9400 + i, 7); }
  for (const z of [-1.8, 1.8]) b.box(add(o, [-4.6, 3.6, z]), [0.4, 0, 0], [0, 1.5, 0], [0, 0, 1.4], MADE.plaque, 9420);
  b.box(add(o, [-0.6, 16.8, 0]), [0.5, 0, 0], [0, 4, 0], [0, 0, 0.75], MADE.sign, CROSS);
  b.box(add(o, [-0.6, 18, 0]), [0.5, 0, 0], [0, 0.75, 0], [0, 0.2, 2.7], MADE.sign, CROSS);
  const f = add(o, [8, 0, 10]);
  b.pole([f, add(f, [0, 25, 0])], () => 0.55, MADE.slab, FLAGPOLE, 6);
  const flag = (t: number, y: number): Corner => corner(add(f, [1.2 * Math.sin(t * 5), y - 1.6 * t, -0.5 - 9 * t]), t, 0, [-1, 0, 0]);
  for (let i = 0; i < 6; i++) for (let j = 0; j < 3; j++) b.quad({ ...flag(i / 6, 24.4 - 1.9 * j), v: j }, { ...flag((i + 1) / 6, 24.4 - 1.9 * j), v: j }, { ...flag((i + 1) / 6, 22.5 - 1.9 * j), v: j + 1 }, { ...flag(i / 6, 22.5 - 1.9 * j), v: j + 1 }, MADE.cloth, FLAG);
}
/** The hut on its boulder, its deck and its thatch; the boulder is a sprite. */
export const DOCKS = { deck: 15, half: 11.6 } as const;
function docks(b: Build): void {
  const o: V3 = [SPOT.docks[0], 0, SPOT.docks[1]], { deck, half } = DOCKS;
  lathe(b, o, [[half - 3, deck - 3], [half, deck - 1.3], [half + 0.2, deck], [0, deck + 0.1]], (i) => (i === 3 ? MADE.deck : MADE.leg), 950, 28);
  // the hut's wall of boards, set back under the eaves, and the posts that carry them; a rail between the posts
  lathe(b, add(o, [0, deck, 0]), [[7.2, 0], [7.2, 11]], MADE.hutWall, 952, 26);
  for (let i = 0; i < 9; i++) {
    const at = (k: number, y: number): V3 => { const a = k * 0.698 + 0.42; return add(o, [(half - 0.9) * Math.cos(a), deck + y, (half - 0.9) * Math.sin(a)]); };
    b.pole([at(i, 0), at(i, 11.4)], () => 0.85, MADE.leg, 953, 6);
    if (i !== 5) b.pole([at(i, 3.6), at(i + 1, 3.4)], () => 0.5, MADE.leg, 954, 5);
  }
  lathe(b, add(o, [0, deck + 10.2, 0]), [[14, 0], [12.6, 2.6], [8.6, 6.6], [4.4, 11], [1.5, 14.6], [1.1, 15.4], [1.3, 17], [0, 17.8]], MADE.thatch, 960, 30);
  lathe(b, add(o, [0, deck + 10.2, 0]), [[13.9, 0.1], [8, 2.6], [0, 4]], MADE.hollow, 961, 24);
  boardwalk(b);
  boat(b, [-124, 0, 172], 1.66, 1.75);
}
/** Where the boardwalk goes: off the beach, before the boulder and round it to a landing on its far side; it never touches the stone. */
const WALK: readonly V3[] = [[SPOT.jetty[0], 3.6, SPOT.jetty[1]], [-127, 5, 128], [-130.5, 6, 135], [-131.5, 6, 145], [-131, 6, 158]];
/** Old boards of unlike length on two beams, one gone, some sprung; legs that bend, each its own way; and a steep stair from the landing up to the hut. */
function boardwalk(b: Build): void {
  let n = 0;
  for (let i = 1; i < WALK.length; i++) {
    const from = WALK[i - 1]!, to = WALK[i]!, d = norm(sub(to, from)), s = norm(cross(d, [0, 1, 0])), long = Math.hypot(...sub(to, from));
    for (const g of [-1, 1]) b.pole([add(add(from, mul(s, 2.4 * g)), [0, -1, 0]), add(add(to, mul(s, 2.4 * g)), [0, -1, 0])], () => 0.6, MADE.leg, 970, 5);
    for (let at = 1.2; at < long; at += 2.7, n++) {
      if (n === 6) continue;
      const h = (k: number): number => hash2(n, k, 620) - 0.5, wide = i === 4 && at > 6 ? 5.4 : 4, turn = norm(add(d, mul(s, 0.07 * h(1))));
      const c = add(add(from, mul(d, at)), add(mul(s, 0.9 * h(2)), [0, 0.2 * h(3), 0]));
      b.box(c, add(mul(norm(cross(turn, [0, 1, 0])), wide * (1 + 0.3 * h(4))), [0, 0.2 * h(5), 0]), [0, 0.4, 0], mul(turn, 1.12), MADE.walk, 20000);
    }
    for (const g of [-1, 1]) for (const t of i === 4 ? [0.1, 0.96] : [0.5]) {
      const foot = add(add(from, mul(d, long * t)), mul(s, 4.2 * g)), k = hash2(i, g + 5, 625), tall = foot[1] + 1 + 3 * k;
      b.pole([[foot[0] - 1.4 * g * k, -3, foot[2] + 1.2 * k], [foot[0] + 0.5 * g, tall * 0.45, foot[2]], [foot[0], tall, foot[2] + 0.5 * (k - 0.5)]], (q) => 1.05 - 0.25 * q, MADE.leg, 973, 7);
    }
  }
  // the stair along the boulder's face, its two cheeks and its treads
  const low: V3 = [-126, 6.2, 156], high: V3 = [-124.6, DOCKS.deck, 145], rise = sub(high, low);
  for (const g of [-1, 1]) b.pole([add(low, [2.8 * g, -0.6, 0]), add(high, [2.8 * g, -0.6, 0])], () => 0.5, MADE.leg, 977, 5);
  for (let i = 0; i < 7; i++) b.box(add(low, mul(rise, (i + 0.5) / 7)), [3, 0.2 * (hash2(i, 1, 626) - 0.5), 0], [0, 0.32, 0], [0, 0, 0.7], MADE.walk, 20001);
  // what the fisherman keeps on the landing: a barrel
  lathe(b, [-133.6, 6.4, 155.6], [[1.4, 0], [1.75, 1.6], [1.4, 3.2], [0, 3.2]], MADE.leg, 978, 10);
}
/** The slip the boats are drawn up on: two rails on crooked sleepers from the shack's gable into the water. */
function slip(b: Build): void {
  const at = (t: number, up: number): V3 => { const k = Math.min(SLIP.length - 2, Math.floor(t)), f = t - k, x = SLIP[k]![0] * (1 - f) + SLIP[k + 1]![0] * f, z = SLIP[k]![1] * (1 - f) + SLIP[k + 1]![1] * f; return [x, Math.max(landHeight(x, z), 13 * (1 - t / 3.7)) + up, z]; };
  const end = SLIP.length - 1.02, side = (t: number): V3 => { const p = at(Math.max(0, t - 0.2), 0), q = at(Math.min(end, t + 0.2), 0); return norm([q[2] - p[2], 0, p[0] - q[0]]); };
  for (let i = 0; i < 9; i++) { const t = 0.05 + (i / 9) * (end - 0.05), s = side(t), own = 4.8 * (1 + 0.3 * (hash2(i, 1, 627) - 0.5)); b.pole([add(at(t, 0.7), mul(s, -own)), add(at(t, 0.7), mul(s, own))], () => 0.8, MADE.walk, 20200, 5); }
  for (const g of [-1, 1]) b.pole(Array.from({ length: 13 }, (_, i): V3 => { const t = (i / 12) * end; return add(at(t, 1.7), mul(side(t), 2.7 * g)); }), () => 0.75, MADE.rail, 20220, 5);
}
function boat(b: Build, o: V3, yaw: number, k: number): void {
  const f: V3 = [Math.cos(yaw), 0, Math.sin(yaw)], r: V3 = [-f[2], 0, f[0]];
  const at = (t: number, g: number, y: number): V3 => add(add(o, mul(f, 5 * t * k)), add(mul(r, 1.9 * Math.max(0, 1 - t * t) ** 0.6 * g * k), [0, (y + 0.7 * t * t) * k, 0]));
  for (let i = 0; i < 12; i++) {
    const t = -1 + i / 6, s = -1 + (i + 1) / 6;
    for (const g of [-1, 1]) { const n = mul(r, g); b.quad(corner(at(t, g * 0.7, -0.2), t, 0, n), corner(at(s, g * 0.7, -0.2), s, 0, n), corner(at(s, g, 1.6), s, 1, n), corner(at(t, g, 1.6), t, 1, n), MADE.hull, 975); }
    const n: V3 = [0, 1, 0]; b.quad(corner(at(t, -0.9, 1.3), t, -1, n), corner(at(s, -0.9, 1.3), s, -1, n), corner(at(s, 0.9, 1.3), s, 1, n), corner(at(t, 0.9, 1.3), t, 1, n), MADE.hollow, 976);
  }
}

/** The stone pier's course from the village shore, curling out to the statue. */
const PIER_FROM: Flat = [80, -70.6];
export const PIER = { half: 3.3, high: 4.4 } as const;
export const pierLine: readonly Flat[] = (() => {
  const [ax, az] = PIER_FROM, [ox, oz] = SPOT.statue, w: Flat = [ox - ax, oz - az], long = Math.hypot(...w), n: Flat = [w[1] / long, -w[0] / long];
  const c: Flat[] = [[ax, az + 10], ...([[0.16, 7], [0.42, 20], [0.74, 24], [0.98, 15]] as const).map(([t, off]): Flat => [ax + w[0] * t + n[0] * off, az + w[1] * t + n[1] * off]), [ox + n[0] * 5, oz + n[1] * 5]];
  const p = (i: number): Flat => c[Math.max(0, Math.min(c.length - 1, i))]!, out: Flat[] = [];
  for (let i = 0; i + 1 < c.length; i++) for (let j = 0; j < 8; j++) {
    const t = j / 8, of = (e: 0 | 1): number => { const A = p(i - 1)[e], B = p(i)[e], C = p(i + 1)[e], D = p(i + 2)[e]; return (B * 2 + (C - A) * t + (A * 2 - B * 5 + C * 4 - D) * t * t + (B * 3 - A - C * 3 + D) * t ** 3) / 2; };
    out.push([of(0), of(1)]);
  }
  out.push(c[c.length - 1]!);
  return out;
})();
function pier(b: Build): void {
  let along = 0;
  const { half, high } = PIER, side = (i: number): V3 => { const p = pierLine[Math.max(0, i - 1)]!, q = pierLine[Math.min(pierLine.length - 1, i + 1)]!; return norm([p[1] - q[1], 0, q[0] - p[0]]); };
  for (let i = 0; i + 1 < pierLine.length; i++) {
    const [ax, az] = pierLine[i]!, [bx, bz] = pierLine[i + 1]!, long = Math.hypot(bx - ax, bz - az), wide = (k: number): number => half * (1 + 0.12 * (noise2(k * 0.8, 3, 621) - 0.5));
    const at = (k: number, g: number, y: number): V3 => add([k === i ? ax : bx, y, k === i ? az : bz], mul(side(k), g * wide(k)));
    const c = (k: number, g: number, y: number, v: number, n: V3): Corner => corner(at(k, g, y), along + (k === i ? 0 : long), v, n);
    b.quad(c(i, -1, high, -1, [0, 1, 0]), c(i + 1, -1, high, -1, [0, 1, 0]), c(i + 1, 1, high, 1, [0, 1, 0]), c(i, 1, high, 1, [0, 1, 0]), MADE.pier, 980);
    for (const g of [-1, 1]) { const n = mul(side(i), g); b.quad(c(i, g, high, high, n), c(i + 1, g, high, high, n), c(i + 1, g * 1.1, -1, -1, n), c(i, g * 1.1, -1, -1, n), MADE.pierSide, 981); }
    along += long;
  }
}
/** She who holds the pan, on her boulder (a sprite): her robe, her raised arms, the wide pan. Her height is the pier scene's times one and a half. */
function statue(b: Build): void {
  const o: V3 = [SPOT.statue[0], 0, SPOT.statue[1]], k = 1.12, r: V3 = [0.34, 0, -0.94];
  lathe(b, add(o, [0, 7 * k, 0]), ([[4, -1], [3, 3], [1.9, 7.4], [1.8, 9], [2.3, 11], [1, 12.8], [0.8, 13.2]] as const).map(([a, y]): Flat => [a * k, y * k]), MADE.carved, 990, 16);
  lathe(b, add(o, [0, 20.3 * k, 0]), ([[0.5, 0], [1.4, 0.9], [1.5, 1.9], [0.7, 2.9], [0, 3]] as const).map(([a, y]): Flat => [a * k, y * k]), MADE.carved, 991, 12);
  for (const g of [-1, 1]) {
    const p = (side: number, y: number): V3 => add(add(o, mul(r, side * g * k)), [0, y * k, 0]);
    b.pole([p(1.7, 17.8), p(3.8, 20.2), p(3.4, 25.4)], (t) => (0.95 - 0.3 * t) * k, MADE.carved, 992, 8);
  }
  lathe(b, add(o, [0, 25 * k, 0]), ([[1.6, 0], [5.4, 1.3], [6.2, 2.5], [5.4, 2.4], [0, 1.8]] as const).map(([a, y]): Flat => [a * k, y * k]), (i) => (i > 3 ? MADE.ash : MADE.pan), 995, 24);
}
/** The ring of stones by the shore, its logs round it; the fire is out by day. */
function firePlace(b: Build): void {
  const o = onLand(SPOT.fire);
  lathe(b, o, [[6, 0.2], [2.8, 1.1], [0, 1.8]], MADE.ash, 1000, 14);
  for (let i = 0; i < 9; i++) { const a = i * 0.698, s = 2.1 + 0.9 * hash2(i, 1, 622); lathe(b, add(o, [7.4 * Math.cos(a), 0, 7.4 * Math.sin(a)]), [[s, -0.5], [s * 0.9, s * 0.8], [s * 0.4, s * 1.3], [0, s * 1.3]], MADE.slab, 1001 + i, 7); }
  for (const [n, a] of [0.4, 2.3, 4.5].entries()) {
    const [x, , z] = add(o, [15 * Math.cos(a), 0, 15 * Math.sin(a)]), t: V3 = [-Math.sin(a) * 5.4, 0, Math.cos(a) * 5.4], foot = onLand([x, z], 1.4), g = (s: number): V3 => add(foot, mul(t, s));
    b.pole([g(-1), g(0), g(1)], (q) => 1.5 - 0.3 * q, MADE.log, 1015 + n, 8);
  }
}
function plaza(b: Build): void {
  const o = onLand(SPOT.plaza);
  lathe(b, o, [[4.4, -0.5], [4.4, 1.9], [3.4, 2], [3.3, 1.2], [0, 1.6]], (i) => (i > 3 ? MADE.bed : MADE.slab), 1030, 20);
  for (let i = 0; i < 8; i++) { const a = i * 0.785 + 0.3, p = onLand([SPOT.plaza[0] + 16.4 * Math.cos(a), SPOT.plaza[1] + 12.8 * Math.sin(a)]); lathe(b, p, [[1.2, -1], [1.1, 4.4], [1.5, 4.6], [1.5, 5.4], [0, 6.6]], MADE.slab, 1031 + i, 8); }
}

/** The land itself as a net of two metres; `u`, `v` are its place. */
function land(b: Build): void {
  const step = 2, e = 1.4, cache = new Map<number, Corner>();
  const node = (i: number, j: number): Corner => {
    const key = i * 4096 + j, had = cache.get(key);
    if (had) return had;
    const x = -230 + i * step, z = -184 + j * step, made = corner([x, landHeight(x, z), z], x, z, norm([landHeight(x - e, z) - landHeight(x + e, z), 2 * e, landHeight(x, z - e) - landHeight(x, z + e)]));
    cache.set(key, made);
    return made;
  };
  for (let i = 0; i < 254; i++) for (let j = 0; j < 172; j++) {
    const a = node(i, j), c = node(i + 1, j), d = node(i + 1, j + 1), f = node(i, j + 1);
    if (Math.max(a.p[1], c.p[1], d.p[1], f.p[1]) > 0) b.quad(a, c, d, f, MADE.land, 1);
  }
}

/** Everything that stands on the land, and the land by itself. */
export function mapTopBuild(): { things: Build; land: Build } {
  const things = new Build(), ground = new Build();
  things.bend = bent;
  ground.bend = bent;
  land(ground);
  HOUSES.forEach((h, k) => house(things, h, k + 1));
  tower(things);
  for (const [k, along, s] of [[0, -9, 1], [0, 10, 0.9], [1, 4, 0.95], [4, 3, 0.8], [5, 5, 1], [5, 16, 0.95]] as const) chimney(things, k, along, s, 800 + k * 10 + Math.round(along + 20) % 7);
  for (const f of [signpost, well, memorial, docks, pier, statue, firePlace, plaza, slip]) f(things);
  return { things, land: ground };
}
