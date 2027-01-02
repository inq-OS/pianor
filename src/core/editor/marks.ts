/**
 * The marks of how a note is played in the piece maker (core_09.AC112): staccato, tenuto, accent, marcato, staccatissimo and
 * fermata, on a whole chord at once. As in the ABC compiler, none goes on the second note of a tie, which is not struck, but
 * for the fermata a piece came in with there: a tied chord held in its last bar. Pure.
 */
import { opposedMark, sortedMarks, type Articulation } from '../chart/articulations.ts';
import { tieEnters } from './graces.ts';
import { chordOf, findNote, withMarks, type Edit, type EditorHand, type EditorNote, type EditorPiece, type NoteRef } from './model.ts';

type Chord = Pick<NoteRef, 'hand' | 'bar' | 'start'>;

/** Whether the chord strikes a key; a mark on one that also holds keys over a tie is the struck keys' (core_09.AC79). */
const struck = (piece: EditorPiece, at: Chord): boolean => chordOf(piece, at).some((n) => !tieEnters(piece, n));

/** The marks the ABC and the chart write on the chord: on a tie's second note the fermata alone, its other marks kept and back with the tie gone. */
export function marksWritten(piece: EditorPiece, at: Chord): Articulation[] {
  const marks = chordOf(piece, at).flatMap((n) => n.marks ?? []);
  return sortedMarks(struck(piece, at) ? marks : marks.filter((m) => m === 'fermata'));
}

/** The chords of `chords` with the mark on or off; one that says the opposite (staccato and tenuto wedge, accent and marcato) gives way. */
function setMark(piece: EditorPiece, chords: readonly Chord[], kind: Articulation, on: boolean): EditorPiece {
  const keyOf = (c: Chord) => `${c.hand}:${c.bar}:${c.start}`;
  const next = new Map(chords.map((c) => {
    const others = chordOf(piece, c).flatMap((n) => n.marks ?? []).filter((m) => m !== kind && !(on && opposedMark(m, new Set([kind]))));
    return [keyOf(c), sortedMarks(on ? [...others, kind] : others)];
  }));
  return { ...piece, notes: piece.notes.map((n): EditorNote => { const marks = next.get(keyOf(n)); return marks ? withMarks(n, marks) : n; }) };
}

/** The mark on the chord at `ref`; the same mark again takes it away, as it does a fermata on a tie's second note, where no mark can be put. */
export function toggleMark(piece: EditorPiece, ref: NoteRef, kind: Articulation): Edit {
  if (!findNote(piece, ref)) return { ok: false, reason: 'no-note' };
  const on = !marksWritten(piece, ref).includes(kind);
  if (on && !struck(piece, ref)) return { ok: false, reason: 'mark-tie' };
  return { ok: true, piece: setMark(piece, [ref], kind, on) };
}

/** The struck chords of a hand in the bars. */
function chordsIn(piece: EditorPiece, hand: EditorHand, range: { from: number; to: number }): Chord[] {
  const at = new Map(piece.notes.filter((n) => n.hand === hand && n.bar >= range.from && n.bar <= range.to).map((n) => [`${n.bar}:${n.start}`, n]));
  return [...at.values()].filter((n) => struck(piece, n));
}

/** Whether every struck note of the hand in the bars has the mark. */
export function markOverBars(piece: EditorPiece, hand: EditorHand, range: { from: number; to: number }, kind: Articulation): boolean {
  const chords = chordsIn(piece, hand, range);
  return chords.length > 0 && chords.every((c) => marksWritten(piece, c).includes(kind));
}

/** The mark on every struck note of the hand in the bars; again, where they all have it, it goes from them all. */
export function toggleMarkBars(piece: EditorPiece, hand: EditorHand, range: { from: number; to: number }, kind: Articulation): Edit {
  const chords = chordsIn(piece, hand, range);
  return chords.length === 0 ? { ok: false, reason: 'no-note' } : { ok: true, piece: setMark(piece, chords, kind, !markOverBars(piece, hand, range, kind)) };
}
