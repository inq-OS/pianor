import { breeze, fireGrid, FIREPAN_LOOK, laySparks, windFireAt, type FireGrid, type FireLook } from './windFire.ts';

/**
 * The open fires on the travel map (`mapTopLights.ts` says where they burn), drawn as the game runs: the house's own fire
 * (`windFire.ts`), so small that it is made of a few whole tongues. Apart from the painter, so the game can carry it.
 */
export interface MapFire {
  /** Its box, in the picture's fine pixels. */
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
  /** Half its width at the foot. */
  readonly half: number;
  /** The fire's colours, places of the map's palette, dark to light. */
  readonly tones: readonly number[];
}

/** Room above a fire for its sparks. */
const ROOM = 10;
const LOOK: FireLook = { ...FIREPAN_LOOK, tall: 2.7, fat: 0.8, tongues: 4, wrap: 0.3, torn: 0.15, heat: 0.3, sparks: 7 };

const grids = new Map<number, FireGrid>();
function gridOf(half: number): FireGrid {
  const had = grids.get(half) ?? fireGrid(half);
  grids.set(half, had);
  return had;
}

/** A fire whose foot's middle is at `x`, `y`. */
export function mapFireAt(x: number, y: number, half: number, tones: readonly number[]): MapFire {
  const grid = gridOf(half);
  return { x: Math.round(x) - grid.cx, y: Math.round(y) - grid.rim - ROOM, w: grid.w, h: grid.h + ROOM, half, tones };
}

/** Lays `fire` at `t` milliseconds into `out`, a picture of its box; it leans the way the wind goes, further the harder it blows (0 to 3). `n` tells two fires apart. */
export function layMapFire(fire: MapFire, t: number, wind: { readonly way: number; readonly strength: number }, n: number, out: Uint8Array): void {
  const grid = gridOf(fire.half), { w } = grid;
  const { tones, sparks } = windFireAt(t, grid, LOOK, breeze(wind.way * (0.25 + 0.2 * wind.strength), 0.4, 7), 31 + n);
  out.fill(0);
  const tone = (k: number): number => fire.tones[Math.min(fire.tones.length - 1, k)]!;
  tones.forEach((k, i) => { if (k) out[i + ROOM * w] = tone(k); });
  laySparks(sparks, grid.rim, (x, y, k) => { const Y = y + ROOM; if (x >= 0 && x < w && Y >= 0 && Y < fire.h && !out[Y * w + x]) out[Y * w + x] = tone(k); });
}
