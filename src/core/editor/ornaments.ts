/**
 * Ornament signs in the editor (core_09.AC106): a trill, an upper or lower mordent or a turn over one note. As the ABC
 * compiler, a sign goes only on a single note that is struck, and only where the letter beside the note is another key. Pure.
 */
import { neighbourLetter, usesLower, usesUpper, type OrnamentKind } from '../chart/ornaments.ts';
import type { Step } from '../chart/pitch.ts';
import type { Alter } from '../chart/key.ts';
import { graceWritten, tieEnters } from './graces.ts';
import { chordOf, findNote, gracesOf, keyAlterOf, replaceOrnament, soundingMidi, type Edit, type EditorNote, type EditorPiece, type NoteRef, type Refusal } from './model.ts';

type Pitch = { step: Step; octave: number; alter: Alter };

/** The alter a letter has at the note: what its last note or written grace note in the bar has, else the key's. */
function heldAlter(piece: EditorPiece, note: EditorNote, at: { step: Step; octave: number }): Alter {
  const earlier = piece.notes.filter((n) => n.hand === note.hand && n.bar === note.bar && n.start <= note.start).sort((a, b) => a.start - b.start);
  let alter = keyAlterOf(piece, at.step, note.bar);
  for (const n of earlier) for (const p of [...(graceWritten(piece, n) ? gracesOf(n) : []), n]) if (p.step === at.step && p.octave === at.octave) alter = p.alter;
  return alter;
}

/** The neighbour notes a sign on the note plays, spelled in the bar's key with the accidentals before it (core_09.AC60). */
export function ornamentNeighbours(piece: EditorPiece, note: EditorNote, kind: OrnamentKind): { upper?: Pitch; lower?: Pitch } {
  const beside = (dir: 1 | -1): Pitch => {
    const at = neighbourLetter(note, dir);
    return { ...at, alter: heldAlter(piece, note, at) };
  };
  return { ...(usesUpper(kind) ? { upper: beside(1) } : {}), ...(usesLower(kind) ? { lower: beside(-1) } : {}) };
}

/** Why the note cannot carry the sign now, or null when it can. */
function ornamentProblem(piece: EditorPiece, note: EditorNote, kind: OrnamentKind): Refusal | null {
  if (chordOf(piece, note).length > 1) return 'ornament-chord';
  if (tieEnters(piece, note)) return 'ornament-tie';
  const { upper, lower } = ornamentNeighbours(piece, note, kind);
  const midi = soundingMidi(note);
  return (upper && soundingMidi(upper) <= midi) || (lower && soundingMidi(lower) >= midi) ? 'ornament-pitch' : null;
}

/**
 * The sign the ABC and the chart write on the note, or null: a sign a later edit left on a chord or a tie's second note is
 * kept on the note but not written, so it comes back when the note is single again (as a pre-note, `graceWritten`).
 */
export function ornamentWritten(piece: EditorPiece, note: EditorNote): OrnamentKind | null {
  return note.ornament && ornamentProblem(piece, note, note.ornament) === null ? note.ornament : null;
}

/** The sign set on the note at `ref`, in place of another; the same sign again takes it away. */
export function toggleOrnament(piece: EditorPiece, ref: NoteRef, kind: OrnamentKind): Edit {
  const note = findNote(piece, ref);
  if (!note) return { ok: false, reason: 'no-note' };
  if (note.ornament === kind) return replaceOrnament(piece, ref, undefined);
  const problem = ornamentProblem(piece, note, kind);
  return problem ? { ok: false, reason: problem } : replaceOrnament(piece, ref, kind);
}
