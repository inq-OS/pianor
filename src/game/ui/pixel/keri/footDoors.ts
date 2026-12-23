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
const STRAPS = [[[1.36, 0.22, 0.16], [2.66, 0.42, -0.07], [3.84, 0.3, 0.15]], [[1.14, 0.5, -0.06], [2.72, 0.46, 0.13], [3.92, 0.2, -0.08]]] as const, STRAP = 0.17;
/** The two rings: the right one is the larger, and hangs askew. */
const RINGS = [{ u: 0.24, y: 2.2, r: 0.25, thick: 0.05, swing: 0 }, { u: 0.25, y: 2.08, r: 0.36, thick: 0.06, swing: 0.1 }] as const;
/** The keyhole, far too big for any key one has seen, and its cover swung aside. */
const KEY = { u: 0.25, y: 1.38 } as const;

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
/** The ring to pull on, its boss and its shade; null beside them. In two tones, as iron is drawn, not shaded round. */
function ringTone(a: number, y: number, leaf: number): number | null {
  const { u, y: high, r, thick, swing } = RINGS[leaf]!, x = (a - u) * LEAF * (leaf ? 1 : -1), dx = x - swing, dy = y - high, far = Math.hypot(dx * 1.06, dy), round = Math.abs(far - r);
  const boss = Math.hypot(x, dy - r);
  if (boss < 0.12) return of(F.iron, boss > 0.095 ? 0.02 : x + dy - r > 0.02 ? 0.66 : 0.3);
  if (round < thick) return of(F.iron, round > thick - 0.016 && dx + dy < 0 ? 0.02 : dx * 0.5 + dy > 0.06 ? 0.78 : 0.4);
  return Math.abs(Math.hypot(dx + 0.06, dy + 0.08) - r) < thick ? of(F.iron, 0.03) : null;
}
/** The keyhole of the right leaf: a black hole with a pale worn lip, and the cover that hangs beside it from one pin. */
function keyTone(a: number, y: number): number | null {
  const x = (a - KEY.u) * LEAF, v = y - KEY.y, hole = Math.min(Math.hypot(x, v) - 0.1, Math.max(Math.abs(x) - 0.04 - 0.18 * Math.max(0, -v), v, -v - 0.32));
  if (hole < 0) return of(F.iron, 0);
  // the cover: a drop of iron that has swung to the right about its pin over the hole
  const px = x - 0.03, py = v - 0.19, c = Math.cos(1.0), s = Math.sin(1.0), along = px * s - py * c, side = px * c + py * s, wide = 0.05 + 0.24 * Math.max(0, along);
  if (Math.hypot(px, py) < 0.034) return of(F.iron, 0.9);
  if (along > -0.05 && along < 0.36 && Math.abs(side) < Math.min(wide, 0.62 * Math.sqrt(Math.max(0, 0.36 - along)))) return of(F.iron, Math.abs(side) > Math.min(wide, 0.62 * Math.sqrt(Math.max(0, 0.36 - along))) - 0.022 ? 0.03 : side > 0.02 ? 0.62 : 0.46);
  return hole < 0.032 ? of(F.iron, x + v > -0.02 ? 0.72 : 0.34) : null;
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
export function doorTone(across: number, high: number): number {
  const top = doorTop(across), wall = reveal(across, high, top);
  if (wall !== null) return wall;
  // the leaves are of two widths and have swollen: their edges and plates bow; the right one has sunk on its hinges
  const seam = 0.09 + 0.018 * Math.sin(high * 1.9 + 0.4) + 0.012 * (noise2(high * 2.4, 3, 652) - 0.5), leaf = across > seam ? 1 : 0, g = leaf ? 1 : -1, a = leaf ? (across - seam) / (0.92 - seam) : (seam - across) / (0.93 + seam), u = a * g;
  const y = high + (leaf ? 0.09 * (1 - a) + 0.02 : -0.03 * (1 - a)) + 0.035 * Math.sin(a * 4 + leaf * 2 + high);
  if (beside(a, y, top - (leaf ? 0.05 : 0))) return of(F.iron, 0);
  const ring = ringTone(a, y, leaf) ?? (leaf ? keyTone(a, y) : null);
  if (ring !== null) return ring;
  // the light: the doorway's hard shade over the top and the sunny side, a slanting stroke across, the rest in the middle dark
  const drag = 0.1 * (noise2(u * 7, y * 5, 654) - 0.5), over = top - y - 0.17 < 0.3 + 0.3 * u + drag || u > 0.72 + drag + 0.03 * y;
  const slant = u * 1.5 + 0.55 - 0.32 * (y - 2.4) + 1.6 * drag, band = over ? 0 : Math.abs(slant - 0.42) < 0.32 ? 2 : slant < -0.72 ? 0 : 1;
  const pin = rivet(a, y, leaf);
  if (pin) {
    // a flat dark dot; a few have a fleck of light
    const x = pin[0] * g, v = pin[1];
    if (Math.hypot(x, v) < 0.066) return of(F.iron, x + v > 0.034 && band && hash2(Math.round(y * 3), leaf, 658) > 0.35 ? 0.86 : 0.05);
  }
  const strap = strapAt(a, y, leaf);
  if (strap.in > 0) return of(F.iron, strap.in < 0.03 && strap.up < 0 ? 0.02 : [0.26, 0.42, 0.56][band]!);
  if (strapAt(a + 0.01 * g, y + 0.05, leaf).in > 0) return of(F.iron, 0.03);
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
  if (edge + rag < 0.004) return of(F.crag, 0.2);
  // one calm pale frame for the dark doors: the left jamb a flat step darker, the keystone and the right one in the light
  const lit = u < -0.9 && part < 130 ? 0.6 : part === 131 ? 0.9 : 0.8;
  let t = lit + 0.12 * (h(2) - 0.5) + (plane > 0.12 ? 0.05 : plane < -0.14 ? -0.1 : 0);
  if (edge + rag < 0.05 && noise2(u * 5, v * 5, 665) > 0.56) t -= 0.2;
  return of(F.crag, brushed(clamp01(t), u * 6, v * 9, 667, 9, 1.3));
}
