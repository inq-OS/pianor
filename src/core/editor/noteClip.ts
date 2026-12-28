/**
 * Copying chosen notes, less than whole bars (ft_1_02g.AC6): the notes with the time between them, written again from any
 * place. Pure, one paste is one undo step.
 */
import { barLength, barStartTick, handsOf, LENGTH_TICKS, ordered, placedRests, refKey, refOf, settleSlurs, withRests, type EditorHand, type EditorNote, type EditorPiece, type NoteRef } from './model';
import type { NotesEdit } from './noteEdits';

/** Copied notes, each at its ticks from the first of them, and the ticks to the end of the last. */
export interface NoteClip {
  notes: readonly { at: number; note: EditorNote }[];
  ticks: number;
}

const startOf = (piece: EditorPiece, n: Pick<EditorNote, 'bar' | 'start'>) => barStartTick(piece, n.bar) + n.start;
const endOf = (piece: EditorPiece, n: Pick<EditorNote, 'bar' | 'start' | 'length'>) => startOf(piece, n) + LENGTH_TICKS[n.length];

/** The notes given, or null when none of them is there. */
export function copyNotes(piece: EditorPiece, refs: readonly NoteRef[]): NoteClip | null {
  const held = new Set(refs.map(refKey));
  const notes = piece.notes.filter((n) => held.has(refKey(n)));
  if (notes.length === 0) return null;
  const from = Math.min(...notes.map((n) => startOf(piece, n)));
  return { notes: notes.map((note) => ({ at: startOf(piece, note) - from, note })), ticks: Math.max(...notes.map((n) => endOf(piece, n))) - from };
}

/** The place `tick` of the piece is at. */
export function placeAt(piece: EditorPiece, tick: number): { bar: number; start: number } | null {
  for (let bar = 0; bar < piece.bars; bar++) {
    const start = tick - barStartTick(piece, bar);
    if (start >= 0 && start < barLength(piece, bar)) return { bar, start };
  }
  return null;
}

/**
 * The clip written from a place on, over what its hands play in that time; `over` are the notes it writes over, which must
 * all start inside it. Notes of one hand go to the hand of the place, those of both hands stay in theirs. Refused whole when a
 * note would cross a bar line, the piece's end or a note held on into the clip's time.
 */
export function pasteNotes(piece: EditorPiece, at: { hand: EditorHand; bar: number; start: number }, clip: NoteClip): NotesEdit & { over: NoteRef[] } {
  const own = new Set(clip.notes.map(({ note }) => note.hand));
  const handFor = (hand: EditorHand) => (own.size === 1 ? at.hand : hand);
  const hands = new Set([...own].map(handFor));
  const from = startOf(piece, at), to = from + clip.ticks;
  const refuse = (reason: 'hand' | 'bar-line' | 'bar' | 'no-room', where: NoteRef[] = []) => ({ ok: false as const, reason, at: where, over: [] });
  if ([...hands].some((hand) => !handsOf(piece).includes(hand))) return refuse('hand');
  const meets = piece.notes.filter((n) => hands.has(n.hand) && startOf(piece, n) < to && endOf(piece, n) > from);
  const heldInto = meets.filter((n) => startOf(piece, n) < from);
  if (heldInto.length > 0) return refuse('no-room', heldInto.map(refOf));
  const written: EditorNote[] = [];
  for (const { at: offset, note } of clip.notes) {
    const place = placeAt(piece, from + offset);
    if (!place) return refuse('bar');
    if (place.start + LENGTH_TICKS[note.length] > barLength(piece, place.bar)) return refuse('bar-line');
    written.push({ ...note, ...place, hand: handFor(note.hand) });
  }
  const gone = new Set(meets.map(refKey));
  const rests = placedRests(piece).filter((r) => !(hands.has(r.hand) && startOf(piece, r) < to && endOf(piece, r) > from));
  const next = withRests({ ...piece, notes: ordered([...piece.notes.filter((n) => !gone.has(refKey(n))), ...written]) }, rests);
  return { ok: true, piece: settleSlurs(next), notes: written.map(refOf), over: meets.map(refOf) };
}
