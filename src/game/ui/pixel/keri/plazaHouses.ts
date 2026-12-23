import { clamp01 } from '../paint/ease.ts';
import { hash2, noise2 } from '../paint/noise.ts';
import { F, of } from './plazaInks.ts';

/**
 * How the plaza's houses are painted (`plazaPicture.ts`): the tone at a place on a wall or a roof, told in metres along
 * it and up it, so every board and seam follows the house as it leans. Few near tones, each board one of its own, a gap
 * here and there and never a drawn grid (`projects/painter/artists-notes/wood.md`).
 */

/** `plain` is a house still to be painted. `boats` is the old boat shed, `shed` the red shed. */
export type Look = 'plain' | 'boats' | 'shed';

interface Wall { side: number; along: number; high: number; wide: number; wall: number; dark: boolean }
interface Roof { along: number; up: number; dark: boolean }

/** The board at a place: which one, and how near its edge (metres). No two as wide. */
function board(along: number, seed: number, mean: number): { id: number; edge: number; left: boolean } {
  const cell = Math.floor(along / mean), cut = (k: number): number => (k + 0.36 * (hash2(k, seed, 451) - 0.5)) * mean;
  const id = along < cut(cell) ? cell - 1 : along >= cut(cell + 1) ? cell + 1 : cell, a = along - cut(id), b = cut(id + 1) - along;
  return { id, edge: Math.min(a, b), left: a < b };
}

/** Old upright boards: each its own near tone, streaked along its length, a dark gap between some, damp and mossy at the foot. */
function oldBoards(along: number, high: number, wall: number, light: number, seed: number): number {
  const { id, edge, left } = board(along + 0.05 * (noise2(high * 0.9, seed, 452) - 0.5), seed, 0.42), h = (k: number): number => hash2(id, seed + k, 453);
  if (edge < 0.05 && left && h(1) > 0.3) return of(F.boards, light - 0.24);
  // a board's foot has rotted short here and there
  if (high < 0.3 * h(2) * h(3)) return of(F.boards, 0.04);
  const foot = clamp01(1 - high / (0.7 + 0.5 * h(4))), streak = noise2(id * 3.1 + along * 5, high * 0.8, 454);
  if (foot > 0.5 && streak > 0.56) return of(F.bush, 0.3 + light * 0.4);
  return of(F.boards, clamp01(light + 0.2 * (h(5) - 0.5) + (streak > 0.68 ? 0.09 : streak < 0.3 ? -0.08 : 0) - 0.1 * foot - (high > wall * 0.88 ? 0.14 : 0)));
}

/** A leaf of the boat shed's door: boards with two cross bars. */
export function boardLeaf(u: number, v: number, dark: boolean): number {
  const light = dark ? 0.36 : 0.72;
  if (Math.abs(v - 0.2) < 0.045 || Math.abs(v - 0.78) < 0.045) return of(F.boards, light + 0.16);
  if (Math.abs(v - 0.13) < 0.025 || Math.abs(v - 0.71) < 0.025) return of(F.boards, light - 0.26);
  return oldBoards(u * 1.7, 0.8 + v * 2, 9, light, 7);
}

/** A window in a wall: `x` and `y` from its middle in metres, `w` and `h` its half sizes; undefined off it. */
function pane(x: number, y: number, w: number, h: number, frame: number, shade: number): number | undefined {
  if (Math.abs(x) > w + 0.13 || y > h + 0.13 || y < -h - 0.2) return undefined;
  if (y < -h - 0.08) return shade;
  if (Math.abs(x) > w || Math.abs(y) > h || Math.abs(x) < 0.06 || Math.abs(y - h * 0.2) < 0.06) return frame;
  // the glass: the sky's blue from high up, a paler slant across it
  const slant = x * 0.8 + y;
  return slant > 0.1 && slant < 0.5 ? of(F.tin, 0.56) : of(F.tin, y > 0 ? 0.26 : 0.14);
}

export const wallTone = (look: Look, at: Wall): number => (look === 'boats' ? boatsWall(at) : shedWall(at));

function boatsWall({ side, along, high, wide, wall, dark }: Wall): number {
  const mid = along - wide / 2;
  // the gable toward the plaza stands open: dark inside, the stem of the boat on its cradle just showing
  if (side === 2 && Math.abs(mid) < 0.36 * wide && high < 2.75) {
    const off = Math.abs(mid + 0.1), hull = high > 0.35 && high < 1.85 && off < 0.95 * Math.sqrt((high - 0.35) / 1.5);
    if (high < 0.22) return of(F.tan, 0.3);
    return hull ? of(F.boards, high > 1.62 ? 0.7 : off < 0.1 ? 0.56 : 0.32) : of(F.boards, 0);
  }
  const glass = side === 1 ? pane(along - 6.7, high - 1.75, 0.5, 0.42, of(F.boards, 0.62), of(F.boards, 0.06)) : undefined;
  return glass ?? oldBoards(along, high, wall, dark ? 0.4 : 0.76, side);
}

/** The red shed's door and its white frame, `x` from its middle; undefined off it. */
function shedDoor(x: number, high: number, white: number): number | undefined {
  if (Math.abs(x) >= 0.76 || high >= 2.55) return undefined;
  if (Math.abs(x) > 0.6 || high > 2.4) return white;
  if (high < 0.2) return of(F.crag, 0.6);
  if (Math.hypot(x - 0.4, high - 1.15) < 0.09) return of(F.tan, 1);
  return of(F.tile, Math.abs(Math.abs(x) - 0.2) < 0.045 ? 0.2 : 0.44);
}

/** The red shed: new boards painted ochre yellow on a low stone foot, white window frames and corners, a red door. */
function shedWall({ side, along, high, wide, wall, dark }: Wall): number {
  const white = of(F.lime, dark ? 0.56 : 0.96), under = of(F.tan, dark ? 0.2 : 0.4);
  const set = side === 1 ? pane(along - 3.5, high - 1.85, 0.72, 0.62, white, under) ?? pane(along - 10.6, high - 1.85, 0.72, 0.62, white, under) ?? shedDoor(along - 7.1, high, white)
    : side === 2 ? pane(along - wide / 2, high - 3.7, 0.42, 0.42, white, under) : undefined;
  if (set !== undefined) return set;
  if (high < 0.32) return of(F.crag, (dark ? 0.3 : 0.6) + 0.16 * (hash2(Math.floor(along / 0.7), side, 455) - 0.5));
  if (along < 0.2 || along > wide - 0.2) return white;
  if (high > wall * 0.88 && high < wall) return of(F.tan, dark ? 0.26 : 0.6);
  const { id, edge, left } = board(along, side, 0.52), own = 0.1 * (hash2(id, side, 456) - 0.5);
  return of(F.tan, (dark ? 0.52 : 0.84) + own - (edge < 0.05 && left ? 0.13 : 0));
}

export function roofTone(look: Look, { along, up, dark }: Roof): number {
  if (look === 'boats') {
    if (up < 0) return of(F.boards, 0.08);
    // long boards down the slope in two lengths, the upper lapping over the lower; some sprung, some patched, moss under the lap
    const lap = 0.46 + 0.05 * (hash2(Math.floor(along / 1.3), 3, 461) - 0.5), row = up > lap ? 1 : 0, { id, edge, left } = board(along + 0.04 * Math.sin(up * 7), 20 + row, 0.46), h = (k: number): number => hash2(id, row * 9 + k, 462);
    const light = dark ? 0.32 : 0.7;
    if (row === 0 && up > lap - 0.035) return of(F.boards, light - 0.4);
    if (edge < 0.05 && left) return of(F.boards, light - (h(1) > 0.4 ? 0.36 : 0.16));
    // a board gone, a darker one nailed in its place
    const patch = h(2) > 0.94 ? -0.26 : h(2) < 0.05 ? 0.16 : 0;
    // moss creeps down from the lap and up from the eave in ragged tongues, each keeping to its board
    const damp = 0.62 * noise2(along * 0.55, 1 + row, 463) + 0.5 * noise2(along * 2.4, up * 9, 465), low = row ? up - lap : Math.min(up, lap - up);
    if (low < 0.16 * (damp - 0.5) / 0.5 && damp > 0.62) return of(F.bush, dark ? 0.3 : damp > 0.8 ? 0.62 : 0.46);
    const streak = noise2(id * 2.7, up * 3.4, 464);
    return of(F.boards, clamp01(light + patch + 0.15 * (h(3) - 0.5) + (streak > 0.7 ? 0.12 : streak < 0.26 ? -0.1 : 0) + (up > 0.95 ? 0.16 : 0)));
  }
  if (up < 0) return of(F.tile, 0.1);
  if (up > 0.955) return of(F.tile, dark ? 0.5 : 0.94);
  // red tin in sheets with standing seams: each seam a dark line with the light on its sunny side, the sheets near one another in tone
  const sheet = Math.floor(along / 0.86), at = along - sheet * 0.86, own = 0.09 * (hash2(sheet, 1, 471) - 0.5), light = dark ? 0.34 : 0.7;
  if (at < 0.075) return of(F.tile, light - 0.3);
  if (at > 0.77) return of(F.tile, light + 0.17);
  // rain has washed the paint paler in long runs, and the sheets' lap lies a tone darker
  const wash = noise2(along * 1.5, up * 1.6, 472);
  if (Math.abs(up - 0.5 - 0.06 * (hash2(sheet, 2, 471) - 0.5)) < 0.014) return of(F.tile, light - 0.2);
  return of(F.tile, clamp01(light + own + (wash > 0.7 ? 0.07 : wash < 0.24 ? -0.05 : 0) - (up < 0.06 ? 0.12 : 0)));
}

