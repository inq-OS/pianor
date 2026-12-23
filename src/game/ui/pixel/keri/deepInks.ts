import { noise2 } from '../paint/noise.ts';
import { scenePalette } from './keriPalette.ts';

/** The colours of the pictures under water (`deepPicture.ts`, `deepAbove.ts`), each run dark to light: near-black violet below, cyan where the light from above falls. */

/** The water and the pool of light on the bed. */
const DEEP = [0x080010, 0x101020, 0x101840, 0x183070, 0x1850a4, 0x2870bc, 0x409cd4, 0x5cb8dc, 0x74cce4, 0x88d6e8, 0x9ae0ea, 0xaee8ee] as const;
/** Rock near the viewer, its lit planes cyan. */
const REEF = [0x080010, 0x111028, 0x162050, 0x1c3c80, 0x2c62a2, 0x408cc4, 0x5cb0d0, 0x8cd4dc, 0xc4f0ec] as const;
/** The same rock's grey-green streaks. */
const TEAL = [0x0a0a18, 0x142038, 0x20405c, 0x30607c, 0x407c94, 0x54a0a8, 0x78c8c8, 0xb4ecec] as const;
/** The cups and shells: lavender. */
const PEARL = [0x0c0818, 0x1c2048, 0x30408c, 0x5060ac, 0x7c88cc, 0xa8b8e4, 0xdcecf4] as const;
/** The soft corals. */
const VIOLET = [0x160818, 0x361a40, 0x5a3470, 0x745498, 0x927cbe, 0xb6aede, 0xe0e6f6] as const;
/** Weed. */
const WEED = [0x0a1610, 0x10362a, 0x20583c, 0x387850, 0x589c60, 0x8cc47c, 0xc8e8a8] as const;
/** The statue's own stone, brought down here: the one grey that is not blue. */
const CARVED = [0x100a1c, 0x2c2644, 0x524c6a, 0x7e7a8c, 0xaaaaa8, 0xd2d4c2, 0xf4f4e0] as const;
/** The few warm things: old wood, copper, a crab. */
const WARM = [0x120a1c, 0x2c182c, 0x542c38, 0x7e4840, 0xac7848, 0xdcb060, 0xf8e8a4] as const;

export const INKS = scenePalette({ deep: DEEP, reef: REEF, teal: TEAL, pearl: PEARL, violet: VIOLET, weed: WEED, carved: CARVED, warm: WARM }, ['ink']);
export const F = INKS.fine;

/** One tone of a run at `t` (0 dark, 1 light). */
export const of = (run: readonly number[], t: number): number => run[Math.max(0, Math.min(run.length - 1, Math.round(t * (run.length - 1))))]!;

/** A light laid in a few flat tones that tooth into each other along the brush's strokes: `along` and `up` are the place in strokes. */
export function brushed(t: number, along: number, up: number, seed: number, tones = 7, tooth = 2.1): number {
  const drag = 0.65 * noise2(along + 0.35 * up, up, seed) + 0.35 * noise2(along * 2.1, up * 2.1, seed + 1) - 0.5;
  return Math.max(0, Math.min(1, Math.round(t * tones + tooth * drag) / tones));
}
