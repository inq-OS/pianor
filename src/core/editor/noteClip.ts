/**
 * Copying chosen notes, less than whole bars (ft_1_02g.AC6): the notes with the time between them, written again from any
 * place. Pure, one paste is one undo step.
 */
import { barLength, barStartTick, handsOf, LENGTH_TICKS, ordered, placedRests, refKey, refOf, settleSlurs, withRests, withSlurs, type EditorHand, type EditorNote, type EditorPiece, type NoteRef } from './model';
import type { NotesEdit } from './noteEdits';
import { onsetTick, slurProblem, slursOf, slurSpan } from './slurRules';
import { tieTargetOf } from './ties';

/** Copied notes, each at its ticks from the first of them, the slurs between them, and the ticks to the end of the last. */
export interface NoteClip {
  slurs: readonly { hand: EditorHand; from: number; to: number }[];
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
  const slurs = slursOf(piece).flatMap((s) => {
    const [first, last] = slurSpan(piece, s);
    const both = [first, last].every((tick) => notes.some((n) => n.hand === s.hand && onsetTick(piece, n) === tick));
    return both ? [{ hand: s.hand, from: first - from, to: last - from }] : [];
  });
  // a tie into a note left behind is not copied: at its new place it would hold on a note nobody picked
  const alone = (note: EditorNote): EditorNote => {
    const target = note.tieNext ? tieTargetOf(piece, note) : null;
    if (!note.tieNext || (target && held.has(refKey(target)))) return note;
    const free = { ...note };
    delete free.tieNext;
    return free;
  };
  return { slurs, notes: notes.map((note) => ({ at: startOf(piece, note) - from, note: alone(note) })), ticks: Math.max(...notes.map((n) => endOf(piece, n))) - from };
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
    const hand = handFor(note.hand), one: EditorNote = { ...note, ...place, hand };
    // another hand's finger numbers mean nothing here
    if (hand !== note.hand) {
      delete one.finger;
      delete one.fingerAuto;
    }
    written.push(one);
  }
  const gone = new Set(meets.map(refKey));
  // a tie into a note written over goes with it: it never holds on into the paste
  const stays = piece.notes.filter((n) => !gone.has(refKey(n))).map((n) => {
    const target = n.tieNext ? tieTargetOf(piece, n) : null;
    if (!target || !gone.has(refKey(target))) return n;
    const free = { ...n };
    delete free.tieNext;
    return free;
  });
  const rests = placedRests(piece).filter((r) => !(hands.has(r.hand) && startOf(piece, r) < to && endOf(piece, r) > from));
  const next = withRests({ ...piece, notes: ordered([...stays, ...written]) }, rests);
  // a copied slur is written where it fits, as in a paste of bars
  const slurred = clip.slurs.reduce((now, s) => {
    const [first, last] = [placeAt(piece, from + s.from), placeAt(piece, from + s.to)];
    const slur = first && last && { hand: handFor(s.hand), from: first, to: last };
    return slur && !slurProblem(now, slur) ? withSlurs(now, [...slursOf(now), slur]) : now;
  }, settleSlurs(next));
  return { ok: true, piece: slurred, notes: written.map(refOf), over: meets.map(refOf) };
}
