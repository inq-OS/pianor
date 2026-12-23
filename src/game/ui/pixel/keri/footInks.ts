import { scenePalette } from './keriPalette.ts';

/** The colours of the picture at the lighthouse's foot (`footPicture.ts`): Keri's shared runs and its own, each dark to light. */

/** The old limestone: violet where it sinks into itself, cream in the sun. */
const CRAG = [0x120c18, 0x2c2040, 0x4f3e60, 0x786474, 0x9f8b82, 0xc8b492, 0xeee0b6] as const;
/** The same stone out of the sun: blue-violet, never grey. */
const DUSKY = [0x0e0a26, 0x221846, 0x382e6a, 0x4e508c, 0x6c7aa8, 0x98acc0] as const;
/** Stones of a warmer bed, and what the weather has stained: plum, tan, straw. */
const TAN = [0x341e3c, 0x684650, 0x9c7056, 0xc89c64, 0xead296] as const;
/** Old iron, blue-black to a cold shine. */
const IRON = [0x0a0814, 0x1a1a30, 0x2e3450, 0x4c5872, 0x788898, 0xb4c2c4] as const;
/** Rust and the lighthouse's red iron. */
const RUST = [0x200c18, 0x481820, 0x7c2c22, 0xb0502c, 0xd88850] as const;
export const SHARED = scenePalette({ crag: CRAG, dusky: DUSKY, tan: TAN, iron: IRON, rust: RUST }, ['grass', 'bush', 'earth'], { sky: 3 });
export const R = SHARED.run, F = SHARED.fine;

/** One tone of a run at `t` (0 dark, 1 light). */
export const of = (run: readonly number[], t: number): number => run[Math.max(0, Math.min(run.length - 1, Math.round(t * (run.length - 1))))]!;
