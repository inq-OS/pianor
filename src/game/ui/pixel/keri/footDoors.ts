import { clamp01, smoothstep } from '../paint/ease.ts';
import { fbm, hash2, noise2 } from '../paint/noise.ts';
import { F, of } from './footInks.ts';
import { DOORWAY, doorTop } from './footSet.ts';

/**
 * The lighthouse's doors: two ancient heavy leaves of iron, plated, framed, strapped and riveted, with a ring to pull on
 * each. Painted flat on their own plane: `u` from -1 to 1 across both leaves, `y` up, in a person's metres.
 */

const { foot: FOOT } = DOORWAY;
/** A leaf's width in a person's metres: what turns `u` into a length. */
const LEAF = 1.64;
const STRAPS = [1.3, 2.62, 3.86] as const, STRAP = 0.15;
const RING = { u: 0.21, y: 2.12, r: 0.3, thick: 0.05 } as const;

/** The straps: flat bars from the hinge to a spear's point. How far inside one the place lies (below 0 outside). */
function strapAt(a: number, y: number): { in: number; up: number } {
  let best = { in: -9, up: 0 };
  for (const at of STRAPS) {
    const up = y - at, half = a > 0.34 ? STRAP * (0.92 + 0.12 * a) : 0.25 * clamp01((a - 0.15) / 0.19), d = half - Math.abs(up);
    if (a > 0.15 && a < 1 && d > best.in) best = { in: Math.min(d, (a - 0.15) * LEAF), up: up / Math.max(half, 0.01) };
  }
  return best;
}
/** The nearest rivet of a row: how far from its middle, across and up. */
function rivet(a: number, y: number): [number, number] | null {
  for (const at of STRAPS) for (let k = 0; k < 5; k++) {
    const dx = (a - (0.93 - 0.135 * k)) * LEAF, dy = y - at;
    if (Math.hypot(dx, dy) < 0.09) return [dx, dy];
  }
  const row = Math.round((y - FOOT - 0.12) / 0.33), dy = y - FOOT - 0.12 - row * 0.33;
  for (const at of [0.945, 0.075]) { const dx = (a - at) * LEAF; if (row >= 0 && Math.hypot(dx * 1.1, dy * 1.1) < 0.062) return [dx * 1.4, dy * 1.4]; }
  return null;
}
/** Iron's own tone: rust eats it from the foot and under the straps, brown to red. */
function iron(t: number, u: number, y: number): number {
  let under = 0;
  for (const at of STRAPS) if (y < at) under = Math.max(under, 1 - (at - y) / 0.85);
  const run = noise2(u * 34, y * 0.55, 651), rust = 0.6 * run + 0.4 * fbm(u * 12, y * 5, 2, 652) + 0.13 * under + 0.2 * smoothstep(1.35, 0.6, y);
  return rust > 0.72 ? of(F.rust, clamp01(t * 0.78)) : of(F.iron, clamp01(t));
}

/** The ring to pull on, its boss and its shade; null beside them. */
function ringTone(a: number, y: number, g: number): number | null {
  // the ring and the boss it hangs from; the light comes from up on the right
  const dx = (a - RING.u) * LEAF * g, dy = y - RING.y, far = Math.hypot(dx, dy), round = Math.abs(far - RING.r);
  if (round < RING.thick) {
    // a thick bar bent round: its upper right edge shines, its inner edge below is dark
    const light = ((dx * 0.55 + dy) / far) * (far > RING.r ? 1 : -1);
    return of(F.iron, clamp01(0.42 + 0.42 * light * (0.4 + round / RING.thick) + 0.1 * (noise2(dx * 20, dy * 20, 659) - 0.5)));
  }
  const boss = Math.hypot(dx, dy - RING.r);
  if (boss < 0.12) return of(F.iron, clamp01(boss > 0.095 ? 0.04 : 0.45 + 3 * (dx * 0.6 + dy - RING.r)));
  const cast = Math.hypot(dx + 0.05, dy + 0.07);
  if (Math.abs(cast - RING.r) < RING.thick) return of(F.iron, 0.05);
  return null;
}

/** The gap between the leaves and round them. */
const beside = (a: number, y: number, top: number): boolean => a < 0.016 || a > 0.995 || y < FOOT || top - y < 0.03;

export function doorTone(u: number, y: number): number {
  const a = Math.abs(u), g = u < 0 ? -1 : 1, top = doorTop(Math.min(1, a)), leaf = g > 0 ? 1 : 0;
  // the surround's shade lies along the top and down the side the sun comes from
  const under = top - y, shade = under < 0.2 + 0.12 * u ? 0.3 : under < 0.34 + 0.12 * u || u > 0.9 - 0.03 * noise2(y * 2, 1, 653) ? 0.55 : 1;
  if (beside(a, y, top)) return of(F.iron, 0);
  const ring = ringTone(a, y, g);
  if (ring !== null) return ring;
  const pin = rivet(a, y);
  if (pin) {
    const [x, v] = [pin[0] * g, pin[1]], r = Math.hypot(x, v);
    if (r < 0.058) return of(F.iron, shade * (x + v > 0.03 ? 0.95 : x + v < -0.035 ? 0.2 : 0.58));
    if (x + v < 0.02) return of(F.iron, 0.05);
  }
  const strap = strapAt(a, y), stroke = noise2(u * 9, y * 21, 654) - 0.5, blow = fbm(u * 13, y * 8, 2, 655) - 0.5;
  if (strap.in > 0) {
    const edge = strap.in < 0.032;
    return iron(shade * (edge ? (strap.up > 0 ? 0.8 : 0.16) : 0.46 + 0.14 * strap.up) + 0.14 * stroke + 0.1 * blow, u, y);
  }
  // the shade a strap throws on the plates
  if (strapAt(a + 0.02 * g, y + 0.075).in > 0) return of(F.iron, 0.07);
  const frame = Math.min((a - 0.016) * LEAF, (1 - a) * LEAF, y - FOOT, top - y), wide = a < 0.5 ? 0.19 : 0.2;
  if (frame < wide) {
    if (wide - frame < 0.03) return of(F.iron, 0.06);
    return iron(shade * (frame < 0.035 ? 0.62 : 0.4) + 0.12 * stroke + 0.12 * blow, u, y);
  }
  // the plates between: three to a leaf, hammered, each its own tone, a dark lap where one lies over the next
  const lap = y > 3.27 ? 2 : y > 1.95 ? 1 : 0, own = 0.08 * (hash2(lap, leaf, 656) - 0.5);
  if (Math.abs(y - 3.27) < 0.025 || Math.abs(y - 1.95) < 0.025) return of(F.iron, 0.04);
  const dent = noise2(u * 10 + lap * 7, y * 5.5, 657), sheen = noise2((u * 1.6 + y * 0.42) * 5, y * 0.5, 658);
  return iron(shade * (0.25 + own + (dent > 0.72 ? 0.12 : dent < 0.24 ? -0.09 : 0) + (sheen > 0.68 ? 0.1 : 0)) + 0.16 * stroke * shade, u, y);
}

/** A dressed stone of the surround or the steps: pale, its edges knocked off, its face pocked. `side` tells a face the sun does not reach. */
export function dressedTone(part: number, u: number, v: number, edge: number, sun: number, side: boolean): number {
  const h = (k: number): number => hash2(part, k, 661), brush = fbm(u * 6 + part * 3, v * 5, 3, 662) - 0.5, pock = noise2(u * 19 + part, v * 17, 663);
  if (side) return of(F.dusky, 0.24 + 0.24 * brush + 0.1 * h(1));
  // broken planes: a corner knocked off, a face worn hollow; and here and there a crack right through
  const way = h(4) * Math.PI * 2, plane = (u - Math.sign(u) * 1.2) * 1.64 * Math.cos(way) + (v % 0.86 - 0.43) * Math.sin(way) + 0.3 * brush;
  const crack = h(5) > 0.55 && Math.abs(u * 0.9 + 0.35 * v + 0.25 * noise2(v * 4, part, 664) - Math.round(u * 0.9 + 0.35 * v)) < 0.02;
  const t = (sun > 0.5 ? 0.86 : 0.74) + 0.2 * (h(2) - 0.5) + 0.34 * brush + (plane > 0.12 ? 0.08 : plane < -0.16 ? -0.13 : 0) - (pock > 0.8 ? 0.16 : 0) - (edge < 0.05 + 0.08 * brush ? 0.2 : edge < 0.1 ? -0.06 : 0) - (crack ? 0.5 : 0);
  return h(3) > 0.72 ? of(F.tan, t) : of(F.crag, t);
}
