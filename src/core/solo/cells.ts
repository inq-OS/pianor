/**
 * The vocabulary of a soloist (ft_1_82): cells of one or two beats and more, each written as half steps over a chord's root,
 * so any chord of its kind can carry it in any key. `content/solo/jazz-cells.json` holds them. Pure.
 */
import { z } from 'zod';
import { PPQ } from '../chart/time.ts';
import type { ChordSuffix } from '../backing/degree.ts';

/**
 * What a cell is played over: a minor seventh, a minor chord at rest (its sixth or major seventh), a dominant, a dominant on
 * its way to a minor chord, a major chord, a half-diminished and a diminished one, and any seventh chord of a blues.
 */
export const COLOURS = ['m', 'm6', 'dom', 'dark', 'maj', 'hd', 'dim', 'blue'] as const;
export type Colour = (typeof COLOURS)[number];

/** Each colour's scale as half steps over the root, and the notes a line can rest on. */
export const COLOUR_SCALES: Readonly<Record<Colour, { readonly scale: readonly number[]; readonly rests: readonly number[] }>> = {
  m: { scale: [0, 2, 3, 5, 7, 9, 10], rests: [0, 3, 7, 10, 2] },
  m6: { scale: [0, 2, 3, 5, 7, 9, 11], rests: [0, 3, 7, 9, 2] },
  dom: { scale: [0, 2, 4, 5, 7, 9, 10], rests: [0, 4, 7, 10, 2, 9] },
  dark: { scale: [0, 1, 4, 5, 7, 8, 10], rests: [0, 4, 7, 10, 1] },
  maj: { scale: [0, 2, 4, 5, 7, 9, 11], rests: [0, 4, 7, 9, 2, 11] },
  hd: { scale: [0, 1, 3, 5, 6, 8, 10], rests: [0, 3, 6, 10] },
  dim: { scale: [0, 2, 3, 5, 6, 8, 9, 11], rests: [0, 3, 6, 9] },
  // the sevenths of a blues take both thirds, and the fifth from below
  blue: { scale: [0, 2, 3, 4, 5, 6, 7, 9, 10], rests: [0, 4, 7, 10, 9] },
};

const ROLES = ['line', 'close', 'riff', 'easy', 'turn'] as const;

/** A cell's note: half steps over the root, start and length in ticks from the cell's start. */
export interface CellNote {
  readonly half: number;
  readonly at: number;
  readonly len: number;
}

export interface Cell {
  readonly over: Colour;
  /** `line` runs on into the next cell; `close` ends a phrase; a `riff` is a phrase of its own, short enough to be known again, an `easy` one a riff in quarters and eighths on the beat, for bars traded with a beginner; a `turn` the bar before the last of a twelve-bar blues, on its way to the home chord's fifth. */
  readonly role: (typeof ROLES)[number];
  readonly notes: readonly CellNote[];
  readonly ticks: number;
}

const EIGHTH = PPQ / 2;

/** Reads `0 2 3 7:2`, `3t 7t 10t`, `r`: an eighth each, `:n` for n eighths, `t` for a third of a beat, `r` a rest. Null for no cell. */
export function readCell(text: string): Pick<Cell, 'notes' | 'ticks'> | null {
  let at = 0;
  const notes: CellNote[] = [];
  for (const word of text.trim().split(/\s+/)) {
    const found = /^(-?\d+|r)(t|:([1-8]))?$/.exec(word);
    if (!found) return null;
    const len = found[2] === 't' ? PPQ / 3 : EIGHTH * Number(found[3] ?? 1);
    if (found[1] !== 'r') notes.push({ half: Number(found[1]), at, len });
    at += len;
  }
  return notes.length === 0 ? null : { notes, ticks: at };
}

export const cellsSchema = z.object({
  schemaVersion: z.literal(1),
  cells: z.array(z.object({ over: z.enum(COLOURS), role: z.enum(ROLES), notes: z.string().min(1) })).min(1),
});

/** The vocabulary; a line is one or two half bars long, or a whole bar of a waltz, so that cells meet on a beat. */
export function loadCells(json: unknown): Cell[] {
  return cellsSchema.parse(json).cells.map(({ over, role, notes }) => {
    const read = readCell(notes);
    if (!read || (role === 'line' && ![2 * PPQ, 3 * PPQ, 4 * PPQ].includes(read.ticks))) throw new Error(`no ${role} cell: ${notes}`);
    return { over, role, ...read };
  });
}

/** The colour of a chord kind; `toMinor`: a dominant whose next chord is the minor one a fifth below. `home`: a minor chord at rest. */
export function colourOf(suffix: ChordSuffix, toMinor: boolean, home: boolean): Colour {
  switch (suffix) {
    case 'm6': return 'm6';
    case 'm': return home ? 'm6' : 'm';
    case 'm7': return 'm';
    case '7': case '+': return toMinor ? 'dark' : 'dom';
    case 'm7b5': case 'dim': return 'hd';
    case 'dim7': return 'dim';
    // a plain major chord a fifth over a minor one is its dominant, but the home chord is home
    case '': return toMinor && !home ? 'dark' : 'maj';
    default: return 'maj';
  }
}

/**
 * One cell over several chords: a chord's own cells, and those of a chord that shares most of its notes, `up` half steps over
 * its root, with how likely they are drawn beside its own.
 */
export const BORROWED: Readonly<Record<Colour, readonly { readonly from: Colour; readonly up: number; readonly weight: number }[]>> = {
  m: [],
  m6: [],
  // the minor seventh a fifth above: G7 played as Dm7
  dom: [{ from: 'm', up: 7, weight: 0.35 }],
  // a diminished chord from its third, and the half-diminished one a fifth above
  dark: [{ from: 'dim', up: 4, weight: 0.8 }, { from: 'hd', up: 7, weight: 0.4 }],
  // the minor seventh on its sixth
  maj: [{ from: 'm', up: 9, weight: 0.25 }],
  // the minor sixth chord on its third
  hd: [{ from: 'm6', up: 3, weight: 0.6 }],
  dim: [{ from: 'dim', up: 3, weight: 0.5 }, { from: 'dim', up: 6, weight: 0.5 }, { from: 'dim', up: 9, weight: 0.5 }],
  blue: [],
};
