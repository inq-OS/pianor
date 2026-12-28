import { clamp01 } from '../paint/ease.ts';
import { fbm, hash2, noise2 } from '../paint/noise.ts';
import { F, of } from './pierInks.ts';
import { ARCHES, HALF, offArch, treadAt } from './pierShape.ts';

/**
 * How the pier's masonry is painted (`pierPicture.ts`): the tone at a place on it, told in metres along and up it. It is the
 * boulder's own stone, cut into blocks and long since worn: pale and violet in a few near tones, its joints open here and
 * closed there, never a drawn grid, weed and wet where the sea reaches.
 */

/** A block in a course: which one, how near its ends (metres) and how far up it a place lies (0 its foot, 1 its top). */
interface Block { row: number; id: number; end: number; over: number }
function blockAt(along: number, y: number, high: number, long: number, seed: number): Block {
  const level = (y + 0.12 * Math.sin(along * 0.5 + seed) + 0.07 * (noise2(along * 1.4, seed, 711) - 0.5)) / high, row = Math.floor(level);
  const u = along / long + 0.5 * (row & 1) + hash2(row, seed, 712), id = Math.floor(u), cut = (k: number): number => 0.42 * (hash2(k, row + seed * 31, 713) - 0.5), a = u - id - cut(id), c = 1 - (u - id) + cut(id + 1);
  return { row, id: a < 0 ? id - 1 : c < 0 ? id + 1 : id, end: Math.min(Math.abs(a), Math.abs(c)) * long, over: level - row };
}
/** What the sea does to a wall: near black and wet at the water, weed over it, a paler salt line above. */
function wash(along: number, y: number, dark: boolean): number | undefined {
  const reach = 0.24 + 0.36 * noise2(along * 0.9, 1, 714) + 0.16 * noise2(along * 4, y * 3, 715);
  if (y < 0.12) return of(F.crag, 0.05);
  if (y < reach) return noise2(along * 3.2, y * 5, 716) > 0.46 ? of(F.bush, dark ? 0.16 : 0.34) : of(F.crag, dark ? 0.12 : 0.24);
  return undefined;
}

/** The pier's sides: courses of long blocks, the arches ringed with wedge stones. `sun` is how squarely the light falls on it. */
export function wallTone(s: number, y: number, sun: number, dark: boolean, side: number): number {
  const wet = wash(s, y, dark);
  if (wet !== undefined) return wet;
  const base = dark ? 0.3 : 0.56 + 0.24 * clamp01(sun * 1.3), near = offArch(s, y), stroke = noise2(s * 3.4, y * 1.3, 717) - 0.5, rub = stroke > 0.24 ? 0.07 : stroke < -0.24 ? -0.07 : 0;
  if (near < 0.52) {
    // the wedge stones: each its own tone, a dark joint pointing at the arch's middle, the lip under the arch dark
    const [at, r, high] = ARCHES.reduce((p, q) => (Math.abs(q[0] - s) < Math.abs(p[0] - s) ? q : p)), a = Math.atan2((y + 0.35) / (high + 0.35), (s - at) / r) / Math.PI, n = Math.round(4 + r * 3.2), k = Math.floor(a * n), e = a * n - k;
    if (near < 0.07) return of(F.crag, base - 0.2);
    if (e < 0.1 || near > 0.47) return of(F.crag, base - 0.18);
    return of(F.crag, base + 0.09 + 0.13 * (hash2(k, Math.round(at), 718) - 0.5) + rub);
  }
  const b = blockAt(s, y, 0.6, 1.5, side), own = hash2(b.id, b.row + side * 40, 719) - 0.5, open = noise2(s * 1.1, y * 1.2, 720), soot = 0.1 * clamp01(1 - (y - 0.4) / 1.1);
  if (b.over * 0.6 < 0.09 && open > 0.36) return of(F.crag, base - 0.22);
  if (b.end < 0.055 && open > 0.44) return of(F.crag, base - 0.2);
  // a tuft in an open joint now and then, high up where it is dry
  if (b.over < 0.3 && y > 1 && noise2(s * 2.1, b.row * 3, 721) > 0.86) return of(F.bush, dark ? 0.3 : 0.55);
  return of(F.crag, base + 0.12 * own + rub - soot + (b.over > 0.84 && !dark ? 0.06 : 0));
}
/** Under an arch it is dark, only the nearest stones and the light off the water show. */
export const vaultTone = (turn: number, across: number): number => of(F.crag, across > 0.86 ? 0.24 : 0.06 + 0.12 * clamp01(across - 0.4) + (noise2(turn * 7, across * 5, 722) > 0.68 ? 0.06 : 0));

/** Worn ground of stone: pale, with its flags showing in drifts. `edge` is 0 in the middle of the way and 1 where nobody walks. */
function flags(b: Block, x: number, y: number, edge: number, dark: boolean): number {
  const own = hash2(b.id, b.row, 723), drift = noise2(x / 2.6, y / 1.5, 724), mottle = Math.round((fbm(x / 1.7, y / 1.1, 2, 725) - 0.5) * 5) / 2, base = dark ? 0.3 : 0.74 - 0.15 * edge;
  const joint = Math.min(b.end, Math.min(b.over, 1 - b.over) * 0.8);
  if (joint < 0.055 && drift > 0.42 - 0.2 * edge) return edge > 0.6 && noise2(x * 1.7, y * 1.7, 726) > 0.56 ? of(F.bush, dark ? 0.26 : 0.56) : of(F.crag, base - (dark ? 0.13 : 0.24));
  if (drift > 0.4 && own > 0.72) return of(F.crag, base - 0.07);
  return of(F.crag, base + (drift > 0.36 ? 0.13 * (own - 0.5) : 0) + 0.05 * mottle);
}
/** The deck: flags laid across the pier, worn pale along its middle, grass where the parapet keeps the feet off. */
export const deckTone = (s: number, n: number, dark: boolean): number => flags(blockAt(n + 5, s, 0.95, 1.4, 5), s, n, clamp01((Math.abs(n + 0.15) - 1) / (HALF - 1)), dark);
/** The rocks that lead down into the water: no blocks and no joints, only the rock's own grain, wet and weedy the lower it lies. `s` and `n` are metres over the rock, `sun` how squarely the sun meets the face. */
export function hewnTone(top: boolean, s: number, n: number, y: number, dark: boolean, sun = 0.5): number {
  const grain = fbm(n * 2.2 + s, s * 1.4 + n * 0.6, 2, 796) - 0.5, crack = Math.abs(noise2(n * 1.7 + s * 0.8, s * 2.1, 797) - 0.5) < 0.035, wet = clamp01(1 - (y - 0.02) / 0.34);
  if (crack && !top) return of(F.crag, 0.06);
  if (y < 0.3 && noise2(n * 4, s * 5, 798) > 0.7) return of(F.bush, dark ? 0.2 : 0.4);
  const base = top ? (dark ? 0.36 : 0.84) : dark ? 0.16 : 0.2 + 0.36 * sun;
  return of(F.crag, base - 0.12 * wet + Math.round(grain * 5) * 0.06 - (crack ? 0.2 : 0));
}
/** The platform: flags in rings round her, `turn` in radians and `out` in metres. The sea comes over it, so its rim is wet. */
export function floorTone(turn: number, out: number, rim: number, dark: boolean): number {
  const left = rim - out, wet = 0.35 + 0.9 * noise2(turn * 5, 1, 727) ** 2;
  if (left < 0.1) return of(F.crag, dark ? 0.4 : 0.88);
  if (left < wet && noise2(turn * 16, out * 1.7, 728) > 0.4) return of(F.crag, dark ? 0.2 : 0.52);
  return flags(blockAt(turn * out * 1.02 + 60, out, 1.05, 1.9, 7), turn * out, out, clamp01((4.9 - out) / 0.7) * 0.8 + clamp01(1 - left / 0.8) * 0.5, dark);
}
/**
 * The same platform for one who stands on it (`pierArrival.ts`): the same stones, now with what only shows from so near: thin open
 * joints with a pale worn lip, a crack through a stone here and there, pits, the drifts of wear laid the way the feet go, weed where they do not. `x` and `z` are the world's metres.
 */
export function nearFloorTone(turn: number, out: number, rim: number, dark: boolean, x: number, z: number): number {
  const left = rim - out, wob = 0.05 * (noise2(x * 3.1, z * 3.1, 801) - 0.5), b = blockAt(turn * out * 1.02 + 60 + wob, out + wob, 1.05, 1.9, 7), own = hash2(b.id, b.row, 723) - 0.5;
  const joint = Math.min(b.end, Math.min(b.over, 1 - b.over) * 1.05), edge = clamp01((4.9 - out) / 0.7) * 0.8 + clamp01(1 - left / 0.8) * 0.5, base = dark ? 0.32 : 0.8 - 0.12 * edge, fine = noise2(x * 21, z * 21, 802);
  if (left < 0.09) return of(F.crag, (dark ? 0.42 : 0.94) - (fine > 0.74 ? 0.12 : 0));
  if (joint < 0.024 + 0.02 * noise2(x * 5, z * 5, 803)) return noise2(x * 1.3, z * 1.3, 804) + 0.3 * edge > 0.74 ? of(F.bush, (dark ? 0.12 : 0.3) + 0.3 * fine) : of(F.crag, dark ? 0.08 : 0.2);
  // the lip on the side that meets the sun is trodden pale, the other one lies in a thin shade
  if (joint < 0.075 && fine > 0.3) return of(F.crag, base + (b.over < 0.5 ? 0.1 : -0.12));
  const crack = hash2(b.id, b.row, 805) > 0.62 && Math.abs(noise2(x * 1.5 + 0.7 * noise2(x * 4, z * 4, 806), z * 1.5, 807) - 0.5) < 0.008;
  if (crack) return of(F.crag, base - 0.3);
  if (noise2(x * 13, z * 13, 808) > 0.87) return of(F.crag, base - 0.2);
  const wet = left < 0.35 + 0.9 * noise2(turn * 5, 1, 727) ** 2 && noise2(turn * 16, out * 1.7, 728) > 0.4 ? 0.22 : 0, drift = Math.round((fbm(turn * 9, out * 2.6, 3, 809) - 0.5) * 8) / 8;
  return of(F.crag, base + 0.12 * own + 0.34 * drift - wet - (fine > 0.8 ? 0.05 : fine < 0.2 ? -0.05 : 0));
}
/** The platform's low side: big blocks, black and weedy at the water. */
export function rimTone(turn: number, y: number, sun: number, dark: boolean): number {
  const along = turn * 7.7, b = blockAt(along, 0.2, 2, 1.7, 9);
  if (y < 0.09 + 0.12 * noise2(along * 1.3, 2, 729)) return noise2(along * 3, y * 9, 730) > 0.5 ? of(F.bush, 0.2) : of(F.crag, 0.06);
  if (b.end < 0.06) return of(F.crag, dark ? 0.12 : 0.24);
  return of(F.crag, (dark ? 0.3 : 0.5 + 0.2 * clamp01(sun)) + 0.12 * (hash2(b.id, 1, 731) - 0.5) + (noise2(along * 3, y * 6, 732) > 0.66 ? -0.08 : 0));
}
/** The parapet's inner face, and its worn top. */
export function parapetTone(s: number, up: number, dark: boolean): number {
  const at = s / 1.55, own = 0.12 * (hash2(Math.floor(at), 1, 733) - 0.5);
  if (at - Math.floor(at) < 0.05) return of(F.crag, dark ? 0.12 : 0.3);
  if (up < 0.1 + 0.14 * noise2(s * 3, 1, 734)) return of(F.bush, dark ? 0.24 : 0.5);
  return of(F.crag, (dark ? 0.32 : 0.56) + own + (noise2(s * 3, up * 5, 735) > 0.66 ? -0.07 : 0));
}
export function copingTone(s: number, across: number, dark: boolean): number {
  const at = s / 1.55;
  if (at - Math.floor(at) < 0.045) return of(F.crag, dark ? 0.2 : 0.46);
  return of(F.crag, (dark ? 0.44 : 0.94) + 0.09 * (hash2(Math.floor(at), 1, 733) - 0.5) - (across > 0.8 ? 0.08 : 0) - (noise2(s * 2.4, across * 2, 736) > 0.7 ? 0.08 : 0));
}

/** The stairs, hewn from the same rock: treads trodden pale in their middle, a bright worn lip, dark fronts. `out` is metres from her. */
export function treadTone(along: number, out: number, dark: boolean): number {
  const u = along - Math.floor(along), worn = Math.exp(-(((out - 5.5) / 0.8) ** 2)), chip = noise2(out * 4, Math.floor(along), 737);
  if (u > 0.86 - 0.08 * chip) return of(F.crag, dark ? 0.48 : 0.86);
  if (u < 0.12) return of(F.crag, dark ? 0.2 : 0.5);
  return of(F.crag, (dark ? 0.34 : 0.62) + 0.1 * worn + (noise2(out * 3, along * 4, 738) > 0.64 ? -0.08 : 0));
}
export function riserTone(out: number, up: number, dark: boolean): number {
  const k = Math.floor(up), v = up - k, moss = noise2(out * 2.6, k * 3, 739);
  if (v < 0.24 && moss > 0.62) return of(F.bush, dark ? 0.2 : 0.42);
  return of(F.crag, (dark ? 0.2 : 0.36) + (noise2(out * 5, up * 2, 740) - 0.5) * 0.16 - (v > 0.84 ? 0.1 : 0));
}
/** The side of the stairs that looks out to sea: raw rock, strokes falling down it. */
export function sideTone(turn: number, y: number, sun: number, dark: boolean): number {
  const stroke = noise2(turn * 0.55, y * 1.1, 741) - 0.5, crack = noise2(turn * 0.24 + y * 0.8, 3, 742);
  if (crack > 0.485 && crack < 0.515) return of(F.crag, 0.16);
  return of(F.crag, (dark ? 0.28 : 0.6 + 0.2 * clamp01(sun)) + 0.24 * stroke - (y < treadAt(5) ? 0.1 : 0));
}
/** The bollards: old iron, a pale edge where ropes have rubbed the cap, rust running down the neck. */
export function bollardTone(turn: number, y: number, light: number): number {
  const rust = noise2(turn * 2.4, y * 1.6, 743);
  if (rust > 0.7 && y < 0.8) return of(F.rust, clamp01(0.2 + 0.5 * light));
  return of(F.iron, light > 0.62 ? 0.94 : light > 0.3 ? 0.62 : light > 0 ? 0.42 : 0.2);
}
