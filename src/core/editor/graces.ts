/**
 * Pre-notes (grace notes, eelnoot) in the editor (core_09.AC35, AC105, d121): one small note or a group of up to four
 * before a note, each set by picking a pitch after the item armed it, the last one taken away first. Only a single note that is not the second note of a
 * tie can carry one, as the ABC compiler allows. Pure.
 */
import type { Step } from '../chart/pitch.ts';
import { MAX_GRACE_GROUP } from '../chart/schema.ts';
import { keyAtBar } from './changes.ts';
import {
  chordOf, findNote, gracesOf, keyAlterOf, replaceGraces, soundingMidi,
  type Edit, type EditorGrace, type EditorNote, type EditorPiece, type NoteRef, type Refusal,
} from './model.ts';
import { spellKey } from './playEntry.ts';
import { tieTargetOf, tieWritten } from './ties.ts';

/** Whether a written tie enters `note`: then it is not struck again, and nothing can be written on its start. */
export function tieEnters(piece: EditorPiece, note: EditorNote): boolean {
  return piece.notes.some((m) => m !== note && tieWritten(piece, m) && tieTargetOf(piece, m) === note);
}

/** Why `note` cannot carry a pre-note now (a chord, or a tie's second note), or null when it can. */
function graceProblem(piece: EditorPiece, note: EditorNote): Refusal | null {
  if (chordOf(piece, note).length > 1) return 'grace-chord';
  if (tieEnters(piece, note)) return 'grace-tie';
  return null;
}

/**
 * Whether the ABC and the chart write this note's pre-notes: it has one, and a later edit did not make it a chord or the
 * second note of a tie. Pre-notes that cannot be written are kept on the note, so they come back when the note is single
 * again. The ABC and the chart both use this one rule, as `tieWritten`.
 */
export function graceWritten(piece: EditorPiece, note: EditorNote): boolean {
  return note.grace !== undefined && graceProblem(piece, note) === null && soundingMidi(gracesOf(note).at(-1)!) !== soundingMidi(note);
}

/** Sets the pre-notes of the note at `ref`, in the order they are played; refused on a chord, on a tie's second note, on a key twice in a row or off the keyboard. */
export function setGraces(piece: EditorPiece, ref: NoteRef, graces: readonly Omit<EditorGrace, 'slash'>[], slash: boolean): Edit {
  const note = findNote(piece, ref);
  if (!note) return { ok: false, reason: 'no-note' };
  if (graces.length > MAX_GRACE_GROUP) return { ok: false, reason: 'grace-full' };
  const problem = graceProblem(piece, note);
  if (problem) return { ok: false, reason: problem };
  return replaceGraces(piece, ref, graces, slash);
}

/** Sets one pre-note on the note at `ref`, in place of those it has. */
export function setGrace(piece: EditorPiece, ref: NoteRef, { slash, ...pitch }: EditorGrace): Edit {
  return setGraces(piece, ref, [pitch], slash);
}

/**
 * One more pre-note on the note at `ref`, played after those it has (core_09.AC105). A single one has the slash (d121); a
 * group is written without, as printed groups are.
 */
function addGrace(piece: EditorPiece, ref: NoteRef, pitch: Omit<EditorGrace, 'slash'>): Edit {
  const note = findNote(piece, ref);
  if (!note) return { ok: false, reason: 'no-note' };
  const graces = [...gracesOf(note), pitch];
  return setGraces(piece, ref, graces, graces.length === 1);
}

/** Whether one more pre-note can go on the note at `ref`: then the item arms the pick (the next pitch picked is the pre-note). */
function takesGrace(piece: EditorPiece, ref: NoteRef): Refusal | null {
  const note = findNote(piece, ref);
  if (!note) return 'no-note';
  return graceProblem(piece, note) ?? (gracesOf(note).length >= MAX_GRACE_GROUP ? 'grace-full' : null);
}

/** Takes the last pre-note away from the note at `ref`: of a group the one just before the note, the one written last. */
export function removeGrace(piece: EditorPiece, ref: NoteRef): Edit {
  const note = findNote(piece, ref);
  if (!note) return { ok: false, reason: 'no-note' };
  if (!note.grace) return { ok: false, reason: 'grace-none' };
  const left = gracesOf(note).slice(0, -1);
  // what is left may end on the note's own key: then the whole group goes, as nothing of it can be written
  const last = left.at(-1);
  if (last && soundingMidi(last) === soundingMidi(note)) return replaceGraces(piece, ref, [], false);
  return replaceGraces(piece, ref, left, left.length === 1 || note.grace.slash);
}

/**
 * One press of the pre-note item on the selected note: on a note that has one it takes the last one away (an edit); on a
 * note that can take one it arms the pick (the next pitch picked is the pre-note); otherwise it is refused at once, with its reason.
 */
export function graceItem(piece: EditorPiece, ref: NoteRef): { kind: 'arm' } | { kind: 'edit'; edit: Edit } {
  if (findNote(piece, ref)?.grace) return { kind: 'edit', edit: removeGrace(piece, ref) };
  const problem = takesGrace(piece, ref);
  return problem ? { kind: 'edit', edit: { ok: false, reason: problem } } : { kind: 'arm' };
}

/** The pre-note picked with a key (the MIDI keyboard, the on-screen piano, QWERTY): spelled as a played note is. */
export function graceFromKey(piece: EditorPiece, ref: NoteRef, midi: number): Edit {
  return addGrace(piece, ref, spellKey(keyAtBar(piece, ref.bar), midi));
}

/** The pre-note picked on the staff: the letter and octave clicked, with the key's sharp or flat. */
export function graceFromPlace(piece: EditorPiece, ref: NoteRef, step: Step, octave: number): Edit {
  return addGrace(piece, ref, { step, octave, alter: keyAlterOf(piece, step, ref.bar) });
}
