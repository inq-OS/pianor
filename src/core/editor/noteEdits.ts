/**
 * Edits of any notes the author chose, wherever they stand (ft_1_02d.AC65): all of them change at once or none does, and every
 * other note stays exactly as it was. Each gives the chosen notes' new places, so the next edit can take the same notes, or
 * the notes in the way. Pure, one call is one undo step.
 */
import type { Alter } from '../chart/key';
import { keyAlterOf, mapGraces, noteProblem, ordered, notesWithout, refKey, refOf, settleSlurs, stepped, type EditorNote, type EditorPiece, type NoteRef, type Refusal } from './model';

/** The notes after the edit; or why it was refused and `at`, notes of the piece as it is: those in the way, or the one that cannot change. */
export type NotesEdit = { ok: true; piece: EditorPiece; notes: NoteRef[] } | { ok: false; reason: Refusal; at: NoteRef[] };

/**
 * `change` on every note given. The piece is judged as it is after all of them changed, so notes that move together are never
 * in each other's way. A note given that is not there is passed over; with none there it is refused.
 */
export function changeNotes(piece: EditorPiece, refs: readonly NoteRef[], change: (note: EditorNote) => EditorNote): NotesEdit {
  const chosen = new Set(refs.map(refKey));
  const pairs = piece.notes.map((was) => ({ was, now: chosen.has(refKey(was)) ? change(was) : was }));
  const changed = pairs.filter(({ was }) => chosen.has(refKey(was)));
  if (changed.length === 0) return { ok: false, reason: 'no-note', at: [] };
  const place = (n: EditorNote) => `${n.hand}|${n.bar}`;
  const beside = new Map<string, typeof pairs>();
  for (const pair of pairs) beside.set(place(pair.now), [...(beside.get(place(pair.now)) ?? []), pair]);
  for (const pair of changed) {
    const others = beside.get(place(pair.now))!.filter((other) => other !== pair);
    const reason = noteProblem({ ...piece, notes: others.map(({ now }) => now) }, pair.now, null);
    if (!reason) continue;
    const alone = noteProblem({ ...piece, notes: [] }, pair.now, null);
    const inTheWay = alone ? [] : others.filter(({ now }) => noteProblem({ ...piece, notes: [now] }, pair.now, null));
    return { ok: false, reason, at: (inTheWay.length > 0 ? inTheWay : [pair]).map(({ was }) => refOf(was)) };
  }
  const next = { ...piece, notes: ordered(pairs.map(({ now }) => now)) };
  // a slur or a line shrinks only when a note under it left its place
  const left = changed.some(({ was, now }) => was.hand !== now.hand || was.bar !== now.bar || was.start !== now.start);
  return { ok: true, piece: left ? settleSlurs(next) : next, notes: changed.map(({ now }) => refOf(now)) };
}

/** A sharp (1), flat (-1) or natural (0) on every note given. */
export function setAlters(piece: EditorPiece, refs: readonly NoteRef[], alter: Alter): NotesEdit {
  return changeNotes(piece, refs, (n) => ({ ...n, alter }));
}

/**
 * Every note given one staff step (`unit` "step", as the wheel and the arrows do, with the key's spelling) or one octave up or
 * down. A note that would leave the keyboard refuses the whole move, so the notes keep their shape. A pre-note moves with its
 * note by the same unit, and refuses the move the same way (core_09.AC35).
 */
export function moveNotes(piece: EditorPiece, refs: readonly NoteRef[], direction: 1 | -1, unit: 'step' | 'octave'): NotesEdit {
  return changeNotes(piece, refs, (note) => {
    const shifted = <P extends Pick<EditorNote, 'step' | 'octave' | 'alter'>>(p: P): P => {
      if (unit === 'octave') return { ...p, octave: p.octave + direction };
      const to = stepped(p, direction);
      return { ...p, ...to, alter: keyAlterOf(piece, to.step, note.bar) };
    };
    return mapGraces(shifted(note), shifted);
  });
}

/** The notes given away; the slurs and lines over them shrink to the notes that stay. */
export function removeNotes(piece: EditorPiece, refs: readonly NoteRef[]): NotesEdit {
  const chosen = new Set(refs.map(refKey));
  const notes = notesWithout(piece, (n) => chosen.has(refKey(n)));
  if (notes.length === piece.notes.length) return { ok: false, reason: 'no-note', at: [] };
  return { ok: true, piece: settleSlurs({ ...piece, notes }), notes: [] };
}
