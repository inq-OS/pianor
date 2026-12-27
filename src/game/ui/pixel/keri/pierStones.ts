import { hash2 } from '../paint/noise.ts';
import type { V3 } from '../paint/stage.ts';
import type { Flat } from './plazaBuild.ts';

/**
 * The way under the water: no stair anyone built, only fallen rocks that happen to serve as one. From the third step of the
 * pier's stairs they lead back along its foot, turn, and go down into the sea in one steep heap to the bed. The pier's picture
 * (`pierShape.ts`) and both pictures under the water (`deepStones.ts`) draw this one heap, each through its own camera.
 */

/** The statue's place: both views count from it. */
export const STATUE_AT: Flat = [49, -95];
/** A rock: its middle on the ground, how high its top lies over the sea and half its width, all in metres. */
export interface Stone { at: Flat; top: number; r: number }
/** The rocks one steps on, from the stairs down to the bed. */
export const STONES: readonly Stone[] = [
  { at: [45.55, -101.75], top: 1.42, r: 0.6 }, { at: [44.3, -101.35], top: 1.3, r: 0.68 }, { at: [43.2, -101.75], top: 1, r: 0.56 }, { at: [43.75, -102.65], top: 0.74, r: 0.52 },
  { at: [44.85, -102.75], top: 0.46, r: 0.56 }, { at: [45.75, -103.3], top: 0.18, r: 0.5 },
  // under the water: from side to side, each below and before the last
  { at: [45.1, -103.8], top: -0.25, r: 0.62 }, { at: [46, -104.1], top: -0.7, r: 0.56 }, { at: [45.2, -104.5], top: -1.15, r: 0.66 }, { at: [46.2, -104.75], top: -1.6, r: 0.6 }, { at: [45.45, -105.15], top: -2.05, r: 0.56 },
  { at: [46.4, -105.35], top: -2.5, r: 0.7 }, { at: [45.5, -105.75], top: -2.95, r: 0.64 }, { at: [46.35, -106.1], top: -3.4, r: 0.58 }, { at: [45.45, -106.4], top: -3.85, r: 0.74 }, { at: [46.5, -106.75], top: -4.3, r: 0.66 }, { at: [45.7, -107.2], top: -4.75, r: 0.7 },
];
/** How deep the bed lies at the heap's foot. */
export const BED = -5.3;
/** Rocks among them that are no step: what else has fallen there, near the surface and deep down. */
const FALLEN: readonly Stone[] = [
  { at: [42.3, -101.3], top: 0.5, r: 0.5 }, { at: [46.3, -102.35], top: 0.5, r: 0.44 }, { at: [42.6, -102.6], top: 0.2, r: 0.4 }, { at: [44.5, -103.7], top: 0.1, r: 0.32 },
];
const SUNK: readonly Stone[] = [
  { at: [44, -104.2], top: -1.5, r: 0.6 }, { at: [47.2, -104.6], top: -2.2, r: 0.5 }, { at: [44, -105.2], top: -2.9, r: 0.72 }, { at: [47.4, -105.7], top: -3.6, r: 0.62 }, { at: [44.1, -106.3], top: -4.2, r: 0.8 }, { at: [47.6, -106.7], top: -4.7, r: 0.6 }, { at: [44.4, -107.3], top: -4.9, r: 0.5 },
];
/** The whole heap. A rock's place in it is also what it is shaped by (`rockRing`). */
export const WAY: readonly Stone[] = [...FALLEN, ...STONES, ...SUNK];
/** How far a place on the water lies from the nearest of the rocks that come near the surface, over it or under it. */
export const offStones = (x: number, z: number): number => Math.min(...WAY.filter(({ top }) => top > -1).map(({ at, r }) => Math.hypot(x - at[0], z - at[1]) - r));

/** A rock's outline: few and uneven sides, widest below its top, the top broken off askew. `ring` is its corner `k` at a height, `out` half widths from its middle, `slope` how much of the top's tilt it takes. */
export function rockRing({ at: [x0, z0], r }: Stone, seed: number): { sides: number; ring: (k: number, out: number, y: number, slope: number) => V3 } {
  const sides = 6 + Math.floor(2.99 * hash2(seed, 1, 791)), tilt: Flat = [0.3 * (hash2(seed, 2, 791) - 0.5), 0.3 * (hash2(seed, 3, 791) - 0.5)];
  return { sides, ring: (k, out, y, slope) => {
    const n = ((k % sides) + sides) % sides, a = ((n + 0.7 * (hash2(seed, n, 792) - 0.5)) / sides) * 2 * Math.PI, q = r * out * (0.8 + 0.45 * hash2(seed, n, 793)), dx = q * Math.cos(a), dz = q * Math.sin(a) * 0.9;
    return [x0 + dx, y + slope * (tilt[0] * dx + tilt[1] * dz) + 0.1 * (hash2(seed, n, 794) - 0.5), z0 + dz];
  } };
}
