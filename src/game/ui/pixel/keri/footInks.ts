import { noise2 } from '../paint/noise.ts';
import { scenePalette } from './keriPalette.ts';

/** The colours of the picture at the lighthouse's foot (`footPicture.ts`): Keri's shared runs and its own, each dark to light. */

/** The old limestone: violet where it sinks into itself, cream in the sun. */
const CRAG = [0x120c18, 0x2c1e41, 0x503f60, 0x7a6874, 0xa49587, 0xcfc09c, 0xf2e9c6] as const;
/** The same stone out of the sun: its own colour gone dark, brown-violet to near black. */
const DUSKY = [0x0c0716, 0x26163c, 0x442c56, 0x66486a, 0x8c6e7a, 0xb49c90] as const;
/** The cool stones and the lit mortar's cold white: lavender out of the sun, near white in it. */
const SLATE = [0x12122a, 0x302f56, 0x5c5c84, 0x9299b4, 0xd2dae0, 0xf4f6ee] as const;
/** The straw-coloured stones, umber where they sink. */
const MOOR = [0x160e16, 0x3a2832, 0x68504c, 0x9a8064, 0xd0b888, 0xf2e4b8] as const;
/** The height of the sky, deeper than the shared run begins: one looks steeply up. */
const ZENITH = [0x142c68, 0x1f4690, 0x2e62b2] as const;
/** Old iron, blue-black to a cold shine. */
const IRON = [0x0a0814, 0x1a1a30, 0x2e3450, 0x4c5872, 0x788898, 0xb4c2c4] as const;
/** The lighthouse's red-painted iron tower. */
const PAINT = [0x180816, 0x3a1024, 0x6c1c28, 0x9c3028, 0xc4523a, 0xeaa070] as const;
/** Night air lit by the lamp, from its halo's rim to the beam's root: by its own light, so no hour changes it. */
const GLOW = [0x3f62a4, 0x637499, 0x8f8787] as const;
export const SHARED = scenePalette({ crag: CRAG, dusky: DUSKY, slate: SLATE, moor: MOOR, iron: IRON, paint: PAINT, zenith: ZENITH, glow: GLOW }, ['grass', 'bush', 'bloom', 'rose'], { sky: 4.8, burning: ['glow'] });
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
