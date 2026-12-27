import { hash2 } from '../paint/noise.ts';
import type { V3 } from '../paint/stage.ts';
import type { Flat } from './plazaBuild.ts';

/**
 * The way under the water. Over it there is no stair anyone built, only fallen rocks that happen to serve as one: from the
 * third step of the pier's stairs they lead back along its foot, turn, and come down to the sea. Only who stands on the last of
 * them sees what they hide: under the water a real stair begins, old and worn, and goes down into the dark. The pier's picture
 * shows the rocks alone, the look down from them (`pierDown.ts`) both, and the cavern's picture carries the stair on to the bed.
 */

/** A rock: its middle on the ground, how high its top lies over the sea and half its width, all in metres. */
export interface Stone { at: Flat; top: number; r: number }
/** The rocks one steps on, from the pier's stairs down to the water. */
export const STONES: readonly Stone[] = [
  { at: [45.55, -101.75], top: 1.42, r: 0.6 }, { at: [44.3, -101.35], top: 1.3, r: 0.68 }, { at: [43.2, -101.75], top: 1, r: 0.56 }, { at: [43.75, -102.65], top: 0.74, r: 0.52 },
  { at: [44.85, -102.75], top: 0.46, r: 0.56 }, { at: [45.75, -103.3], top: 0.18, r: 0.5 },
];
/** Rocks among them that are no step: what else has fallen there. */
const FALLEN: readonly Stone[] = [{ at: [42.3, -101.3], top: 0.5, r: 0.5 }, { at: [46.3, -102.35], top: 0.5, r: 0.44 }, { at: [42.6, -102.6], top: 0.2, r: 0.4 }, { at: [44.5, -103.7], top: 0.1, r: 0.32 }];
/** All of them. A rock's place here is also what it is shaped by (`rockRing`). */
export const WAY: readonly Stone[] = [...FALLEN, ...STONES];
/** How far a place on the water lies from the nearest of the rocks, over it or under it. */
export const offStones = (x: number, z: number): number => Math.min(...WAY.map(({ at, r }) => Math.hypot(x - at[0], z - at[1]) - r));

/** The old stair, in metres: the middle of its first step's back edge and how deep that lies, half its width, how long a step is and how far it falls, which way it goes (0 is the picture's right, a quarter turn toward the viewer), and how many steps reach the bed. */
export const FLIGHT = { from: [45.62, -103.62] as Flat, top: -0.22, half: 0.8, tread: 0.62, fall: 0.279, turn: 61 * (Math.PI / 180), steps: 15 } as const;
/** A place on it: `k` steps along, `side` from -1 (its left, seen by who looks at the pier) to 1. */
export const onFlight = (k: number, side: number): Flat => { const c = Math.cos(FLIGHT.turn), s = Math.sin(FLIGHT.turn), far = k * FLIGHT.tread, out = side * FLIGHT.half; return [FLIGHT.from[0] + far * c + out * s, FLIGHT.from[1] - far * s + out * c]; };

/** A rock's outline: few and uneven sides, widest below its top, the top broken off askew. `ring` is its corner `k` at a height, `out` half widths from its middle, `slope` how much of the top's tilt it takes. */
export function rockRing({ at: [x0, z0], r }: Stone, seed: number): { sides: number; ring: (k: number, out: number, y: number, slope: number) => V3 } {
  const sides = 6 + Math.floor(2.99 * hash2(seed, 1, 791)), tilt: Flat = [0.3 * (hash2(seed, 2, 791) - 0.5), 0.3 * (hash2(seed, 3, 791) - 0.5)];
  return { sides, ring: (k, out, y, slope) => {
    const n = ((k % sides) + sides) % sides, a = ((n + 0.7 * (hash2(seed, n, 792) - 0.5)) / sides) * 2 * Math.PI, q = r * out * (0.8 + 0.45 * hash2(seed, n, 793)), dx = q * Math.cos(a), dz = q * Math.sin(a) * 0.9;
    return [x0 + dx, y + slope * (tilt[0] * dx + tilt[1] * dz) + 0.1 * (hash2(seed, n, 794) - 0.5), z0 + dz];
  } };
}
