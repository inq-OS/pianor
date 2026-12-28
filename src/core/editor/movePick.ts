/**
 * Moving what is picked (ft_1_02g.AC7, AC8): to the other hand, or earlier and later in time, over what is free there. The
 * lines and marks go along as `moveMarks.ts` says; every other note stays as it was. Pure, one call is
 * one undo step.
 */
import { meterAtBar } from './changes';
import { barStartTick, LENGTH_TICKS, placedRests, refKey, refOf, withRests, type EditorNote, type EditorPiece, type NoteRef, type PlacedRest, type SlurOnset } from './model';
import { movedLines, putLines, settledChords, settledTies, withoutLines, type Move } from './moveMarks';
import { placeAt } from './noteClip';
import { changeNotes, type NotesEdit } from './noteEdits';

/** One eighth, the small step of a move in time. */
export const EIGHTH = 240;

/** The beat a bar is felt in: the dotted quarter where eighths are counted in threes, else the meter's own note. */
export function beatTicks(piece: EditorPiece, bar: number): number {
  const unit = meterAtBar(piece, bar).unit ?? 4;
  return unit === 8 ? 3 * EIGHTH : 1920 / unit;
}

/** Every note given in the other hand, at its pitch and time; the finger numbers of the hand it leaves go. */
export function toOtherHand(piece: EditorPiece, refs: readonly NoteRef[]): NotesEdit {
  return moved(piece, refs, (n) => {
    const next: EditorNote = { ...n, hand: n.hand === 'RH' ? 'LH' : 'RH' };
    delete next.finger;
    delete next.fingerAuto;
    return next;
  });
}

/** Every note given `ticks` later (earlier when below 0), over bar lines too; refused past the piece's start or end. */
export function shiftNotes(piece: EditorPiece, refs: readonly NoteRef[], ticks: number): NotesEdit {
  const held = new Set(refs.map(refKey));
  const to = (n: SlurOnset) => placeAt(piece, barStartTick(piece, n.bar) + n.start + ticks);
  const lost = piece.notes.filter((n) => held.has(refKey(n)) && !to(n));
  if (lost.length > 0) return { ok: false, reason: ticks < 0 ? 'piece-start' : 'bar', at: lost.map(refOf) };
  return moved(piece, refs, (n) => ({ ...n, ...to(n)! }));
}

/**
 * A beat later or earlier, by the beat of the bar the first note given stands in; earlier from the start of a bar, by the beat
 * of the bar before, so a move over a change of time lands on a beat.
 */
export function shiftBeat(piece: EditorPiece, refs: readonly NoteRef[], direction: 1 | -1): NotesEdit {
  if (refs.length === 0) return { ok: false, reason: 'no-note', at: [] };
  const bar = Math.min(...refs.map((n) => n.bar));
  const back = direction === -1 && bar > 0 && refs.some((n) => n.bar === bar && n.start === 0) ? 1 : 0;
  return shiftNotes(piece, refs, direction * beatTicks(piece, bar - back));
}

/** The placed rests of `before` that a move wrote over: the free time a note now stands in. */
export function restsGone(before: EditorPiece, after: EditorPiece): PlacedRest[] {
  return placedRests(before).filter((r) => !placedRests(after).some((o) => o.hand === r.hand && o.bar === r.bar && o.start === r.start));
}

/** The notes given changed in place, hand or length, with all that is written on and over them. */
export function moved(piece: EditorPiece, refs: readonly NoteRef[], change: Move['change']): NotesEdit {
  const move: Move = { held: new Set(refs.map(refKey)), change };
  const lines = movedLines(piece, move);
  // a placed rest is free time: one a note comes to stand in gives way
  const places = piece.notes.filter((n) => move.held.has(refKey(n))).map(change);
  const rests = placedRests(piece).filter((r) => !places.some((n) => n.hand === r.hand && n.bar === r.bar && n.start < r.start + LENGTH_TICKS[r.length] && r.start < n.start + LENGTH_TICKS[n.length]));
  const bare = withoutLines(piece, lines);
  const made = changeNotes(rests.length < placedRests(piece).length ? withRests(bare, rests) : bare, refs, change);
  if (!made.ok) return { ...made, reason: made.reason === 'bar-line' ? 'bar-cross' : made.reason };

  const now = new Set(made.notes.map(refKey));
  const chords = settledChords(piece, made.piece, now, move);
  if ('ok' in chords) return chords;
  const next = putLines(piece, settledTies(piece, chords, move), now, lines);
  return 'ok' in next ? next : { ...made, piece: next };
}
