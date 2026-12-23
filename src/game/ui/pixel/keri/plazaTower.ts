import { clamp01 } from '../paint/ease.ts';
import { fbm, hash2, noise2 } from '../paint/noise.ts';
import { F, of } from './plazaInks.ts';

/**
 * The lighthouse's stone drum as it stands over the plaza (`plazaPicture.ts`): courses of worn limestone, rusted iron
 * hoops against cracking, small deep windows, the thick rim it carries its gallery on. Places are told by the turn round
 * the drum in radians and the height in metres.
 */

/** How tall the drum is and how far out it reaches at a height, in metres: fat, most of its widening in its lowest third (the docks hut's picture has the same shares). */
export const DRUM = 18.8;
export const drumReach = (y: number): number => { const s = clamp01(1 - y / DRUM); return 7.5 + 1.9 * (0.55 * s + 0.45 * s ** 3); };
/** The hoops' heights, closer toward the ground, and the windows: turn, height. */
const HOOPS = [1.6, 3.6, 5.8, 8.2, 11.4] as const;
const WINDOWS = [[-0.36, 10], [-1.15, 13.6]] as const;
const COURSE = 0.82;

interface Stone { id: number; row: number; turn: number; seam: number; over: number }
/** The block at a place: which one, its middle's turn, how near its edge and how far up it (0 its foot, 1 its top). */
function stoneAt(turn: number, y: number): Stone {
  const level = y / COURSE + 0.16 * (noise2(turn * 5, 1, 501) - 0.5), row = Math.floor(level), over = level - row;
  const wide = 0.2 + 0.05 * hash2(row, 1, 502), along = turn / wide + hash2(row, 2, 502) * 5, id = Math.floor(along), a = along - id, cut = 0.24 * (hash2(id, row, 503) - 0.5);
  const inside = a - cut;
  return { id, row, turn: (id + 0.5 - hash2(row, 2, 502) * 5) * wide, seam: Math.min(Math.abs(inside), Math.abs(1 - a + 0.24 * (hash2(id + 1, row, 503) - 0.5))) * wide * 7.5, over };
}

/** A deep window with a pale sill, or null beside it. */
function windowTone(near: number, y: number, dark: boolean): number | null {
  for (const [at, up] of WINDOWS) {
    const x = (near - at) * 7.4, dy = y - up;
    if (Math.abs(x) < 0.72 && dy > -1.02 && dy < 0.98) {
      if (dy < -0.8) return of(F.crag, dark ? 0.5 : 0.95);
      if (Math.abs(x) > 0.52 || dy > 0.76) return of(F.crag, dark ? 0.12 : 0.36);
      return Math.abs(x) < 0.07 || Math.abs(dy) < 0.07 ? of(F.crag, 0.3) : of(F.tin, x + dy > 0.2 ? 0.3 : 0.08);
    }
  }
  return null;
}

/** `light` is how much of the sun a face at a turn takes (below 0 none); `cast` whether something's shade lies here. */
export function drumTone(turn: number, y: number, light: (turn: number) => number, cast: boolean): number {
  const s = stoneAt(turn, y), h = (k: number): number => hash2(s.id * 5 + k, s.row, 504);
  // the light goes block by block, so its border steps along the stones
  const sun = light(s.turn) + 0.1 * (h(1) - 0.5), dark = cast || sun < 0.04, near = turn - Math.round(turn / (2 * Math.PI)) * 2 * Math.PI;
  for (const hoop of HOOPS) if (Math.abs(y - hoop) < 0.15) return y - hoop > 0.05 ? of(F.tan, dark ? 0.24 : 0.5) : of(F.boards, dark ? 0.06 : 0.2);
  const window = windowTone(near, y, dark);
  if (window !== null) return window;
  const base = dark ? 0.31 - 0.08 * clamp01(-sun) : 0.5 + 0.42 * clamp01(sun);
  // rust weeps down from the hoops in thin streaks, no two as long
  const under = HOOPS.find((hoop) => hoop > y), streak = Math.floor(turn * 26 + 0.5 * noise2(y * 1.4, turn * 4, 510));
  if (under !== undefined && hash2(streak, 7, 505) > 0.7 && under - y < 1.5 * hash2(streak, 8, 505) ** 1.6 + 0.24) return of(F.tan, dark ? 0.26 : 0.52);
  // joints open here and closed there; a pale lip on a block's top edge in the sun
  const open = noise2(turn * 6, y * 0.9, 506);
  if ((s.over < 0.12 && open > 0.42) || (s.seam < 0.07 && open > 0.5)) return of(F.crag, base - (dark ? 0.12 : 0.22));
  const stroke = fbm(turn * 9, y * 2.6, 2, 507) - 0.5;
  return of(F.crag, clamp01(base + (dark ? 0.07 : 0.12) * (h(2) - 0.5) + (stroke > 0.16 ? 0.06 : stroke < -0.17 ? -0.07 : 0) + (!dark && s.over > 0.84 ? 0.06 : 0)));
}

/** The rim: great slabs with a joint between them. */
export function rimTone(turn: number, up: number, sun: number, cast: boolean): number {
  const at = turn / 0.24, joint = at - Math.floor(at) < 0.06, own = 0.08 * (hash2(Math.floor(at), 1, 508) - 0.5), dark = cast || sun < 0.04;
  return of(F.crag, (dark ? 0.32 : 0.62 + 0.32 * clamp01(sun)) + own + up - (joint ? 0.18 : 0));
}

/** Crooked chimney bricks: `u` along the face in metres, `v` up it. */
export function brickTone(u: number, v: number, dark: boolean): number {
  const row = Math.floor(v / 0.22), along = u / 0.42 + 0.5 * (row & 1), id = Math.floor(along);
  const own = 0.18 * (hash2(id, row, 509) - 0.5), red = hash2(id, row, 511) > 0.7;
  if (v / 0.22 - row < 0.22 || along - id < 0.1) return of(F.tan, dark ? 0.12 : 0.26);
  return red ? of(F.tile, (dark ? 0.16 : 0.42) + own) : of(F.tan, (dark ? 0.28 : 0.48) + own);
}
