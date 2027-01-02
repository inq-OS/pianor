import type { SkyPhase } from '../../../../core/sky/skyPhase.ts';
import { scenePalette } from './keriPalette.ts';
import { F as VILLAGE_FINE, VILLAGE } from './plazaInks.ts';

/**
 * The colours of the pier's picture, each run dark to light: the village's (the boulder and the woman carved from it are its
 * `crag`, the docks hut's rock and the lighthouse's stone) and then the pier's own.
 */

/** The firepan's iron, blue-black in the shade, and the rust that weeps from it. */
const IRON = [0x0e0c16, 0x1e1e30, 0x34364e, 0x565a72, 0x8a8e9c] as const;
const RUST = [0x34161e, 0x683430, 0x9c5c46, 0xc89474] as const;
/** The trough behind a swell near the viewer: bluer and darker than the open sea. */
const DEEP = [0x0c1a4a, 0x122a66, 0x173a80] as const;
/** The red-brown wood of casks, nearly black in the shade and orange where the sun is. */
const CASK = [0x180a0c, 0x521a14, 0x8a3218, 0xc0642a, 0xeab26a] as const;
const { lime, tan, crag, boards } = VILLAGE;
export const SHARED = scenePalette({ lime, tan, crag, cask: CASK, boards, deep: DEEP, iron: IRON, rust: RUST }, ['far', 'bush', 'shingle'], { sky: 3 });
export const R = SHARED.run, F = SHARED.fine;

/**
 * The colours of the walk round the platform and of the look up from it. Its pictures are the same at every hour, so what the view from the sea
 * paints by the hour is done here in the colours: by night the open sea is no blacker than there.
 */
export function walkColours(phase: SkyPhase): readonly number[] {
  const at = SHARED.at(phase);
  if (phase !== 'night') return at;
  const own = [...at], last = F.sea.length - 1;
  F.sea.forEach((place, k) => { own[place] = at[F.sea[Math.min(last, Math.round(2.4 + 0.76 * k))]!]!; });
  return own;
}

/** Where a colour of the village's palette (`plazaInks.ts`) lies in this one, so its houses' painters serve both pictures. */
const HERE = new Map(Object.entries(VILLAGE_FINE).flatMap(([name, places]) => places.map((place, i): [number, number] | [] => { const run = (F as Partial<Record<string, readonly number[]>>)[name]; return run ? [place, run[i]!] : []; }).filter((q) => q.length === 2)));
export const fromVillage = (colour: number): number => HERE.get(colour) ?? colour;

/** One tone of a run at `t` (0 dark, 1 light). */
export const of = (run: readonly number[], t: number): number => run[Math.max(0, Math.min(run.length - 1, Math.round(t * (run.length - 1))))]!;
