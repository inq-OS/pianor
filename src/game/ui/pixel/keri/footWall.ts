import { clamp01, smoothstep } from '../paint/ease.ts';
import { fbm, hash2, noise2 } from '../paint/noise.ts';
import { F, of } from './footInks.ts';
import { DEG, DOOR, HOOPS, SUN, TOP, WINDOW } from './footSet.ts';

/**
 * The lighthouse's old wall seen from its foot: courses of worn limestone, no two alike. A painter's wall and no plan of
 * one: its joints open here and close there, whole stretches run together into one worn face, and the light goes stone by
 * stone (`docs/art-direction.md` rules 12 and 23; the 1991 mansion's wall, mi2-bg-1-053, and the harbour town's, mi2-bg-2-027).
 */

/** The heights of the courses' joints: two tall ones in the base, then lower ones, uneven. */
const COURSES: readonly number[] = (() => {
  const at = [-0.6, 0, 0.5, 1.02];
  for (let i = 0; at[at.length - 1]! < TOP + 1; i++) at.push(at[at.length - 1]! + (0.24 + 0.17 * hash2(i, 1, 611)) * (i < 9 ? 1.15 : 1));
  return at;
})();

/** Where the wall was built up again: its stones are small, even and pale. Above 0 inside it. */
export function mended(turn: number, y: number): number {
  const t = clamp01((y - 1.2) / 14.5), middle = (66 + 22 * t + 5 * Math.sin(t * 5)) * DEG;
  return 19 * DEG * (0.75 + 0.5 * t) - Math.abs(turn - middle) + 0.035 * (hash2(Math.floor(y / 0.26), 3, 612) - 0.5);
}

/** The stone at a place: which one, its middle's turn, and how far the place is from its edges in metres. */
interface Stone { id: number; row: number; turn: number; left: number; right: number; under: number; over: number; high: number; neat: boolean }
function stoneAt(turn: number, height: number): Stone {
  const neat = mended(turn, height) > 0;
  const y = height + (neat ? 0.015 : 0.09) * (noise2(turn * 7, height * 0.7, 613) - 0.5) + (neat ? 0 : 0.03) * (noise2(turn * 31, height * 3, 614) - 0.5);
  let row = 0, low = 0, high = 1;
  if (neat) { row = Math.floor(y / 0.235) + 1000; low = (row - 1000) * 0.235; high = low + 0.235; }
  else { while (COURSES[row + 1]! < y) row++; low = COURSES[row]!; high = COURSES[row + 1]!; }
  const wide = (neat ? 0.4 : row < 3 ? 0.98 : 0.5 + 0.24 * hash2(row, 2, 615)) / 8.2, shift = hash2(row, 3, 615) * 7;
  const along = turn / wide + shift, k = Math.floor(along);
  // each joint stands off its place, so no two stones are of a width; it leans a little too
  const joint = (i: number): number => i + (neat ? 0.12 : 0.62) * (hash2(i, row, 616) - 0.5) + (neat ? 0 : 0.16) * (hash2(i, row, 617) - 0.5) * ((y - low) / (high - low));
  const id = along < joint(k) ? k - 1 : along > joint(k + 1) ? k + 1 : k, a = joint(id), b = joint(id + 1);
  return { id, row, turn: ((a + b) / 2 - shift) * wide, left: (along - a) * wide * 8.2, right: (b - along) * wide * 8.2, under: y - low, over: high - y, high: high - low, neat };
}

/** What the wall is asked at a pixel: its place, the size of a pixel there in metres across and up, and whether something's shade lies on it. */
export interface WallSpot { turn: number; y: number; wide: number; tall: number; cast: boolean; x: number; row: number }

/** The sun on a face that looks `turn`. */
const sunOn = (turn: number): number => Math.cos(turn) * SUN[0] + Math.sin(turn) * SUN[2] + 0.03;

/** The barred window: a deep hole with a pale stone frame, or null beside it. */
function windowTone({ turn, y, cast }: WallSpot): number | null {
  const x = turn - DOOR, a = Math.abs(x);
  if (a > WINDOW.frame || y < WINDOW.low || y > WINDOW.high) return null;
  if (a > WINDOW.half || y < WINDOW.from || y > WINDOW.to) {
    const cut = y < WINDOW.from ? 0.86 : y > WINDOW.to ? 0.6 : x > 0 ? 0.74 : 0.66;
    const seam = (Math.abs(y - 4.3) < 0.012 && a > WINDOW.half) || a > WINDOW.frame - 0.002 || y < WINDOW.low + 0.02;
    return of(cast ? F.dusky : F.crag, seam ? 0.2 : cut + 0.1 * (noise2(turn * 200, y * 14, 620) - 0.5));
  }
  // the reveal on the sunless side, then the dark, then the bars before it
  const bar = ((a + 0.0078) % 0.0155) - 0.0078, across = Math.abs(y - 4.28) < 0.022;
  if (Math.abs(bar) < 0.0021) return of(F.iron, bar > 0.0004 ? 0.72 : 0.3);
  if (across) return of(F.iron, y > 4.285 ? 0.6 : 0.24);
  if (x < -0.024) return of(F.tan, 0.42);
  if (y > WINDOW.to - 0.07) return of(F.dusky, 0.24);
  return of(F.dusky, 0.02 + 0.08 * noise2(turn * 300, y * 9, 621));
}

/** A hoop: a flat band of iron, a pale upper edge, its own shade on the stones under it. */
function hoopTone({ turn, y, tall }: WallSpot, sun: number): number | null {
  for (const [k, hoop] of HOOPS.entries()) {
    const up = y - hoop - 0.03 * (noise2(turn * 5, k, 622) - 0.5);
    if (up < 0 || up > 0.18) continue;
    if (up > 0.18 - Math.max(0.03, tall)) return of(F.iron, sun > 0.05 ? 0.78 : 0.4);
    if (Math.abs(((turn / 0.17 + k * 0.4) % 1) - 0.5) < 0.012) return of(F.iron, 0.04);
    return of(F.iron, (sun > 0.05 ? 0.34 : 0.16) + 0.14 * (noise2(turn * 40, up * 20, 623) - 0.5) - (up < 0.05 ? 0.12 : 0));
  }
  return null;
}
const underHoop = (y: number): boolean => HOOPS.some((h) => y < h && y > h - 0.13);

/** How worn the wall is at a place: where it is high its stones have run together into one face. */
const wornAt = (turn: number, y: number): number => fbm(turn * 3.6 + 4, y * 0.42, 3, 624);

/** Where the stone's joints lie open, and how its face is worked: added to its tone, or a joint's own tone. */
function jointTone(s: Stone, { turn, y, wide, tall }: WallSpot, dark: boolean, worn: number): { add: number; joint?: number } {
  const lip = Math.max(0.026, tall), side = Math.max(0.026, wide), open = noise2(turn * 17, y * 3.1, 631);
  if (s.over < Math.max(0.02, tall * 0.62)) return open > 0.24 - 0.5 * worn ? { add: 0, joint: dark ? 0.03 : open > 0.5 ? 0.06 : 0.2 } : { add: -0.12 };
  if (s.left < Math.max(0.018, wide * 0.62)) return open > 0.36 - 0.4 * worn ? { add: 0, joint: dark ? 0.04 : open > 0.6 ? 0.1 : 0.26 } : { add: -0.1 };
  // light catches a stone's top and its right side; its foot and its left side sink, in two flat planes that meet askew
  let add = 0;
  if (s.over < lip * 2.3) add += dark ? 0.09 : 0.15;
  if (s.right > side && s.right < side * 2.3) add += dark ? 0.05 : 0.1;
  const skew = 0.5 * hash2(s.id, s.row, 637) - 0.25;
  if (s.under / s.high < 0.3 + skew * (s.left / (s.left + s.right) - 0.5) * 2) add -= 0.1;
  if (s.left < 0.09 + 0.05 * (noise2(y * 14, s.id, 638) - 0.5)) add -= 0.08;
  // the mason's hammer: a face of two or three planes that meet along broken lines
  if (!s.neat && s.high > tall * 9) {
    const a = s.left / (s.left + s.right) - 0.5, b = s.under / s.high - 0.5, bent = 0.22 * (noise2(turn * 40, y * 9, 640) - 0.5);
    for (const k of [1, 2]) {
      const way = hash2(s.id * 3 + k, s.row, 641) * Math.PI * 2, d = a * Math.cos(way) + b * Math.sin(way) + bent - 0.12 - 0.16 * hash2(s.id, s.row * 3 + k, 642);
      if (d > 0) add += (k === 1 ? 0.12 : -0.13) * (dark ? 0.6 : 1);
      if (Math.abs(d) < 0.014 && noise2(turn * 60, y * 20, 643) > 0.4) add -= 0.13;
    }
  }
  return { add };
}

/** The top of the base course, where it steps back to the wall. */
const onLedge = (y: number): boolean => y > 0.95 && y < 1.07;

/** What weather and brush add to a stone's tone. */
function weather(s: Stone, turn: number, y: number, brush: number): number {
  // the weather: tongues of damp from the rim and the hoops, and the foot that never dries
  const tongue = noise2(turn * 34, y * 0.35, 627) * noise2(turn * 90, y * 0.8, 628);
  const damp = 0.24 * smoothstep(0.44, 0.62, tongue) * smoothstep(1.5, 5, y) + 0.22 * smoothstep(0.6, 0.05, y + 0.5 * brush);
  // the brush inside a stone: dabs that lie along it, chipped hollows
  const dab = noise2(turn * 46, y * 13, 629) - 0.5, chip = fbm(turn * 52 + 9, y * 13, 3, 630) + 0.12 * (noise2(turn * 5, y, 644) - 0.5);
  return 0.18 * dab + 0.14 * brush - (chip > 0.71 && !s.neat ? 0.15 : 0) - damp;
}
/** Moss sits in the joints, low down and out of the sun, in single dabs. */
function mossy(s: Stone, turn: number, y: number, dark: boolean): boolean {
  if (s.neat || y > 6) return false;
  const wet = fbm(turn * 9, y * 1.3, 2, 635) - (dark ? 0 : 0.05) + 0.12 * smoothstep(2.6, 0, y) + (dark ? 0.05 : 0), seat = Math.min(s.over, s.left * 1.6);
  return wet > 0.6 && seat < 0.075 * (wet - 0.5) * 4 * hash2(Math.floor(turn * 330), Math.floor(y * 42), 639);
}

export function wallTone(spot: WallSpot): number {
  const { turn, y, wide, cast } = spot;
  const other = windowTone(spot) ?? hoopTone(spot, cast ? -1 : sunOn(turn));
  if (other !== null) return other;
  const s = stoneAt(turn, y), h = (k: number): number => hash2(s.id * 7 + k, s.row, 625);
  // stretches of the wall have run together into one worn face, more of them high up
  const worn = s.neat ? 0 : smoothstep(0.55, 0.64, wornAt(turn, y) + 0.1 * (h(3) - 0.5) - 0.1 * smoothstep(3.5, 1, y));
  // the light goes stone by stone; the brush drags its border along the courses
  const brush = fbm(turn * 11, y * 4.2, 3, 626) - 0.5, sun = sunOn(s.turn) + 0.2 * (h(1) - 0.5) + 0.16 * brush;
  const dark = cast || sun < 0.02 || (underHoop(y) && !s.neat && brush < 0.2);
  // broad planes of light: three flat strengths, no falling off
  let t = dark ? (sun < -0.4 ? 0.17 : sun < -0.12 ? 0.28 : 0.38) : sun < 0.28 ? 0.5 : sun < 0.55 ? 0.64 : 0.76;
  t += (s.neat ? 0.08 : 0.22) * (h(2) - 0.5);
  t += weather(s, turn, y, brush);
  if (worn < 0.6) {
    const { add, joint } = jointTone(s, spot, dark, worn);
    t = joint ?? t + add;
  }
  if (onLedge(y) && !dark) t = Math.max(t, 0.8 + 0.2 * brush);
  // a crack that wanders over a few courses
  const crack = Math.abs(noise2(turn * 7 + 0.5 * noise2(y * 2.2, 5, 632), y * 0.55, 633) - 0.5);
  if (!s.neat && crack < 0.004 && noise2(turn * 3, y * 0.6, 634) > 0.72) t = 0.06;
  // the seam between the old wall and the new
  if (Math.abs(mended(turn, y)) < Math.max(0.0035, wide / 8)) t = Math.min(t, dark ? 0.03 : 0.1);
  if (mossy(s, turn, y, dark)) return of(F.bush, (dark ? 0.14 : 0.2) + 0.42 * clamp01(t));
  if (dark) return of(F.dusky, clamp01(t));
  return h(4) > (s.neat ? 0.95 : 0.84) && t > 0.24 ? of(F.tan, clamp01(t - 0.02)) : of(F.crag, clamp01(t + 0.03));
}

/** The rim's underside: great slabs side by side, all in the shade, the ground's light on them. */
export function underTone(turn: number, y: number): number {
  const at = turn / 0.115 + 0.2 * hash2(Math.floor(turn / 0.115), 1, 640), k = Math.floor(at), over = at - k;
  if (over < 0.045) return of(F.dusky, 0.02);
  const t = 0.2 + 0.1 * (hash2(k, 2, 641) - 0.5) + 0.16 * smoothstep(15.65, 15.9, y) + 0.12 * (noise2(turn * 60, y * 9, 642) - 0.5) + (over > 0.9 ? 0.07 : 0);
  return of(F.dusky, t);
}
/** Its lip, which the sun reaches. */
export function rimTone(turn: number, y: number, cast: boolean): number {
  const at = turn / 0.115 + 0.2 * hash2(Math.floor(turn / 0.115), 1, 640), k = Math.floor(at), over = at - k, sun = sunOn((k + 0.5) * 0.115);
  if (over < 0.05) return of(F.dusky, 0.08);
  const t = 0.1 * (hash2(k, 3, 643) - 0.5) + 0.14 * (noise2(turn * 50, y * 12, 644) - 0.5) + (y > 16.3 ? 0.1 : 0);
  return cast || sun < 0.1 ? of(F.dusky, 0.46 + t) : of(F.crag, (sun < 0.5 ? 0.68 : 0.8) + t);
}
