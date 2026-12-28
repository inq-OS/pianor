/**
 * Words along the staff in the piece maker (core_09.AC119): one on a chord, kept on one of its notes as a dynamic mark is, so
 * every edit that moves, copies or takes the note takes its word too. A known word that is no tempo word (`chart/words.ts`). Pure.
 */
import type { Direction } from '../chart/directions.ts';
import { chordOf, findNote, tickOf, type Edit, type EditorNote, type EditorPiece, type NoteRef } from './model.ts';

/**
 * The words the menu offers, in rows of five: what changes the tempo, how to play (two rows), then the hand and the left
 * pedal. `AX-3 provisional:` which ones; a piece that comes in with another known word keeps it.
 */
export const WORD_CHOICES = [
  'rit.', 'rall.', 'ritenuto', 'accel.', 'a tempo',
  'dolce', 'cantabile', 'espressivo', 'legato', 'leggiero',
  'grazioso', 'marcato', 'maestoso', 'sostenuto', 'agitato',
  'm.d.', 'm.s.', 'una corda', 'tre corde',
] as const;
export type WordChoice = (typeof WORD_CHOICES)[number];
/** The words of a row, and the rows that begin a group; the last row has room for one word more, that of a note not on offer. */
export const WORD_COLUMNS = 5;
export const WORD_GROUPS = [1, 3] as const;

type Chord = Pick<NoteRef, 'hand' | 'bar' | 'start'>;

/** The word on the chord at `at`, if any: the ABC and the chart write this one. */
export const wordAt = (piece: EditorPiece, at: Chord): string | undefined => chordOf(piece, at).find((n) => n.word !== undefined)?.word;

/** The word on the chord at `ref`, in place of the one there; the same word again takes it away. */
export function toggleWord(piece: EditorPiece, ref: NoteRef, word: string): Edit {
  const main = findNote(piece, ref);
  if (!main) return { ok: false, reason: 'no-note' };
  const chord = new Set(chordOf(piece, ref)), off = wordAt(piece, ref) === word;
  return {
    ok: true,
    piece: { ...piece, notes: piece.notes.map((n): EditorNote => {
      if (!chord.has(n)) return n;
      const rest = { ...n };
      delete rest.word;
      return n === main && !off ? { ...rest, word } : rest;
    }) },
  };
}

/** The words as the chart keeps them, one a chord. */
export function wordDirections(piece: EditorPiece): Direction[] {
  const seen = new Set<string>();
  return piece.notes.flatMap((n) => {
    const key = `${n.hand}:${n.bar}:${n.start}`, text = n.word === undefined || seen.has(key) ? undefined : wordAt(piece, n);
    if (text === undefined) return [];
    seen.add(key);
    const tick = tickOf(piece, n.bar, n.start);
    return [{ track: n.hand.toLowerCase(), kind: 'words' as const, text, startTick: tick, endTick: tick }];
  });
}
