import { scenePalette } from './keriPalette.ts';

/** The colours of the pier's picture: Keri's shared runs and the pier's own, each dark to light. */

/** The boulder and the woman carved from it: violet in the shade, a warm pale grey in the sun. The docks hut's rock and the lighthouse are the same stone. */
const CRAG = [0x120c18, 0x2a2238, 0x483c54, 0x6e6072, 0x968889, 0xbdb2a5, 0xe2dcc6] as const;
/** The firepan's iron, blue-black in the shade, and the rust that weeps from it. */
const IRON = [0x0e0c16, 0x1e1e30, 0x34364e, 0x565a72, 0x8a8e9c] as const;
const RUST = [0x34161e, 0x683430, 0x9c5c46, 0xc89474] as const;
export const SHARED = scenePalette({ crag: CRAG, iron: IRON, rust: RUST }, ['far', 'bush', 'shingle'], { sky: 3 });
export const R = SHARED.run, F = SHARED.fine;

/** One tone of a run at `t` (0 dark, 1 light). */
export const of = (run: readonly number[], t: number): number => run[Math.max(0, Math.min(run.length - 1, Math.round(t * (run.length - 1))))]!;
