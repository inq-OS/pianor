import { noise2 } from '../paint/noise.ts';
import { add, Build, mul, norm, type V3 } from '../paint/stage.ts';
import { F, of } from './footInks.ts';
import { DOOR, MADE, reach } from './footSet.ts';

/**
 * The lighthouse's foot on the side away from the doors: a plain sound wall with no way in, for the lighthouse has one door
 * only, the iron one. An old anchor leans on it, its chain comes out of the stone, iron rungs begin far out of reach and
 * climb to the lip, and one small window is barred. All of it is ours, none of it Keri's (`docs/keri.md`, section 5). It
 * is painted from the same place as the doors (`DOOR` is the turn that faces the viewer) and turned over (`footPicture.ts`).
 */

const RUN = DOOR + 0.2, RUNG = 0.026;
const BARS = { turn: DOOR - 0.5, half: 0.047, from: 6.35, to: 7.3 } as const;
/** The heights of the rungs, the lowest far out of reach, the highest under the lip. */
const RUNGS: readonly number[] = Array.from({ length: 29 }, (_, i) => 3.72 + 0.4 * i);
/** The anchor: where its foot stands and where its chain leaves the wall, in metres along the wall from the middle; how high that is; and its size. */
const ANCHOR = { x: -0.22, hole: 0.86, high: 2.75, size: 1.3 } as const;

/** How far along the wall a turn lies from the middle, in metres; larger is to the right as it is painted. */
const along = (turn: number): number => (turn - DOOR) * 8.35;

/** The small window with bars. */
function barsTone(turn: number, y: number): number | null {
  const b = (turn - BARS.turn) / BARS.half, w = (y - BARS.from) / (BARS.to - BARS.from);
  if (Math.abs(b) > 1.3 || w < -0.16 || w > 1.16) return null;
  if (Math.abs(b) > 1 || w < 0 || w > 1) return of(F.dusky, w < 0 ? 0.66 : 0.48);
  return [-0.5, 0, 0.5].some((at) => Math.abs(b - at) < 0.11) ? of(F.iron, 0.56) : of(F.iron, 0);
}

/** What this side of the wall shows at a place, or null where it is plain wall. */
export function backTone(turn: number, y: number): number | null {
  if (y > 6) return barsTone(turn, y);
  // the hole the chain comes out of, in an iron plate
  const d = Math.max(Math.abs(along(turn) - ANCHOR.hole), Math.abs(y - ANCHOR.high));
  return d < 0.1 ? of(F.iron, 0) : d < 0.16 ? of(F.iron, 0.42) : null;
}
/** Whether a rung throws its thin shade here. */
export const underRung = (turn: number, y: number): boolean => Math.abs(turn - RUN + 0.007) < RUNG + 0.003 && RUNGS.some((h) => y < h - 0.11 && y > h - 0.165);

/** The things that stand out of the wall: the rungs, the anchor that leans on it, its chain. */
export function layBack(b: Build): void {
  const on = (turn: number, y: number, out: number): V3 => [(reach(y) + out) * Math.cos(turn), y, (reach(y) + out) * Math.sin(turn)];
  for (const [i, y] of RUNGS.entries()) b.pole([on(RUN - RUNG, y, -0.05), on(RUN - RUNG, y, 0.13), on(RUN + RUNG, y, 0.13), on(RUN + RUNG, y, -0.05)], () => 0.036, MADE.anchor, 200 + i, 6);
  // the anchor: it leans against the wall and a little to the side, one fluke sunk in the grass
  const size = ANCHOR.size, turn = DOOR + ANCHOR.x / 8.35, n: V3 = [Math.cos(turn), 0, Math.sin(turn)], t: V3 = [-Math.sin(turn), 0, Math.cos(turn)], up = norm(add(add([0, 1, 0], mul(n, -0.2)), mul(t, 0.13))), side = norm(add(t, [0, -0.13, 0])), foot = on(turn, 0.02, 0.5);
  const at = (x: number, y: number, out = 0): V3 => add(add(foot, mul(up, y * size)), add(mul(side, x * size), mul(n, out * size)));
  b.pole([at(0, 0.1), at(0, 1.55)], (k) => size * (0.1 - 0.05 * Math.sqrt(k)), MADE.anchor, 230, 8);
  b.pole([at(-0.46, 1.3, 0.05), at(0.46, 1.3, 0.05)], (k) => size * (0.036 + 0.02 * (1 - Math.abs(2 * k - 1))), MADE.anchor, 231, 8);
  // both arms are one bowed bar, thickest at the crown
  b.pole(Array.from({ length: 27 }, (_, i) => { const a = ((i / 13 - 1) * 88 * Math.PI) / 180; return at(0.62 * Math.sin(a), 0.68 - 0.64 * Math.cos(a)); }), (k) => size * (0.105 - 0.06 * Math.abs(2 * k - 1)), MADE.anchor, 232, 8);
  for (const g of [-1, 1]) {
    // the fluke: a broad blunt palm on the arm's end, the one a little larger than the other; its ridge is painted
    const big = g > 0 ? 1.08 : 0.94, c = (x: number, y: number, u: number, v: number): { p: V3; u: number; v: number; n: V3 } => ({ p: at(g * (0.62 + x * big), 0.62 + y * big, 0.07), u, v, n });
    b.quad(c(-0.2, -0.02, -1, 0), c(0.2, -0.13, 1, 0), c(0.17, 0.16, 1, 0.6), c(-0.09, 0.2, -1, 0.6), MADE.anchor, 233);
    b.quad(c(-0.09, 0.2, -1, 0.6), c(0.17, 0.16, 1, 0.6), c(0.11, 0.3, 1, 1), c(0.02, 0.31, -1, 1), MADE.anchor, 233);
  }
  const ring = (k: number): V3 => { const a = (k / 14) * Math.PI * 2; return at(0.115 * Math.cos(a), 1.65 + 0.115 * Math.sin(a), 0.02); };
  b.pole(Array.from({ length: 15 }, (_, k) => ring(k)), () => 0.026 * size, MADE.anchor, 234, 6, false);
  // the chain, out of its hole in the wall and down to the ring: links that lie flat and on edge by turns
  const from = on(DOOR + ANCHOR.hole / 8.35, ANCHOR.high + 0.02, 0), to = at(0, 1.74, 0.02), links = 11, hang = (k: number): V3 => { const s = k / links; return add(add(mul(from, 1 - s), mul(to, s)), [0, -0.62 * 4 * s * (1 - s) * (0.7 + 0.6 * s), 0]); };
  for (let i = 0; i < links; i++) {
    const p = hang(i), q = hang(i + 1), dir = norm(add(q, mul(p, -1))), mid = mul(add(p, q), 0.5), long = Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]) * 0.74, across = i % 2 ? n : norm([dir[1] * n[2] - dir[2] * n[1], dir[2] * n[0] - dir[0] * n[2], dir[0] * n[1] - dir[1] * n[0]]);
    b.pole(Array.from({ length: 11 }, (_, k) => { const a = (k / 10) * Math.PI * 2; return add(mid, add(mul(dir, long * Math.cos(a)), mul(across, 0.09 * Math.sin(a)))); }), () => 0.035, MADE.anchor, 240 + i, 6, false);
  }
}
/** The shade the anchor throws on the wall it leans on, to its left and a little down, wider the farther its bars stand out. */
export function anchorShade(turn: number, y: number): boolean {
  const up = (y + 0.12) / ANCHOR.size, x = (along(turn) - ANCHOR.x + 0.2) / ANCHOR.size - 0.13 * up, arm = Math.hypot(x, up - 0.68);
  return up < 1.6 && (Math.abs(x) < 0.085 - 0.02 * up || (Math.abs(up - 1.3 + 0.13 * x) < 0.05 && Math.abs(x) < 0.46) || (up < 0.72 && Math.abs(arm - 0.62) < 0.075) || (up > 0.5 && up < 0.92 && Math.abs(Math.abs(x) - 0.64) < 0.19 * (1 - (up - 0.5) / 0.46)));
}
/** The shade under it on the ground, where it rests. */
export const underAnchor = (turn: number, r: number): boolean => ((along(turn) - ANCHOR.x + 0.22) / 0.95) ** 2 + ((r - 9.02) / 0.26) ** 2 < 1;
/** Old iron in three flat tones with a brush's dabs in them: a lit side, a middle, a dark one. `u` runs along a bar; on a fluke from its one edge to the other. */
export function anchorTone(part: number, u: number, v: number, sun: number): number {
  if (part < 230) return of(F.iron, sun > 0.1 ? 0.5 : 0.08);
  const dab = noise2(u * 9 + part, v * 5, 742) > 0.62 ? -0.1 : 0;
  if (part === 233) return of(F.iron, Math.abs(u + 0.1) < 0.09 ? 0.74 : (u > 0 ? 0.42 : 0.24) + dab + (v < 0.12 ? -0.16 : 0));
  return of(F.iron, (sun > 0.35 ? 0.6 : sun > -0.1 ? 0.36 : 0.12) + (sun > -0.1 ? dab : 0));
}
