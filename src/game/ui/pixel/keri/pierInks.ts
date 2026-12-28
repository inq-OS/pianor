import { scenePalette } from './keriPalette.ts';
import { F as VILLAGE_FINE, VILLAGE } from './plazaInks.ts';

/**
 * The colours of the pier's picture, each run dark to light: the village's (the boulder and the woman carved from it are its
 * `crag`, the docks hut's rock and the lighthouse's stone) and then the pier's own.
 */

/** The firepan's iron, blue-black in the shade, and the rust that weeps from it. */
const IRON = [0x0e0c16, 0x1e1e30, 0x34364e, 0x565a72, 0x8a8e9c] as const;
const RUST = [0x34161e, 0x683430, 0x9c5c46, 0xc89474] as const;
/** Old bronze gone green in the salt air: the vine round her chalice. */
const PATINA = [0x2a5452, 0x558270, 0x9ebc9a] as const;
/** The trough behind a swell near the viewer: bluer and darker than the open sea. */
const DEEP = [0x0c1a4a, 0x122a66, 0x173a80] as const;
const { lime, tan, crag, tile, boards } = VILLAGE;
export const SHARED = scenePalette({ lime, tan, crag, tile, boards, deep: DEEP, iron: IRON, rust: RUST, patina: PATINA }, ['far', 'bush', 'shingle'], { sky: 3 });
export const R = SHARED.run, F = SHARED.fine;

/** Where a colour of the village's palette (`plazaInks.ts`) lies in this one, so its houses' painters serve both pictures. */
const HERE = new Map(Object.entries(VILLAGE_FINE).flatMap(([name, places]) => places.map((place, i): [number, number] | [] => { const run = (F as Partial<Record<string, readonly number[]>>)[name]; return run ? [place, run[i]!] : []; }).filter((q) => q.length === 2)));
export const fromVillage = (colour: number): number => HERE.get(colour) ?? colour;

/** One tone of a run at `t` (0 dark, 1 light). */
export const of = (run: readonly number[], t: number): number => run[Math.max(0, Math.min(run.length - 1, Math.round(t * (run.length - 1))))]!;
