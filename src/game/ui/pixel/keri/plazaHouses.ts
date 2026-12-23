import { clamp01 } from '../paint/ease.ts';
import { hash2, noise2 } from '../paint/noise.ts';
import { F, of } from './plazaInks.ts';
import { paneLight } from './plazaNight.ts';

/**
 * How the plaza's houses are painted (`plazaPicture.ts`): the tone at a place on a wall or a roof, told in metres along
 * it and up it, so every board and seam follows the house as it leans. Few near tones, each board one of its own, a gap
 * here and there and never a drawn grid (`projects/painter/artists-notes/wood.md`).
 */

/** `plain` is a house still to be painted. `boats` is the old boat shed, `shed` the red shed, `tin` the lighthouse's side building. */
export type Look = 'plain' | 'boats' | 'shed' | 'tin' | 'cinema' | 'warden';

/** `lit` is whether a lamp burns behind the windows. */
interface Wall { side: number; along: number; high: number; wide: number; wall: number; dark: boolean; lit: boolean }
/** `sheet` is how wide its sheets of tin are. */
interface Roof { along: number; up: number; dark: boolean; sheet?: number | undefined }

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
function pane(x: number, y: number, w: number, h: number, frame: number, shade: number, lit: boolean): number | undefined {
  if (Math.abs(x) > w + 0.13 || y > h + 0.13 || y < -h - 0.2) return undefined;
  if (y < -h - 0.08) return shade;
  if (Math.abs(x) > w || Math.abs(y) > h || Math.abs(x) < 0.06 || Math.abs(y - h * 0.2) < 0.06) return frame;
  if (lit) return paneLight(y / h);
  // the glass: the sky's blue from high up, a paler slant across it
  const slant = x * 0.8 + y;
  return slant > 0.1 && slant < 0.5 ? of(F.tin, 0.56) : of(F.tin, y > 0 ? 0.26 : 0.14);
}

export const wallTone = (look: Look, at: Wall): number => (look === 'boats' ? boatsWall(at) : look === 'shed' ? shedWall(at) : look === 'warden' ? wardenWall(at) : limeWall(at));

/** Nobody lights a lamp in here. */
function boatsWall({ side, along, high, wide, wall, dark }: Wall): number {
  const mid = along - wide / 2;
  // the gable toward the plaza stands open: dark inside, the stem of the boat on its cradle just showing
  if (side === 2 && Math.abs(mid) < 0.36 * wide && high < 2.75) {
    const off = Math.abs(mid + 0.1), hull = high > 0.35 && high < 1.85 && off < 0.95 * Math.sqrt((high - 0.35) / 1.5);
    if (high < 0.22) return of(F.tan, 0.3);
    return hull ? of(F.boards, high > 1.62 ? 0.7 : off < 0.1 ? 0.56 : 0.32) : of(F.boards, 0);
  }
  const glass = side === 1 ? pane(along - 6.7, high - 1.75, 0.5, 0.42, of(F.boards, 0.62), of(F.boards, 0.06), false) : undefined;
  return glass ?? oldBoards(along, high, wall, dark ? 0.4 : 0.76, side);
}

/** The red shed's double doors and their white frame, `x` from their middle; undefined off them. */
function shedDoor(x: number, high: number, white: number): number | undefined {
  const from = Math.abs(x);
  if (from >= 1.5 || high >= 2.75) return undefined;
  if (from > 1.32 || high > 2.58) return white;
  if (high < 0.2) return of(F.crag, 0.6);
  if (from < 0.07) return of(F.tile, 0);
  if (Math.hypot(from - 0.24, high - 1.2) < 0.1) return of(F.tan, 1);
  // each leaf: a pale frame, and a cross of planks over its lower half
  const u = (from - 0.07) / 1.25;
  if (u < 0.1 || u > 0.9 || high > 2.4 || Math.abs(high - 1.35) < 0.08 || high < 0.36) return of(F.tile, 0.72);
  return of(F.tile, high < 1.3 && Math.abs(u - (high - 0.36) / 0.94) < 0.1 ? 0.72 : Math.abs(((u * 4) % 1) - 0.5) < 0.12 ? 0.16 : 0.36);
}

/** The red shed: new boards painted ochre yellow on a low stone foot, white window frames and corners, a red door. */
function shedWall({ side, along, high, wide, wall, dark, lit }: Wall): number {
  const white = of(F.lime, dark ? 0.56 : 0.96), under = of(F.tan, dark ? 0.2 : 0.4);
  const set = side === 1 ? pane(along - 3.5, high - 1.85, 0.72, 0.62, white, under, lit) ?? pane(along - 10.6, high - 1.85, 0.72, 0.62, white, under, lit) ?? shedDoor(along - 7.1, high, white)
    : side === 2 ? pane(along - wide / 2, high - 3.7, 0.42, 0.42, white, under, lit) : undefined;
  if (set !== undefined) return set;
  if (high < 0.32) return of(F.crag, (dark ? 0.3 : 0.6) + 0.16 * (hash2(Math.floor(along / 0.7), side, 455) - 0.5));
  if (along < 0.2 || along > wide - 0.2) return white;
  if (high > wall * 0.88 && high < wall) return of(F.tan, dark ? 0.26 : 0.6);
  const { id, edge, left } = board(along, side, 0.52), own = 0.1 * (hash2(id, side, 456) - 0.5);
  return of(F.tan, (dark ? 0.52 : 0.84) + own - (edge < 0.05 && left ? 0.13 : 0));
}

/** The side building: lime plaster fallen off in patches from its rough stones, its windows boarded over. */
function limeWall({ side, along, high, wide, wall, dark }: Wall): number {
  const light = dark ? 0.36 : 0.86, mids = side < 2 ? [wide * 0.23, wide * 0.76] : [wide * 0.5];
  for (const m of mids) {
    const x = along - m, y = high - wall * 0.52;
    // three crooked planks nailed over a dark window
    for (const [k, at] of [0.52, 0, -0.5].entries()) { const d = y - at - x * (0.09 - 0.08 * k); if (Math.abs(d) < 0.15 && Math.abs(x) < 1.02 + 0.12 * k) return of(F.boards, d < -0.09 ? 0.12 : (dark ? 0.62 : 0.94) - 0.08 * k); }
    if (Math.abs(x) < 0.82 && Math.abs(y) < 0.88) return Math.abs(x) > 0.68 || Math.abs(y) > 0.76 ? of(F.boards, dark ? 0.34 : 0.6) : of(F.tin, 0.04);
  }
  if (high > wall * 0.9) return of(F.lime, light - 0.14);
  const bare = noise2(along * 0.7, high * 0.8, 481) + 0.3 * clamp01(1 - high / 1.4) + 0.24 * (noise2(along * 3, high * 3, 482) - 0.5);
  if (bare > 0.8) {
    const row = Math.floor(high / 0.38), at = along / 0.7 + 0.5 * (row & 1), id = Math.floor(at);
    return of(F.crag, (dark ? 0.34 : 0.62) + 0.16 * (hash2(id, row, 483) - 0.5) - (high / 0.38 - row < 0.16 || at - id < 0.1 ? 0.14 : 0));
  }
  return of(F.lime, light + (bare > 0.75 ? 0.08 : 0) + (noise2(along * 1.2, high * 0.5, 484) > 0.68 ? -0.05 : 0));
}

/** The warden's house, far off: pale walls, a window in its gable and two under it; by night only the left one of those is lit. */
function wardenWall({ side, along, high, wide, dark, lit }: Wall): number {
  const x = along - wide / 2;
  if (side >= 2) for (const [dx, y] of [[0, 5], [-2, 1.9], [2, 1.9]] as const) if (Math.abs(x - dx) < 0.62 && Math.abs(high - y) < 0.72) return lit && dx === 2 ? paneLight((high - y) / 0.72) : of(F.tin, 0.12);
  return of(F.lime, high < 0.5 ? 0.3 : dark ? 0.46 : 0.9);
}

/** Old blue tin: sheets with standing seams, laps where one row lies on the next, rust that spreads from the laps and the eave, a few sheets newer or gone and boarded over. */
function tinRoof({ along, up, dark, sheet: wide = 0.8 }: Roof): number {
  const light = dark ? 0.34 : 0.68;
  if (up < 0) return of(F.tin, 0.1);
  const sheet = Math.floor(along / wide), at = along / wide - sheet, rows = up * 3 + 0.16 * (hash2(sheet, 1, 491) - 0.5), row = Math.floor(rows), lap = rows - row, h = (k: number): number => hash2(sheet * 3 + k, row, 492);
  if (h(1) > 0.965 && lap > 0.1 && lap < 0.92) { const plank = Math.floor(lap * 5); return of(F.boards, lap * 5 - plank < 0.2 ? 0.1 : (dark ? 0.4 : 0.72) + 0.16 * (hash2(plank, sheet, 493) - 0.5)); }
  // rust runs down from a lap or a seam in ragged tongues, dark at its root
  const down = 1 - lap, rust = 0.7 * noise2(along * 0.5, row * 3 + 1, 494) + 0.5 * noise2(along * 6, up * 4, 495) - 1.1 * down;
  if (rust > 0.52) return of(F.tan, (dark ? 0.2 : 0.3) + (rust < 0.62 ? 0.16 : 0));
  if (at < 0.09) return of(F.tin, light - 0.34);
  if (at > 0.87) return of(F.tin, light + 0.2);
  if (lap < 0.045) return of(F.tin, light - 0.26);
  const newer = h(2) > 0.9 ? 0.16 : h(2) < 0.1 ? -0.14 : 0, wash = noise2(along * 1.3, up * 2.2, 496);
  return of(F.tin, clamp01(light + newer + 0.08 * (h(3) - 0.5) + (wash > 0.7 ? 0.08 : wash < 0.26 ? -0.07 : 0)));
}

/** The boat shed's roof of old boards, mossy. */
function boatsRoof({ along, up, dark }: Roof): number {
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

/** The cinema's old clay tiles in rows, each a small bow with its shade under it; here and there one paler, one slipped, moss in the laps. */
function tileRoof({ along, up, dark }: Roof): number {
  if (up < 0) return of(F.tile, 0.06);
  const light = dark ? 0.36 : 0.74;
  if (up > 0.975) return of(F.tile, light + ((along * 1.6) % 1 < 0.1 ? -0.4 : 0.1));
  const rows = up * 15, row = Math.floor(rows), at = along / 0.42 + 0.5 * (row & 1), id = Math.floor(at), u = at - id - 0.5, h = hash2(id, row, 497), v = rows - row - 0.34 * (0.25 - u * u) * 4 * 0.6 + (h > 0.95 ? 0.2 : 0);
  if (v < 0.16) return noise2(along * 0.8, row, 498) > 0.74 ? of(F.bush, dark ? 0.24 : 0.42) : of(F.tile, light - 0.5);
  if (Math.abs(u) > 0.44) return of(F.tile, light - 0.26);
  return of(F.tile, clamp01(light + 0.24 * (h - 0.5) + (v > 0.7 ? -0.1 : v < 0.4 ? 0.1 : 0)));
}

/** The red shed's painted tin. */
function redRoof({ along, up, dark }: Roof): number {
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

export function roofTone(look: Look, roof: Roof): number {
  if (look === 'tin') return tinRoof(roof);
  if (look === 'warden') return of(F.tin, roof.up < 0 ? 0.1 : (roof.dark ? 0.4 : 0.8) - (roof.along % 2.6 < 0.4 ? 0.12 : 0));
  if (look === 'cinema') return tileRoof(roof);
  return look === 'boats' ? boatsRoof(roof) : redRoof(roof);
}
