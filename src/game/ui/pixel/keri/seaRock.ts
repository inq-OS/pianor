import { clamp01 } from '../paint/ease.ts';
import { fbm, hash2, noise2 } from '../paint/noise.ts';

/**
 * A rock of the open sea as the 1991 game paints them (mi2-bg-0-004, mi2-bg-1-059, mi2-bg-3-068;
 * `projects/painter/vocabulary/rocks.md`): a leaning wedge built of beds that all dip one way, most of it nearly black,
 * the beds' lips brushed pale on the side the light comes from, its edge stepped where a bed sticks out. Rocks stand in
 * groups that lean the same way (`SeaRock.dip`), a big one with small ones by it.
 */

export interface SeaRock {
  /** The column of its middle and the row of its foot, its half width and its height, in fine pixels. */
  x: number;
  foot: number;
  wide: number;
  high: number;
  /** Where its peak stands: -1 over its left end to 1 over its right. */
  lean: number;
  /** How its beds dip: rows down for each column to the right. */
  dip: number;
  seed: number;
  /** How near the viewer it stands: 0 out in the picture, 1 at its foot, where only its lips are lit. */
  near?: number;
}

/** How high the rock stands at `u` across it (-1 to 1), as a share of its height: a long back up to the peak, a steep face off it, a lower shoulder by its side. */
export function rockTop(r: SeaRock, u: number): number {
  if (u <= -1 || u >= 1) return 0;
  const peak = r.lean * 0.55;
  const rise = u < peak ? (u + 1) / (peak + 1) : (1 - u) / (1 - peak);
  const steep = (u < peak) === (r.lean > 0) ? 0.95 : 0.42;
  const main = Math.min(1, 1.2 * rise ** steep);
  // the shoulder: a second, lower block on the long side
  const at = peak - Math.sign(r.lean || 1) * (0.7 + 0.2 * hash2(r.seed, 1, 451)), low = (0.42 + 0.2 * hash2(r.seed, 2, 451)) * clamp01(1.4 - Math.abs(u - at) * 3.2);
  return Math.max(main, low) * (0.94 + 0.12 * noise2(u * 5 + 9, r.seed, 452));
}

/** Paints the rock from a run of stone, nearly black to pale, with the light from `side` (-1 the left, 1 the right). */
export function seaRock(put: (x: number, y: number, colour: number) => void, stone: readonly number[], side: number, r: SeaRock): void {
  const { wide, high, seed } = r, last = stone.length - 1;
  const thick = Math.max(2.6, Math.min(9, 1.6 + wide * 0.13));
  const of = (t: number): number => stone[Math.round(clamp01(t) * last)]!;
  /** Which bed a pixel lies in, and how far down it (0 its lip, 1 its foot): the beds bow a little and are of unlike thickness. */
  const bedAt = (x: number, y: number): number => {
    const dx = x - r.x;
    const s = (y - r.foot - r.dip * dx + (dx * dx * 0.12) / wide + (noise2(x / (wide * 0.5 + 3), y / 14, seed + 453) - 0.5) * thick * 1.5) / thick;
    return s + 0.32 * Math.sin(s * 1.7 + seed);
  };
  /** Across the rock at a row: the whole of it leans, more the higher it stands for its width. */
  const across = (x: number, y: number): number => (x - r.x) / wide - r.lean * 0.16 * (high / wide) * ((r.foot - y) / high);
  // each bed sticks out or lies back a little: the rock's edge is stepped
  const jut = (k: number): number => (hash2(k, seed, 454) - 0.5) * 0.2;
  const inside = (x: number, y: number): boolean => {
    const u = across(x, y);
    return r.foot - y <= high * rockTop(r, u * (1 + jut(Math.floor(bedAt(x, y)))) + 0.03 * Math.sin(y / 3 + seed));
  };
  for (let y = Math.floor(r.foot - high * 1.1); y <= r.foot; y++) for (let x = Math.floor(r.x - wide * 1.8); x <= r.x + wide * 1.8; x++) {
    if (!inside(x, y)) continue;
    const u = across(x, y), up = (r.foot - y) / high, s = bedAt(x, y), k = Math.floor(s), f = s - k;
    // the lit side ends in a line that every bed shifts: tongues of light run into the dark along the beds
    const lit = u * side + 0.12 - 0.3 * (r.near ?? 0) + 0.2 * (up - 0.4) + (hash2(k, seed, 455) - 0.5) * 0.75 + (noise2(x / 6, y / 4, 456) - 0.5) * 0.35;
    const open = !inside(x, y - 1), edge = !inside(x + side, y), brush = fbm((x + r.dip * y) / 7, (y - r.dip * x) / 1.4, 2, seed + 457) - 0.5;
    let t: number;
    if (lit > 0) {
      // down a bed: its pale lip, its face, the black under it
      t = (f < 0.3 ? 0.86 : f < 0.72 ? 0.6 : 0.24) - (lit < 0.18 ? 0.16 : 0) + brush * 0.5 - (1 - up) * 0.12;
      if (f > 0.86 && noise2(x / 5, k, 458) > 0.3) t = 0;
    } else {
      t = 0.05 + brush * 0.16;
      // the shade: a thin stroke of a lip now and then
      if (f < 0.24 && noise2(x / 7, k * 3 + seed, 459) > 0.55) t = 0.27 + brush * 0.3;
    }
    // a joint across the beds, here and there
    if (wide > 10 && Math.abs(((x - r.x + (y - r.foot) * 0.35) / (wide * 0.62) + 7.3 + hash2(k, seed, 460)) % 1) < 0.03 && f > 0.15 && hash2(k, seed, 464) > 0.45) t = Math.min(t, 0.08);
    if ((open || edge) && lit > -0.25) t = Math.max(t, 0.82 + brush * 0.3);
    if (y > r.foot - 2 - high * 0.05) t = Math.min(t, 0.12);
    put(x, y, of(t));
  }
}
