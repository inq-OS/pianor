import { clamp01 } from '../paint/ease.ts';
import { hash2, noise2 } from '../paint/noise.ts';
import { F, of } from './deepInks.ts';

/**
 * Rock under water, drawn as the 1991 game draws it: long bent slabs that overlap, each with a pale top laid in strokes that
 * run along it, a dark underside with thin blue lines following its edge, and near black where two of them meet.
 */

export const DEEP_W = 640, DEEP_H = 360;
export type Point = readonly [number, number];
export type Put = (x: number, y: number, colour: number) => void;

/** A smooth way through points: the place at `t` (0 to 1). */
export function along(points: readonly Point[], t: number): Point {
  const n = points.length - 1, at = Math.min(n - 1e-6, Math.max(0, t * n)), i = Math.floor(at), f = at - i;
  const p = (k: number): Point => points[Math.max(0, Math.min(n, k))]!;
  const one = (c: 0 | 1): number => {
    const [a, b, d, e] = [p(i - 1)[c], p(i)[c], p(i + 1)[c], p(i + 2)[c]];
    return b + 0.5 * f * (d - a + f * (2 * a - 5 * b + 4 * d - e + f * (3 * (b - d) + e - a)));
  };
  return [one(0), one(1)];
}

/**
 * One slab. `lit` is the edge the light falls on and `low` the edge across from it, both running the same way. `top` is how
 * light its lit plane is and `shade` its dark one, `plane` how much of it the lit plane takes, `teal` how much of it is
 * streaked grey-green, `far` how much of its contrast the water has taken.
 */
export interface Slab { lit: readonly Point[]; low: readonly Point[]; top: number; shade: number; plane: number; teal?: number; far?: number; cracks?: number }

export function paintSlab(put: Put, s: Slab, seed: number): void {
  const long = [s.lit, s.low].map((e) => { let sum = 0; for (let k = 1; k <= 40; k++) { const a = along(e, (k - 1) / 40), b = along(e, k / 40); sum += Math.hypot(b[0] - a[0], b[1] - a[1]); } return sum; });
  const len = Math.max(...long), cracks = s.cracks ?? 3, far = s.far ?? 0;
  for (let i = 0; i <= len * 1.6; i++) {
    const u = i / (len * 1.6), go = u * len, a0 = along(s.lit, u), b0 = along(s.low, u);
    // the edge is worn: it goes in and out by a pixel or two
    const worn = 2.6 * (noise2(go / 11, seed, 801) - 0.5) + 1.4 * (noise2(go / 4, seed, 802) - 0.5), wide = Math.hypot(b0[0] - a0[0], b0[1] - a0[1]) || 1;
    // and pieces have broken off it, so it goes on in ledges
    const ledge = (k: number): number => 2.6 * Math.floor(3.4 * noise2(go / 19 + 3 * k, seed + k, 815) + 0.25 * noise2(go / 3, k, 816)) - 3.4, near = Math.min(0.24 * wide, worn + ledge(0)), far1 = Math.min(0.2 * wide, ledge(1));
    const ux = (b0[0] - a0[0]) / wide, uy = (b0[1] - a0[1]) / wide, a: Point = [a0[0] + ux * near, a0[1] + uy * near], b1: Point = [b0[0] - ux * far1, b0[1] - uy * far1];
    const span = Math.max(1, wide - near - far1);
    for (let j = 0; j <= span * 1.6; j++) {
      const v = j / (span * 1.6), off = v * span, left = span - off, x = a[0] + (b1[0] - a[0]) * v, y = a[1] + (b1[1] - a[1]) * v;
      put(x, y, slabTone(s, { go, u, v, off, left, wide, len, cracks, far }, seed));
    }
  }
}
interface Place { go: number; u: number; v: number; off: number; left: number; wide: number; len: number; cracks: number; far: number }
function slabTone(s: Slab, { go, v, off, left, wide, len, cracks, far, u }: Place, seed: number): number {
  const sway = 0.16 * (noise2(go / 34, seed, 803) - 0.5), long = far ? 2 : 1, stroke = noise2(off / 3.1 + 40 * sway, go / (30 * long), seed + 804) - 0.5, fine = far ? 0 : noise2(off / 1.5, go / 11, seed + 805) - 0.5;
  // the lit plane gives way to the shade along a border that runs in long teeth
  const at = v + sway + 0.17 * stroke + 0.05 * fine, turn = clamp01((at - s.plane) / 0.12), next = clamp01((at - s.plane - 0.24) / 0.1);
  let t = s.top + (s.shade + 0.17 - s.top) * turn + (-0.17) * next + 0.2 * stroke * (1 - 0.4 * turn) + 0.12 * fine;
  // cross facets: broad pieces along it, each a little lighter or darker
  const piece = go / 46 + 0.6 * v + 0.42 * (noise2(off / 8, go / 60 + seed, 817) - 0.5) + hash2(seed, 1, 806), id = Math.floor(piece), f = piece - id, own = hash2(id, seed, 807) - 0.5;
  t += 0.16 * own * (1 - 0.5 * turn);
  if (f < 0.045 && at < s.plane + 0.1 && hash2(id, seed, 808) > 0.45 && off > 3) t -= 0.34;
  for (let k = 1; k <= cracks; k++) {
    const line = (k - 0.35 + 0.5 * hash2(k, seed, 809)) / (cracks + 0.6) + 0.13 * (noise2(go / 40, k + seed * 7, 810) - 0.5), d = (v - line) * wide, open = noise2(go / 19, k * 3 + seed, 811);
    if (open < 0.4) continue;
    if (Math.abs(d) < 0.7 + 1.5 * (open - 0.4) * 2) { t = 0.06 + 0.06 * open; break; }
    if (d > 0 && d < 2.7 && open > 0.5) t += line > s.plane ? 0.2 : 0.12;
  }
  // thin lines of light follow the lower edge, and the lit edge has its lip
  const rim = noise2(go / 17, seed, 812);
  if (left < 1.4 + 2.6 * noise2(go / 23, seed, 814) || (off < 1.3 && rim < 0.5)) t = 0;
  else if (left < 5 + 1.3 * rim && rim > 0.42) t = Math.max(t, s.shade + 0.26);
  else if (Math.abs(left - 9.5 - 3 * rim) < 0.8 && rim > 0.5) t = Math.max(t, s.shade + 0.18);
  else if (off < 2.6 && rim > 0.4) t += 0.12;
  // both ends turn away from the light
  if (go > len - 3 && u < 1) t -= 0.2;
  const run = noise2(off / 4.6 + 7, go / 36, seed + 813) < (s.teal ?? 0.3) && t > 0.2 ? F.teal : F.reef;
  t = clamp01(Math.round(t * 15) / 15);
  return of(run, far ? (1 - 0.5 * far) * t + 0.03 * far : t);
}
