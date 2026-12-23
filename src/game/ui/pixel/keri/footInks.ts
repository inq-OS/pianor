import { noise2 } from '../paint/noise.ts';
import { scenePalette } from './keriPalette.ts';

/** The colours of the picture at the lighthouse's foot (`footPicture.ts`): Keri's shared runs and its own, each dark to light. */

/** The old limestone: violet where it sinks into itself, cream in the sun. */
const CRAG = [0x120c18, 0x2c1e41, 0x503f60, 0x7a6874, 0xa49587, 0xcfc09c, 0xf2e9c6] as const;
/** The same stone out of the sun: its own colour gone dark, brown-violet to near black. */
const DUSKY = [0x0c0716, 0x26163c, 0x442c56, 0x66486a, 0x8c6e7a, 0xb49c90] as const;
/** Stones of a cold grey bed, and of one gone olive with age. */
const SLATE = [0x141226, 0x33304e, 0x5e5e78, 0x92979a, 0xd4d6c2] as const;
const MOOR = [0x181420, 0x40363c, 0x706452, 0xa2946e, 0xd6ccaa] as const;
/** Old iron, blue-black to a cold shine. */
const IRON = [0x0a0814, 0x1a1a30, 0x2e3450, 0x4c5872, 0x788898, 0xb4c2c4] as const;
/** The lighthouse's red-painted iron tower. */
const PAINT = [0x1c0a16, 0x40141e, 0x6e2424, 0x9c3c2c, 0xc87048] as const;
export const SHARED = scenePalette({ crag: CRAG, dusky: DUSKY, slate: SLATE, moor: MOOR, iron: IRON, paint: PAINT }, ['grass', 'bush'], { sky: 3 });
export const R = SHARED.run, F = SHARED.fine;

/** One tone of a run at `t` (0 dark, 1 light). */
export const of = (run: readonly number[], t: number): number => run[Math.max(0, Math.min(run.length - 1, Math.round(t * (run.length - 1))))]!;

/**
 * Lays a light in a few flat tones that tooth into each other along the brush's strokes, as the 1991 game's stone is drawn
 * (`stoneDrawing.ts`), never as a smooth fall. `along` and `up` are the place in strokes: a stroke is about one long and one high.
 */
export function brushed(t: number, along: number, up: number, seed: number, tones = 7, tooth = 2.1): number {
  const drag = 0.65 * noise2(along + 0.35 * up, up, seed) + 0.35 * noise2(along * 2.1, up * 2.1, seed + 1) - 0.5;
  return Math.max(0, Math.min(1, Math.round(t * tones + tooth * drag) / tones));
}
