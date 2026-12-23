import { clamp01, smoothstep } from '../paint/ease.ts';
import { fbm, hash2, noise2 } from '../paint/noise.ts';
import { brushed, F, of } from './footInks.ts';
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
  if (x < -0.024) return of(F.moor, 0.42);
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

/** The top of the base course, where it steps back to the wall. */
const onLedge = (y: number): boolean => y > 0.95 && y < 1.07;
/** How large the brush is at a height, so that a stroke keeps its size on the picture; it changes at a hoop. */
const brushAt = (y: number): number => (y < 4.3 ? 1 : y < 7.45 ? 0.66 : y < 10.75 ? 0.46 : 0.36);

/** The planes of a stone's hewn face, and the light on its edges: added to its tone. */
function faceOf(s: Stone, turn: number, y: number, dark: boolean): number {
  const k = brushAt(y), rag = 0.05 * (noise2(turn * 90 * k, y * 11 * k, 640) - 0.5) / k, a = s.left / (s.left + s.right) - 0.5, b = s.under / s.high - 0.5;
  let add = 0;
  if (!s.neat) for (const n of [1, 2]) {
    const way = hash2(s.id * 3 + n, s.row, 641) * Math.PI * 2, d = a * Math.cos(way) + b * Math.sin(way) + 3 * rag - 0.1 - 0.2 * hash2(s.id, s.row * 3 + n, 642);
    if (d > 0) add += (n === 1 ? 0.17 : -0.22) * (dark ? 0.55 : 1);
    // where two planes meet the hammer left a broken edge, dark with a pale lip
    if (y < 7 && Math.abs(d) < 0.03 && noise2(turn * 30, y * 6 + n * 9, 656) > 0.5) add += d < 0 ? -0.3 : 0.12;
  }
  // the brush leaves a short pale dash where an edge takes the light, and lets the stone's foot sink
  const dash = noise2(turn * 26 * k, y * 7 + s.row, 645);
  if (s.over + rag < 0.05 / k && dash > 0.5) add += dark ? 0.12 : 0.26;
  else if (s.right + rag < 0.035 / k && dash > 0.62) add += dark ? 0.08 : 0.2;
  if (s.under - rag < 0.045 / k && dash < 0.56) add -= 0.2;
  return add;
}

/** The joint at a place, from 0 (shut: only the stones' own tones tell them apart) to 1 (a black hollow), thick here and thin there. */
function jointAt(s: Stone, { turn, y, wide, tall }: WallSpot, worn: number): number {
  const k = brushAt(y), press = fbm(turn * 11 * k, y * 1.9, 2, 646) - 0.25 * worn - (s.neat ? 0.06 : 0) + 0.07 * smoothstep(4.5, 1.5, y), side = noise2(turn * 23 * k + 7, y * 2.6, 647) - 0.3 * worn + 0.1 * smoothstep(4.5, 1.5, y);
  const deep = 0.05 * Math.max(0, press - 0.42) + 0.034 * Math.max(0, noise2(turn * 60, y * 9, 648) - 0.55);
  if (press > 0.4 && s.over < Math.max(0.012 + deep * 2.4, tall * 0.55)) return press > 0.5 ? 1 : 0.6;
  if (side > 0.47 && s.left < Math.max(0.01 + deep * 2, wide * 0.55)) return side > 0.6 ? 1 : 0.6;
  // a corner that broke away long ago
  return !s.neat && hash2(s.id, s.row, 649) > 0.8 && s.over + s.left * 0.8 < 0.085 + 0.09 * (noise2(turn * 80, y * 12, 650) - 0.5) ? 1 : 0;
}

/** Tongues of damp from the rim and the hoops, and the foot that never dries. */
const damp = (turn: number, y: number): number => 0.3 * smoothstep(0.42, 0.6, noise2(turn * 34, y * 0.35, 627) * noise2(turn * 90, y * 0.8, 628)) * smoothstep(1.5, 5, y) + 0.3 * smoothstep(0.55, 0.05, y + 0.4 * (noise2(turn * 20, y * 3, 628) - 0.5));

/** What a stone was cut from: nearly all one warm grey limestone, a few of a colder or an older bed. No orange anywhere: it would read as rust. */
function bedOf(s: Stone, turn: number, y: number): readonly number[] {
  const pick = hash2(s.id * 7 + 4, s.row, 625), stratum = noise2(turn * 5, y * 8 + 2 * noise2(turn * 3, y, 655), 651);
  if (s.neat) return F.crag;
  return pick > 0.935 || stratum > 0.86 ? F.moor : pick > 0.875 ? F.slate : F.crag;
}

export function wallTone(spot: WallSpot): number {
  const { turn, y, wide, cast } = spot;
  const other = windowTone(spot) ?? hoopTone(spot, cast ? -1 : sunOn(turn));
  if (other !== null) return other;
  const s = stoneAt(turn, y), h = (k: number): number => hash2(s.id * 7 + k, s.row, 625), k = brushAt(y), along = turn * 34 * k, up = y * 27 * k;
  // stretches of the wall have run together into one worn face, more of them high up
  const worn = s.neat ? 0 : smoothstep(0.5, 0.62, wornAt(turn, y) + 0.1 * (h(3) - 0.5));
  // the light goes stone by stone; the brush drags its border along the courses
  const sun = sunOn(0.45 * s.turn + 0.55 * turn) + 0.12 * (h(1) - 0.5) + 0.5 * (0.6 * noise2(along / 1.6, up / 2.4, 626) + 0.4 * noise2(along * 1.5, up / 1.1, 658) - 0.5);
  const dark = cast || sun < 0.02 || (underHoop(y) && !s.neat);
  // broad planes of light: three flat strengths, no falling off; the wall turns away at its far edge
  const away = turn + 0.07 * (noise2(along / 2, up / 2, 659) - 0.5) - 164 * DEG;
  let t = dark ? (sun < -0.4 ? 0.13 : sun < -0.12 ? 0.25 : 0.36) : sun < 0.28 ? 0.46 : sun < 0.55 ? 0.6 : 0.72;
  if (away > 0 && !dark) t = away > 0.075 ? 0.2 : 0.38;
  t += (s.neat ? 0.1 : 0.24 - 0.12 * worn) * (h(2) - 0.5) - damp(turn, y) + (1 - 0.75 * worn) * faceOf(s, turn, y, dark);
  if (onLedge(y) && !dark) t = Math.max(t, 0.82);
  const joint = jointAt(s, spot, worn), seam = Math.abs(mended(turn, y)) < Math.max(0.0035, wide / 8);
  if (joint > 0 || seam) return of(dark ? F.dusky : F.crag, joint === 1 || seam ? 0.02 : dark ? 0.08 : 0.2);
  t = brushed(t, along, up, 654, 7, 1.8);
  return dark || away > 0.075 ? of(F.dusky, dark ? t : t + 0.12) : of(bedOf(s, turn, y), t);
}

/** The rim's great slabs, no two of a width: which one lies at a turn, and how near its joint (0 to 1 across it). */
function slabAt(turn: number): { k: number; over: number } {
  const wide = 0.125, along = turn / wide, k0 = Math.floor(along), joint = (i: number): number => i + 0.6 * (hash2(i, 1, 640) - 0.5);
  const k = along < joint(k0) ? k0 - 1 : along > joint(k0 + 1) ? k0 + 1 : k0;
  return { k, over: (along - joint(k)) / (joint(k + 1) - joint(k)) };
}
/** The rim's underside: all in the shade, the ground's light on its outer edge. */
export function underTone(turn: number, y: number): number {
  const { k, over } = slabAt(turn + 0.012 * (noise2(y * 14, 1, 642) - 0.5));
  if (over < 0.03 + 0.05 * hash2(k, 4, 641)) return of(F.dusky, 0.02);
  return of(F.dusky, brushed(0.2 + 0.18 * (hash2(k, 2, 641) - 0.5) + 0.2 * smoothstep(15.7, 15.88, y) + (over > 0.86 ? 0.1 : 0), turn * 30, y * 26, 642));
}
/** Its lip, which the sun reaches, chipped along its edges. */
export function rimTone(turn: number, y: number): number {
  const { k, over } = slabAt(turn), sun = sunOn(turn) + 0.4 * (noise2(turn * 24, y * 8, 645) - 0.5), chip = 0.16 * noise2(turn * 46, 2, 646);
  if (over < 0.05 || (y < 15.92 + chip && hash2(k, 5, 646) > 0.4)) return of(F.dusky, 0.06);
  const t = 0.24 * (hash2(k, 3, 643) - 0.5) + (y > 16.3 ? 0.12 : 0) - (y > 16.42 - chip * 0.7 && hash2(k, 6, 646) > 0.55 ? 0.4 : 0);
  return sun < 0.1 ? of(F.dusky, brushed(0.46 + t, turn * 30, y * 16, 644)) : of(F.crag, brushed((sun < 0.5 ? 0.66 : 0.8) + t, turn * 30, y * 16, 644));
}
