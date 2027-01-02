import { Build, add, cross, mul, norm, sub, type Corner, type V3 } from '../paint/stage.ts';
import type { Look } from './plazaHouses.ts';
import { F } from './plazaInks.ts';

/**
 * The village's houses as shapes in metres, for every picture that shows them (the plaza, the pier): a house with walls that
 * widen upward and a roof that sags, a crooked chimney, a round thing. `plazaHouses.ts` tells their colours. And how far
 * inside the coast a place lies.
 */

export const DEG = Math.PI / 180;
export type Flat = readonly [number, number];
/** The plaza's level over the sea, where its houses stand. */
export const LEVEL = 2.2;

/** Tells how far inside the coast a place is, in metres (below 0 on the sea). Asked for every pixel, so the coast is laid out flat once. */
export function shoreOf(coast: readonly Flat[]): (x: number, z: number) => number {
  const count = coast.length, side = Float64Array.from(coast.flatMap(([a, b], i) => { const [c, d] = coast[(i + 1) % count]!; return [a, b, c - a, d - b, 1 / ((c - a) ** 2 + (d - b) ** 2 + 1e-9)]; }));
  return (x, z) => {
    let best = Infinity, inside = false;
    for (let i = 0; i < side.length; i += 5) {
      const px = x - side[i]!, pz = z - side[i + 1]!, dx = side[i + 2]!, dz = side[i + 3]!, t = Math.max(0, Math.min(1, (px * dx + pz * dz) * side[i + 4]!));
      const ox = px - dx * t, oz = pz - dz * t, far = ox * ox + oz * oz;
      if (far < best) best = far;
      if (pz < 0 !== pz < dz && px < (pz / dz) * dx) inside = !inside;
    }
    return (inside ? 1 : -1) * Math.sqrt(best);
  };
}

export const MADE = { none: 0, wall: 1, roof: 2, tower: 3, iron: 4, kerbTop: 5, kerbSide: 6, soil: 7, leaf: 8, rim: 9, brick: 10, post: 11, ball: 12 } as const;

export interface House { at: Flat; long: number; short: number; turn: number; wall: number; roof: number; flare: number; lean: Flat; eaves: number; hip: boolean; walls: readonly number[]; tiles: readonly number[]; look: Look }
export const corner = (p: V3, u: number, v: number, n: V3): Corner => ({ p, u, v, n });
/** A plain house: four walls that widen upward, a roof that sags along its ridge and curls at its eaves. Its part is its number, twice for walls and roof; `level` is how high its floor lies. */
export function house(b: Build, h: House, k: number, level = LEVEL): void {
  const u: V3 = [Math.cos(h.turn * DEG), 0, Math.sin(h.turn * DEG)], w: V3 = [-u[2], 0, u[0]], L = h.long / 2, W = h.short / 2;
  const at = (a: number, c: number, y: number, s: number): V3 => add([h.at[0] + (h.lean[0] * y) / h.wall, level + y, h.at[1] + (h.lean[1] * y) / h.wall], add(mul(u, a * s), mul(w, c * s)));
  const wide = (y: number): number => 1 + h.flare * Math.max(0, Math.min(1, y / h.wall)) ** 1.6;
  const rings: readonly (readonly [Flat, Flat, V3])[] = [[[-1, 1], [1, 1], w], [[1, -1], [-1, -1], mul(w, -1)], [[1, 1], [1, -1], u], [[-1, -1], [-1, 1], mul(u, -1)]];
  for (const [f, [from, to, n]] of rings.entries()) for (let i = 0; i < 6; i++) for (let j = -1; j < 5; j++) {
    const c = (di: number, dj: number): Corner => { const t = (i + di) / 6, y = j + dj < 0 ? -1.5 : (h.wall * (j + dj)) / 5; return corner(at((from[0] + (to[0] - from[0]) * t) * L, (from[1] + (to[1] - from[1]) * t) * W, y, wide(y)), t, y / h.wall, n); };
    b.quad(c(0, 0), c(1, 0), c(1, 1), c(0, 1), MADE.wall, k * 10 + f);
  }
  if (h.look === 'boats') for (const g of [-1, 1]) {
    // the leaves of the big door, swung open
    const hinge = at(L, 0.7 * W * g, 0.05, 1), out3 = mul(norm(add(mul(u, 0.7), mul(w, g))), 1.7), up: V3 = [0, 2.7, 0], n = norm(cross(out3, up));
    b.quad(corner(hinge, 0, 0, n), corner(add(hinge, out3), 1, 0, n), corner(add(add(hinge, out3), up), 1, 1, n), corner(add(hinge, up), 0, 1, n), MADE.leaf, k * 10 + (g > 0 ? 8 : 9));
  }
  const EX = 1 + h.eaves / L, EY = 1 + h.eaves / W, ridge = h.hip ? Math.max(0.12, 1 - (1.05 * W) / L) : EX;
  const roofAt = (s: number, a: number, q: number): V3 => {
    const sg = s % 2 ? -1 : 1, al = s < 2 ? a * (EX * (1 - q) + ridge * q) : sg * (EX * (1 - q) + ridge * q), be = s < 2 ? sg * EY * (1 - q) : a * EY * (1 - q);
    const y = h.wall - 0.35 + (h.roof + 0.35) * q ** 1.22 - 0.18 * h.roof * (1 - Math.min(1, (al * al) / (EX * EX))) * q + 0.4 * Math.abs(al / EX) ** 6 * (1 - q);
    return at(al * L, be * W, y, 1 + h.flare);
  };
  for (let s = 0; s < (h.hip ? 4 : 2); s++) for (let i = 0; i < 14; i++) for (let j = 0; j < 6; j++) {
    const n0 = norm(cross(sub(roofAt(s, 0.2, 0.5), roofAt(s, -0.2, 0.5)), sub(roofAt(s, 0, 0.7), roofAt(s, 0, 0.3)))), n = n0[1] < 0 ? mul(n0, -1) : n0;
    const c = (di: number, dj: number): Corner => corner(roofAt(s, -1 + (2 * (i + di)) / 14, (j + dj) / 6), (i + di) / 14, (j + dj) / 6, n);
    b.quad(c(0, 0), c(1, 0), c(1, 1), c(0, 1), MADE.roof, k * 10 + 4 + s);
    if (j === 0) { const lip = (q: Corner): Corner => ({ ...q, p: add(q.p, [0, -0.24, 0]), v: -0.1 }); b.quad(lip(c(0, 0)), lip(c(1, 0)), c(1, 0), c(0, 0), MADE.roof, k * 10 + 4 + s); }
  }
  if (!h.hip) for (const g of [-1, 1]) for (let i = 0; i < 10; i++) {
    const c = (t: number, top: boolean): Corner => { const y = top ? h.wall - 0.1 + (h.roof - 0.2) * (1 - Math.abs(t)) ** 1.22 : h.wall; return corner(at(g * L, t * W, y, 1 + h.flare), (1 - g * t) / 2, y / h.wall, mul(u, g)); };
    b.quad(c(-1 + i / 5, false), c(-1 + (i + 1) / 5, false), c(-1 + (i + 1) / 5, true), c(-1 + i / 5, true), MADE.wall, k * 10 + (g > 0 ? 2 : 3));
  }
}

/** A round thing turned on its own upright: rings of [half width, height]. `u` is the turn in radians, `v` the height. */
export function lathe(b: Build, foot: V3, rings: readonly Flat[], made: (i: number) => number, part: number, sides: number): void {
  for (let i = 1; i < rings.length; i++) for (let k = 0; k < sides; k++) {
    const [r0, y0] = rings[i - 1]!, [r1, y1] = rings[i]!, c = (j: number, r: number, y: number): Corner => {
      const a = (j / sides) * Math.PI * 2;
      return corner(add(foot, [r * Math.cos(a), y, r * Math.sin(a)]), a, y, norm([(y1 - y0) * Math.cos(a), r0 - r1, (y1 - y0) * Math.sin(a)]));
    };
    b.quad(c(k, r0, y0), c(k + 1, r0, y0), c(k + 1, r1, y1), c(k, r1, y1), made(i), part);
  }
}
/** A crooked chimney of brick, each few courses set a little off the last, a slab and a pot on top. */
export function chimney(b: Build, at: V3, s: number, part: number): void {
  let y = 0;
  for (let i = 0; i < 4; i++) { const o = 0.09 * s * (i + 1) * (i % 2 ? 0.8 : 1.1), high = 0.36 * s; b.box(add(at, [o, y + high / 2, o * 0.4]), [0.42 * s, 0, 0.1], [0, high / 2, 0], [-0.1, 0, 0.36 * s], MADE.brick, part); y += high; }
  b.box(add(at, [0.36 * s, y + 0.07 * s, 0.14 * s]), [0.54 * s, 0, 0.1], [0, 0.08 * s, 0], [-0.1, 0, 0.48 * s], MADE.rim, part + 1);
  b.pole([add(at, [0.36 * s, y + 0.1 * s, 0.14 * s]), add(at, [0.4 * s, y + 0.62 * s, 0.14 * s])], (t) => (0.24 - 0.05 * t) * s, MADE.brick, part + 2, 10);
}
/** How far along a roof a place is, in metres from the slope's middle line on a hipped roof (its sheets run straight up, the hips cut them) and from its end on a gabled one. */
export function roofAlong(h: House, s: number, u: number, v: number): number {
  if (!h.hip) return u * h.long;
  const L = h.long / 2, W = h.short / 2, ridge = Math.max(0.12, 1 - (1.05 * W) / L);
  return 40 + (u * 2 - 1) * (s < 2 ? L * ((1 + h.eaves / L) * (1 - Math.max(0, v)) + ridge * v) : W * (1 + h.eaves / W) * (1 - Math.max(0, v)));
}
/** A place on a house's ridge, `a` metres from its middle, `down` metres under the ridge's top line: where a chimney has its foot, well inside the roof. */
export function onRidge(h: House, a: number, down: number, level = LEVEL): V3 {
  const y = h.wall + 0.82 * h.roof, k = y / h.wall, t = h.turn * DEG;
  return [h.at[0] + h.lean[0] * k + Math.cos(t) * a, level + y - down, h.at[1] + h.lean[1] * k + Math.sin(t) * a];
}

/** The village's houses, each where it stands on the island. */
export const HOUSES: readonly House[] = [
  // the lighthouse's side building, the cinema, the red shed, the old boat shed
  { at: [9, -5.6], long: 15.8, short: 6.8, turn: -14, wall: 4.3, roof: 3.7, flare: 0.19, lean: [0.55, -0.9], eaves: 0.9, hip: true, walls: F.lime, tiles: F.tin, look: 'tin' },
  { at: [31.4, -12.4], long: 13, short: 7.8, turn: -76, wall: 4.5, roof: 4.9, flare: 0.2, lean: [0.5, -0.3], eaves: 1, hip: false, walls: F.tan, tiles: F.tile, look: 'cinema' },
  { at: [-8, -21.7], long: 14, short: 6, turn: 71, wall: 3.4, roof: 3.2, flare: 0.15, lean: [-0.7, 0.2], eaves: 0.75, hip: false, walls: F.tan, tiles: F.tile, look: 'shed' },
  { at: [5.6, -36.7], long: 10, short: 5.4, turn: 80, wall: 3.5, roof: 3.6, flare: 0.22, lean: [1, 0.45], eaves: 0.8, hip: false, walls: F.boards, tiles: F.boards, look: 'boats' },
  { at: [55.7, -34.3], long: 4, short: 3.5, turn: 0, wall: 2.6, roof: 1.3, flare: 0.1, lean: [0.2, 0], eaves: 0.4, hip: false, walls: F.boards, tiles: F.boards, look: 'plain' },
  // the warden's house, drawn where the road leads to it
  { at: [-102, 16], long: 28.2, short: 8.8, turn: -25, wall: 3.6, roof: 4, flare: 0.05, lean: [0, 0], eaves: 0.6, hip: false, walls: F.lime, tiles: F.tin, look: 'warden' },
];
