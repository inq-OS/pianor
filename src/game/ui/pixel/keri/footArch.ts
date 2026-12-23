import { clamp01 } from '../paint/ease.ts';
import { hash2, noise2 } from '../paint/noise.ts';
import { add, Build, mul, norm, type V3 } from '../paint/stage.ts';
import { dressedTone } from './footDoors.ts';
import { F, of } from './footInks.ts';
import { DOOR, MADE, reach } from './footSet.ts';

/**
 * The other side of the lighthouse's foot: an archway walled up long ago with one stone gone from its filling, iron rungs
 * that begin far out of reach and lead to a shut hatch, a small barred window, and an old anchor whose chain comes out of
 * the wall. All of it is ours, none of it Keri's (`docs/keri.md`, section 5). It stands where the doors stand in the other
 * view (`DOOR`), for the picture is painted from the same place and turned over (`footPicture.ts`).
 */

/** Metres along the wall and up: half the opening, where the arch springs, how deep its ring of stones is. */
const ARCH = { half: 0.76, spring: 1.28, ring: 0.27, stones: 9 } as const;
/** Where the stone is gone from the filling: a black hole of that stone's own shape. */
const GONE = { x: -0.17, y: 1.2 } as const;
const JAMB = 0.43;
const RUN = DOOR + 0.17, RUNG = 0.026;
const HATCH = { half: 0.047, from: 10.35, to: 11.6 } as const, BARS = { turn: DOOR - 0.5, half: 0.047, from: 6.35, to: 7.3 } as const;
/** The heights of the rungs, the lowest far out of reach. */
const RUNGS: readonly number[] = Array.from({ length: 18 }, (_, i) => 3.72 + 0.4 * i - 0.0024 * i * i);

/** How far along the wall a turn lies from the arch's middle, in metres; larger is to the right as it is painted. */
const along = (turn: number): number => (turn - DOOR) * 8.35;
const outOf = (x: number, y: number): number => (y > ARCH.spring ? Math.hypot(x, y - ARCH.spring) : Math.abs(x));

/** The dressed stones round the opening: blocks up the sides, a ring of wedges over them with a tall keystone. No signs on them. */
function ringTone(x: number, y: number, r: number): number | null {
  // the joints are one quiet line each, sound and shut
  const joint = of(F.crag, 0.44);
  if (y <= ARCH.spring) {
    const row = Math.floor((y - ARCH.spring) / JAMB) + 9, up = (y - ARCH.spring) / JAMB - row + 9, g = x < 0 ? 0 : 1, wide = (row + g) % 2 ? 0.4 : 0.25;
    if (r > ARCH.half + wide) return null;
    return up * JAMB < 0.014 || ARCH.half + wide - r < 0.01 ? joint : dressedTone(112 + row * 2 + g, x * 1.6, y * 2.2, 1, 1, false);
  }
  const mid = (ARCH.stones - 1) / 2, turn = (Math.atan2(y - ARCH.spring, x) / Math.PI) * ARCH.stones - ARCH.stones / 2, key = Math.abs(turn) < 0.6, way = key ? 0 : Math.sign(turn) * (Math.abs(turn) - 0.6) * (mid / (ARCH.stones / 2 - 0.6)), k = key ? 0 : Math.sign(way) * Math.floor(Math.abs(way) + 1);
  // the keystone is a proud one, half as deep again as the others
  const deep = key ? ARCH.ring + 0.15 : ARCH.ring + 0.05 * hash2(k, 1, 731), edge = key ? 0.6 - Math.abs(turn) : Math.min(Math.abs(way) % 1, 1 - (Math.abs(way) % 1));
  if (r > ARCH.half + deep) return null;
  return edge * 0.3 < 0.014 || ARCH.half + deep - r < 0.012 ? joint : dressedTone(key ? 131 : 155 + k, x * 1.6, y * 2.2, 1, 1, false);
}

/** Which stone of the filling a place belongs to, and how near it is to the next one. Fat blocks low down, small ones wedged in under the arch. */
function rubble(x: number, y: number): { near: number; id: number } {
  const px = x + 0.035 * (noise2(x * 8, y * 8, 736) - 0.5), up = y + 0.035 * (noise2(x * 8, y * 8, 737) - 0.5);
  // rows on a sheet where every stone is one high; the filling's rows shrink from 0.27 to 0.14
  const high = 0.27 - 0.062 * Math.max(0, up), v = -Math.log(high / 0.27) / 0.062, wide = 1.34 * high, h0 = px / wide + 20, row = Math.floor(v), k = Math.floor(h0);
  let a = 9, b = 9, id = 0;
  for (let m = row - 1; m <= row + 1; m++) for (let c = k - 2; c <= k + 2; c++) {
    const h = (n: number): number => hash2(c, m * 5 + n, 745), dx = Math.abs(h0 - (c + 0.5 + 0.5 * (m & 1) + 0.36 * (h(1) - 0.5))) / (0.86 + 0.3 * h(3)), dy = Math.abs(v - (m + 0.5 + 0.36 * (h(2) - 0.5))) / (0.9 + 0.24 * h(4));
    const d = (dx ** 2.6 + dy ** 2.6) ** (1 / 2.6);
    if (d < a) { b = a; a = d; id = c * 31 + m; } else if (d < b) b = d;
  }
  return { near: (b - a) * wide * 0.5, id };
}
const LOST = rubble(GONE.x, GONE.y).id;
/** The filling: rough blocks of all sizes, laid in haste, darker than the frame round them. Each has a pale upper edge, a flat face and a dark underside. */
function fillTone(x: number, y: number): number {
  const shade = y > 1.62 - 0.55 * x + 0.12 * (noise2(x * 5, y * 4, 732) - 0.5) || x > 0.6 ? 0.17 : 0, at = rubble(x, y), over = rubble(x, y + 0.034).id !== at.id, under = rubble(x, y - 0.042).id !== at.id;
  if (at.id === LOST) {
    // the hole goes deep: a lit lower lip, one side of the stone next to it, then nothing
    if (rubble(x, y - 0.034).id !== LOST) return of(F.crag, 0.74);
    return of(F.dusky, rubble(x - 0.05, y - 0.02).id !== LOST ? 0.3 : 0);
  }
  if (at.near < 0.007 + 0.008 * noise2(x * 7, y * 7, 739)) return of(F.dusky, shade ? 0.12 : 0.3);
  const own = hash2(at.id, 3, 740), stroke = 0.09 * (noise2(x * 7 + own * 9, y * 26, 741) > 0.6 ? 1 : 0);
  return of(own > 0.86 ? F.dusky : F.crag, clamp01(0.5 + 0.18 * (hash2(at.id, 4, 740) - 0.5) + (over ? 0.16 : under ? -0.17 : stroke) - shade));
}

/** The shut iron hatch the rungs lead to: a stone frame, a flat dark leaf, two level straps with a rivet each. */
function hatchTone(turn: number, y: number): number | null {
  const a = (turn - RUN) / HATCH.half, v = (y - HATCH.from) / (HATCH.to - HATCH.from);
  if (Math.abs(a) > 1.32 || v < -0.12 || v > 1.14) return null;
  if (Math.abs(a) > 1 || v < 0 || v > 1) return of(F.crag, v < 0 ? 0.95 : v > 1 ? 0.7 : a < 0 ? 0.6 : 0.86);
  if (a > 0.84 || v > 0.9) return of(F.dusky, 0.02);
  // a plain dark leaf: hinges on its one side, a ring on the other
  const strap = [0.22, 0.7].map((at) => v - at).find((d) => d > -0.09 && d < 0.055), ring = Math.hypot((a - 0.42) * 0.39, (v - 0.46) * 1.25);
  if (strap !== undefined && a < 0.25) return of(F.iron, strap < -0.045 ? 0 : 0.38);
  if (ring < 0.13 && ring > 0.05) return of(F.iron, 0.66);
  return of(F.iron, a < -0.88 ? 0 : v > 0.72 - 0.2 * a ? 0.1 : 0.2);
}
/** The small window with bars. */
function barsTone(turn: number, y: number): number | null {
  const b = (turn - BARS.turn) / BARS.half, w = (y - BARS.from) / (BARS.to - BARS.from);
  if (Math.abs(b) > 1.3 || w < -0.16 || w > 1.16) return null;
  if (Math.abs(b) > 1 || w < 0 || w > 1) return of(F.dusky, w < 0 ? 0.66 : 0.48);
  return [-0.5, 0, 0.5].some((at) => Math.abs(b - at) < 0.11) ? of(F.iron, 0.56) : of(F.iron, 0);
}

/** What this side of the wall shows at a place, or null where it is plain wall. */
export function archTone(turn: number, y: number): number | null {
  if (y > 6) return hatchTone(turn, y) ?? barsTone(turn, y);
  const x = along(turn), r = outOf(x, y);
  if (Math.abs(x) > 1.3 || y > 2.6) { // the hole the chain comes out of, in an iron plate
    const d = Math.max(Math.abs(x + 1.42), Math.abs(y - 2.42));
    return d < 0.09 ? of(F.iron, 0) : d < 0.14 ? of(F.iron, 0.42) : null;
  }
  if (r >= ARCH.half) return ringTone(x, y, r);
  // the wall's thickness round the filling: black on the side the sun comes from and along the top, lit on the other
  if (r > ARCH.half - 0.1 && (x > 0.1 || y > ARCH.spring + 0.35) && r > ARCH.half - 0.1 * clamp01(1.4 + x * 1.6)) return of(F.dusky, 0.03);
  if (r > ARCH.half - 0.05) return of(F.crag, 0.6);
  return fillTone(x, y);
}
/** Whether a rung throws its thin shade here. */
export const underRung = (turn: number, y: number): boolean => Math.abs(turn - RUN + 0.007) < RUNG + 0.003 && RUNGS.some((h) => y < h - 0.11 && y > h - 0.165);

/** The things that stand out of the wall: the rungs, the anchor that leans on it, its chain, the worn sill of the arch. */
export function layArch(b: Build): void {
  const on = (turn: number, y: number, out: number): V3 => [(reach(y) + out) * Math.cos(turn), y, (reach(y) + out) * Math.sin(turn)];
  for (const [i, y] of RUNGS.entries()) b.pole([on(RUN - RUNG, y, -0.05), on(RUN - RUNG, y, 0.13), on(RUN + RUNG, y, 0.13), on(RUN + RUNG, y, -0.05)], () => 0.036, MADE.anchor, 200 + i, 6);
  // the anchor: it leans against the wall and a little to the side, one fluke sunk in the grass
  const turn = DOOR - 0.232, n: V3 = [Math.cos(turn), 0, Math.sin(turn)], t: V3 = [-Math.sin(turn), 0, Math.cos(turn)], up = norm(add(add([0, 1, 0], mul(n, -0.2)), mul(t, 0.13))), side = norm(add(t, [0, -0.13, 0])), foot = on(turn, 0.02, 0.44);
  const at = (x: number, y: number, out = 0): V3 => add(add(foot, mul(up, y)), add(mul(side, x), mul(n, out)));
  b.pole([at(0, 0), at(0, 1.55)], (k) => 0.1 - 0.05 * Math.sqrt(k), MADE.anchor, 230, 8);
  b.pole([at(-0.46, 1.3, 0.05), at(0.46, 1.3, 0.05)], (k) => 0.036 + 0.02 * (1 - Math.abs(2 * k - 1)), MADE.anchor, 231, 8);
  for (const g of [-1, 1]) {
    b.pole([-0.48, 0.48].map((x) => at(x, 1.3 + 0.05 * g, 0.05)), () => 0.001, MADE.anchor, 231, 4);
    b.pole([at(0, 0.03), at(g * 0.24, 0.07), at(g * 0.44, 0.22), at(g * 0.57, 0.44), at(g * 0.62, 0.66)], (k) => 0.098 - 0.05 * k, MADE.anchor, 232, 8);
    // the fluke: a broad blunt palm on the arm's end, the one a little larger than the other; its ridge is painted
    const big = g > 0 ? 1.08 : 0.94, c = (x: number, y: number, u: number, v: number): { p: V3; u: number; v: number; n: V3 } => ({ p: at(g * (0.62 + x * big), 0.62 + y * big, 0.07), u, v, n });
    b.quad(c(-0.2, -0.02, -1, 0), c(0.2, -0.13, 1, 0), c(0.17, 0.16, 1, 0.6), c(-0.09, 0.2, -1, 0.6), MADE.anchor, 233);
    b.quad(c(-0.09, 0.2, -1, 0.6), c(0.17, 0.16, 1, 0.6), c(0.11, 0.3, 1, 1), c(0.02, 0.31, -1, 1), MADE.anchor, 233);
  }
  const ring = (k: number): V3 => { const a = (k / 14) * Math.PI * 2; return at(0.115 * Math.cos(a), 1.65 + 0.115 * Math.sin(a), 0.02); };
  b.pole(Array.from({ length: 15 }, (_, k) => ring(k)), () => 0.026, MADE.anchor, 234, 6, false);
  // the chain, out of its hole in the wall and down to the ring: links that lie flat and on edge by turns
  const from = on(DOOR - 1.42 / 8.35, 2.44, 0), to = at(0, 1.74, 0.02), links = 10, hang = (k: number): V3 => { const s = k / links; return add(add(mul(from, 1 - s), mul(to, s)), [0, -0.62 * 4 * s * (1 - s) * (0.7 + 0.6 * s), 0]); };
  for (let i = 0; i < links; i++) {
    const p = hang(i), q = hang(i + 1), dir = norm(add(q, mul(p, -1))), mid = mul(add(p, q), 0.5), long = Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]) * 0.74, across = i % 2 ? n : norm([dir[1] * n[2] - dir[2] * n[1], dir[2] * n[0] - dir[0] * n[2], dir[0] * n[1] - dir[1] * n[0]]);
    b.pole(Array.from({ length: 11 }, (_, k) => { const a = (k / 10) * Math.PI * 2; return add(mid, add(mul(dir, long * Math.cos(a)), mul(across, 0.074 * Math.sin(a)))); }), () => 0.029, MADE.anchor, 240 + i, 6, false);
  }
}
/** The shade the anchor throws on the wall it leans on. */
export function anchorShade(turn: number, y: number): boolean {
  const x = along(turn) + 2.1 - 0.13 * y;
  return y < 1.62 && (Math.abs(x) < 0.12 || (y > 1.16 && y < 1.32 && Math.abs(x) < 0.46) || Math.abs(Math.hypot(x, (y - 0.72) * 0.95) - 0.6) < (y < 0.7 ? 0.13 : 0));
}
/** Old iron in three flat tones with a brush's dabs in them: a lit side, a middle, a dark one. `u` runs along a bar; on a fluke from its one edge to the other. */
export function anchorTone(part: number, u: number, v: number, sun: number): number {
  if (part < 230) return of(F.iron, sun > 0.1 ? 0.5 : 0.08);
  const dab = noise2(u * 9 + part, v * 5, 742) > 0.62 ? -0.1 : 0;
  if (part === 233) return of(F.iron, Math.abs(u + 0.1) < 0.09 ? 0.74 : (u > 0 ? 0.42 : 0.24) + dab + (v < 0.12 ? -0.16 : 0));
  return of(F.iron, (sun > 0.35 ? 0.6 : sun > -0.1 ? 0.36 : 0.12) + (sun > -0.1 ? dab : 0));
}
