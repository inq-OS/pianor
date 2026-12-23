import { clamp01, smoothstep } from '../paint/ease.ts';
import { fbm, hash2, noise2 } from '../paint/noise.ts';
import { brushed, F, of } from './footInks.ts';
import { DOOR, FIELD_STONES, HOOPS, SUN, TOP, WINDOW } from './footSet.ts';

/**
 * The lighthouse's wall seen from its foot, as it stands since its repair: even courses of pale limestone, no two stones of
 * one tone, sound joints of paler mortar, thin steel hoops. No cracks, no gaps and no moss. The light lies on it in a few
 * flat tones (`docs/art-direction.md` rules 12 and 23).
 */

/** The heights of the courses' joints: even, a little taller higher up, so that they still read from below. */
const COURSES: readonly number[] = (() => {
  const at = [0];
  for (let i = 0; at[at.length - 1]! < TOP + 1; i++) at.push(at[at.length - 1]! + 0.13 + 0.012 * at[at.length - 1]! + 0.03 * hash2(i, 1, 611));
  return at;
})();

/** The stone at a place: which one, and how far the place is from its edges in metres. */
interface Stone { id: number; row: number; left: number; right: number; under: number; over: number }
function stoneAt(turn: number, height: number): Stone {
  // laid by hand: a course wavers by a finger's width, and no two stones are of a width
  const y = Math.max(0, height + 0.018 * (noise2(turn * 9, height * 1.4, 613) - 0.5));
  let row = 0;
  while (COURSES[row + 1]! < y) row++;
  const wide = (0.29 + 0.015 * COURSES[row]! + 0.12 * hash2(row, 2, 615)) / 8.2, along = turn / wide + hash2(row, 3, 615) * 7, k = Math.floor(along);
  const joint = (i: number): number => i + 0.46 * (hash2(i, row, 616) - 0.5);
  const id = along < joint(k) ? k - 1 : along > joint(k + 1) ? k + 1 : k;
  return { id, row, left: (along - joint(id)) * wide * 8.2, right: (joint(id + 1) - along) * wide * 8.2, under: y - COURSES[row]!, over: COURSES[row + 1]! - y };
}

/** What the wall is asked at a pixel: its place, the size of a pixel there in metres across and up, and whether something's shade lies on it. */
export interface WallSpot { turn: number; y: number; wide: number; tall: number; cast: boolean }

/** The sun on a face that looks `turn`. */
const sunOn = (turn: number): number => Math.cos(turn) * SUN[0] + Math.sin(turn) * SUN[2] + 0.03;

/** The arched window: small panes in a dark frame, deep in the wall, with a stone sill; or null beside it. */
function windowTone({ turn, y, cast }: WallSpot): number | null {
  const u = (turn - DOOR) / WINDOW.half, a = Math.abs(u), top = WINDOW.spring + WINDOW.rise * (1 - u * u);
  const stone = (t: number): number => of(cast ? F.dusky : F.crag, t);
  if (a < 1.3 && y < WINDOW.from && y > WINDOW.from - 0.2) return stone(y > WINDOW.from - 0.13 ? 0.95 : 0.24);
  if (a > 1 || y < WINDOW.from || y > top) {
    // the arch's own stones, set on edge
    const ring = a < 1.22 && y > WINDOW.spring - 0.05 && y < top + 0.36 + (a > 1 ? 0.1 : 0);
    return ring ? stone(((u + 1.22) / 0.34) % 1 < 0.14 ? 0.92 : 0.6 + 0.14 * hash2(Math.floor((u + 1.22) / 0.34), 1, 620)) : null;
  }
  // the wall's thickness: dark over the window and on the sun's side, lit on the other
  if (top - y < 0.26 || u > 0.8) return of(F.dusky, 0.06);
  if (u < -0.84) return of(F.crag, 0.62);
  const v = (y - WINDOW.from) / (WINDOW.spring - WINDOW.from), x = (u + 0.84) / 1.64;
  if (x < 0.1 || x > 0.9 || v < 0.07 || Math.abs(x - 0.5) < 0.05 || Math.abs(v - 0.37) < 0.035 || Math.abs(v - 0.67) < 0.035) return of(F.iron, 0.12);
  return of(F.sky, 0.12 + 0.5 * v + (x > 0.5 ? 0.1 : 0)); // the sky in the panes
}

/** A hoop: a thin band of steel with a bright upper edge, joined here and there by a pair of clamps. */
function hoopTone({ turn, y, tall }: WallSpot, lit: boolean): number | null {
  for (const [k, hoop] of HOOPS.entries()) {
    const up = y - hoop, clamp = Math.abs((((turn + 0.09 * k) / 0.3) % 1) - 0.5) < 0.055, half = clamp ? 0.075 : 0.036;
    if (Math.abs(up) > Math.max(half, tall)) continue;
    if (clamp && Math.abs((((turn + 0.09 * k) / 0.3) % 1) - 0.5) < 0.012) return of(F.iron, 0.9);
    return of(F.iron, up > half - Math.max(0.028, tall) ? (lit ? 0.84 : 0.46) : lit ? 0.42 : 0.2);
  }
  return null;
}
/** The thin shade a hoop throws on the stones under it. */
const underHoop = (y: number): boolean => HOOPS.some((h) => y < h && y > h - 0.1);

/** The row of rounded field stones, bedded in mortar: a stone's tone, or null for the mortar between them. */
function fieldStone(turn: number, y: number, dark: boolean): number | null {
  const wide = 0.041, at = turn / wide, k = Math.floor(at), h = (n: number): number => hash2(k, n, 630), high = (y - FIELD_STONES.from) / (FIELD_STONES.to - FIELD_STONES.from) - 0.5 - 0.24 * (h(5) - 0.5);
  // broken boulders: more square than round, no two of a size, some left out
  const x = Math.abs(at - k - 0.5 - 0.1 * (h(6) - 0.5)) / (0.3 + 0.2 * h(1)), v = Math.abs(high) / (0.26 + 0.18 * h(7));
  if (x ** 3 + v ** 3 + 0.5 * (noise2(turn * 110, y * 13, 631) - 0.5) > 1 || h(2) > 0.84) return null;
  return of(dark ? F.dusky : h(3) > 0.6 ? F.moor : F.crag, (dark ? 0.16 : 0.42) + 0.22 * high + 0.16 * (h(4) - 0.3));
}

/** How large the brush is at a height, so that a stroke keeps its size on the picture; it changes at a hoop. */
const brushAt = (y: number): number => (y < HOOPS[0] ? 1 : y < HOOPS[1] ? 0.7 : y < HOOPS[2] ? 0.5 : 0.36);

/** Whether mortar shows at a place. Where a course is only a few pixels high, some joints run together. */
function mortar(s: Stone, { turn, y, wide, tall }: WallSpot): boolean {
  const thick = 0.011 + 0.008 * noise2(turn * 40, y * 7, 646), far = tall > 0.045;
  if (s.under < Math.max(thick, tall * 0.52)) return !far || noise2(turn * 13, y * 3, 647) > 0.36;
  return s.left < Math.max(thick, wide * 0.52) && (!far || hash2(s.id, s.row, 648) > 0.3);
}

export function wallTone(spot: WallSpot): number {
  const { turn, y, cast } = spot, k = brushAt(y), along = turn * 30 * k, up = y * 20 * k;
  // the light: three flat strengths, their borders dragged along the courses by the brush; the wall turns away at its far edge
  const sun = sunOn(turn) + 0.3 * (0.6 * noise2(along / 3, up / 1.6, 626) + 0.4 * noise2(along, up, 658) - 0.5);
  const away = turn + 0.07 * (noise2(along / 2, up / 2, 659) - 0.5) > 2.99, dark = cast || sun < 0.02 || away;
  const other = windowTone(spot) ?? hoopTone(spot, !dark);
  if (other !== null) return other;
  const s = stoneAt(turn, y), h = (n: number): number => hash2(s.id * 7 + n, s.row, 625);
  let t = away ? 0.4 : dark ? (sun < -0.4 ? 0.22 : sun < -0.12 ? 0.32 : 0.42) : sun < 0.28 ? 0.62 : sun < 0.55 ? 0.71 : 0.78;
  // broad weather: whole stretches a shade warmer or greyer, and the foot that takes the rain's splash
  t += 0.1 * (fbm(turn * 3, y * 0.35, 3, 624) - 0.5) - 0.14 * smoothstep(0.5, 0.05, y + 0.4 * (noise2(turn * 20, y * 3, 628) - 0.5)) - (underHoop(y) ? 0.14 : 0);
  const run = dark ? F.dusky : F.crag;
  if (y > FIELD_STONES.from && y < FIELD_STONES.to) return fieldStone(turn, y, dark) ?? of(run, clamp01(t + 0.1));
  if (mortar(s, spot)) return of(run, clamp01(t + (dark ? 0.13 : 0.15)));
  t += (dark ? 0.12 : 0.17) * (h(2) - 0.6) - (h(3) > 0.88 ? 0.08 : 0);
  // a stone's own relief, seen near by: its foot in a thin shade, its upper edge a little brighter
  if (y < HOOPS[1]) {
    const edge = 0.012 + 0.014 * noise2(turn * 70, y * 9, 645);
    if (s.under < 0.02 + edge) t -= dark ? 0.08 : 0.14;
    else if (s.right < edge) t -= 0.08;
    else if (s.over < edge) t += 0.05;
  }
  const old = !dark && h(4) > 0.965;
  return of(old ? F.moor : run, brushed(clamp01(old ? t + 0.08 : t), along * 1.4, up * 1.6, 654, 9, 1.1));
}

/** The iron lip on the wall's top, in curved plates: its underside. */
const LIP_PLATE = 0.17;
export function underTone(turn: number, y: number): number {
  const at = turn / LIP_PLATE, over = at - Math.floor(at);
  if (over < 0.03) return of(F.iron, 0);
  return of(F.iron, 0.08 + 0.12 * smoothstep(15.5, 15.72, y) + 0.06 * hash2(Math.floor(at), 1, 641));
}
/** Its face, which the sun reaches: a lap and two bolts where plates meet, a worn pale upper edge. */
export function rimTone(turn: number, y: number): number {
  const at = turn / LIP_PLATE, over = at - Math.floor(at), sun = sunOn(turn) + 0.3 * (noise2(turn * 24, y * 8, 645) - 0.5);
  if (over < 0.03) return of(F.iron, 0.04);
  if (y > 15.94) return of(F.iron, sun > 0.1 ? 0.86 : 0.5);
  if (over < 0.1 && y > 15.8 && y < 15.9) return of(F.iron, sun > 0.1 ? 0.8 : 0.42);
  return of(F.iron, brushed((sun > 0.4 ? 0.5 : sun > 0.05 ? 0.4 : 0.22) + 0.1 * (hash2(Math.floor(at), 3, 643) - 0.5), turn * 30, y * 16, 644));
}
