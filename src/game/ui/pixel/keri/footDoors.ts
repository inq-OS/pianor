import { clamp01 } from '../paint/ease.ts';
import { hash2, noise2 } from '../paint/noise.ts';
import { brushed, F, of } from './footInks.ts';
import { DOORWAY, doorTop } from './footSet.ts';

/**
 * The lighthouse's doors: two ancient heavy leaves of iron, plated, framed, strapped and riveted, with a ring to pull on
 * each. Painted flat on their own plane: `u` from -1 to 1 across both leaves, `y` up, in a person's metres.
 */

const { foot: FOOT } = DOORWAY;
/** A leaf's width in a person's metres: what turns `u` into a length. */
const LEAF = 1.5;
/** The straps of the left leaf and of the right: how high, where their round end lies, how far they have sunk there. No two alike. */
const STRAPS = [[[1.34, 0.3, 0.05], [2.6, 0.24, -0.03], [3.84, 0.38, 0.06]], [[1.27, 0.24, 0.03], [2.66, 0.34, 0.05], [3.9, 0.28, -0.02]]] as const, STRAP = 0.17;
const RING = { u: 0.21, y: 2.12, r: 0.3, thick: 0.05 } as const;

/** How far inside a strap a place lies (below 0 outside), and how high in it. */
function strapAt(a: number, y: number, leaf: number): { in: number; up: number } {
  let best = { in: -9, up: 0 };
  for (const [at, end, sag] of STRAPS[leaf]!) {
    const t = (1 - a) / (1 - end), up = y - at + sag * t, tip = a < end + 0.1 ? Math.sqrt(Math.max(0, 1 - ((end + 0.1 - a) / 0.12) ** 2)) : 1, half = STRAP * (0.86 + 0.2 * t) * tip, d = half - Math.abs(up);
    if (a < 1 && d > best.in) best = { in: d, up: up / Math.max(half, 0.01) };
  }
  return best;
}
/** The nearest rivet: how far from its middle, across and up. Few and fat: three to a strap, some gone from the frame. */
function rivet(a: number, y: number, leaf: number): [number, number] | null {
  for (const [at, end, sag] of STRAPS[leaf]!) for (let k = 0; k < 3; k++) {
    const t = 0.1 + 0.36 * k, dx = (a - 1 + t * (1 - end)) * LEAF, dy = y - at + sag * t;
    if (Math.hypot(dx, dy) < 0.1) return [dx, dy];
  }
  const row = Math.round((y - FOOT - 0.2) / 0.62), dy = y - FOOT - 0.2 - row * 0.62, dx = (a - 0.075) * LEAF;
  return row >= 0 && hash2(row, leaf, 657) > 0.2 && Math.hypot(dx, dy) < 0.075 ? [dx * 1.25, dy * 1.25] : null;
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

/** The doorway's own depth: the doors stand well inside the wall, so its thickness shows, black along the top and on the side the sun comes from, lit on the other. */
function reveal(u: number, y: number, top: number): number | null {
  if (u > 0.92 || top - y < 0.17 + 0.05 * u) return of(F.dusky, y < FOOT + 0.3 ? 0.14 : 0.02);
  if (u < -0.93) return of(F.crag, brushed(0.42, u * 60, y * 7, 650));
  return null;
}

/** Drawn, not modelled: three flat darks to a leaf with a slanting stroke of light over it, ink lines for its frame and plates. No blotches, no speck of rust. */
export function doorTone(across: number, y: number): number {
  const top = doorTop(Math.min(1, Math.abs(across))), wall = reveal(across, y, top);
  if (wall !== null) return wall;
  const u = across / 0.93, a = Math.abs(u), g = u < 0 ? -1 : 1, leaf = g > 0 ? 1 : 0;
  if (beside(a, y, top)) return of(F.iron, 0);
  const ring = ringTone(a, y + 0.05 * leaf, g);
  if (ring !== null) return ring;
  // the light: the doorway's hard shade over the top and the sunny side, a slanting stroke across, the rest in the middle dark
  const drag = 0.1 * (noise2(u * 7, y * 5, 654) - 0.5), over = top - y - 0.17 < 0.3 + 0.3 * u + drag || u > 0.72 + drag + 0.03 * y;
  const slant = u * 1.5 + 0.55 - 0.32 * (y - 2.4) + 1.6 * drag, band = over ? 0 : Math.abs(slant - 0.42) < 0.32 ? 2 : slant < -0.72 ? 0 : 1;
  const pin = rivet(a, y, leaf);
  if (pin) {
    const [x, v] = [pin[0] * g, pin[1]], r = Math.hypot(x, v);
    if (r < 0.07) return of(F.iron, x + v > 0.045 && band ? 0.84 : x + v < -0.03 ? 0.1 : [0.3, 0.46, 0.62][band]!);
    if (x + v < 0.02) return of(F.iron, 0.02);
  }
  const strap = strapAt(a, y, leaf);
  if (strap.in > 0) return of(F.iron, strap.in < 0.028 ? (strap.up > 0 && band ? 0.72 : 0.02) : [0.24, 0.42, 0.58][band]!);
  if (strapAt(a + 0.02 * g, y + 0.09, leaf).in > 0) return of(F.iron, 0.03);
  const frame = Math.min((a - 0.016) * LEAF, (1 - a) * LEAF, y - FOOT, top - y), wide = 0.2 + 0.02 * leaf, lap = [3.24 + 0.05 * leaf, 1.96 - 0.06 * leaf];
  if (Math.abs(wide - frame) < 0.02) return of(F.iron, 0);
  if (frame > wide && lap.some((at) => Math.abs(y - at - 0.05 * (a - 0.5)) < 0.022)) return of(F.iron, 0);
  const plate = frame < wide ? 0.07 : y > lap[0]! ? 0.03 : y > lap[1]! ? -0.02 : 0.01;
  return of(F.iron, brushed([0.1, 0.24, 0.38][band]! + plate, u * 5, y * 1.6, 655, 10, 1.1));
}

/** A dressed stone of the surround: pale, its face hewn in planes. `side` tells a face the sun does not reach. */
export function dressedTone(part: number, u: number, v: number, edge: number, sun: number, side: boolean): number {
  const h = (k: number): number => hash2(part, k, 661), rag = 0.07 * (noise2(u * 14 + part, v * 9, 662) - 0.5);
  if (side) return of(F.dusky, brushed(0.22 + 0.12 * h(1), u * 9, v * 12, 663));
  const way = h(4) * Math.PI * 2, plane = (u - Math.sign(u) * 1.2) * 1.64 * Math.cos(way) + (v % 0.86 - 0.43) * Math.sin(way) + 3 * rag;
  if (edge + rag < 0.008) return of(F.crag, 0.2);
  // one calm pale frame for the dark doors: the left jamb a flat step darker, the keystone and the right one in the light
  const lit = u < -0.9 && part < 130 ? 0.6 : part === 131 ? 0.9 : 0.8;
  let t = lit + 0.12 * (h(2) - 0.5) + (plane > 0.12 ? 0.05 : plane < -0.14 ? -0.1 : 0);
  if (edge + rag < 0.055) t += noise2(u * 5, v * 5, 665) > 0.45 ? 0.18 : -0.24;
  return of(F.crag, brushed(clamp01(t), u * 6, v * 9, 667, 9, 1.3));
}
