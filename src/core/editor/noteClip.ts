/**
 * Copying chosen notes, less than whole bars (ft_1_02g.AC6): the notes with the time between them, written again from any
 * place. Pure, one paste is one undo step.
 */
import { withClipLines } from './bars';
import type { HandLine } from './handLines';
import { longNotes, withoutFinger, writtenAt, type LongNote } from './longNotes';
import { barLength, barStartTick, handsOf, LENGTH_TICKS, ordered, placedRests, refKey, refOf, settleSlurs, withRests, type EditorHand, type EditorNote, type EditorOctave, type EditorPiece, type EditorSlur, type EditorWedge, type NoteRef } from './model';
import type { NotesEdit } from './noteEdits';
import { octavesOf } from './octaves';
import { slursOf } from './slurRules';
import { tieTargetOf, tieWritten } from './ties';
import { wedgesOf } from './wedges';

/** A slur, an octave line or a wedge of the clip: the notes it goes from and to, by their ticks from the first note. */
type ClipLine<L extends Pick<HandLine, 'hand' | 'from' | 'to'>> = Omit<L, 'from' | 'to'> & { hand: EditorHand; from: number; to: number };

/** Copied notes, each at its ticks from the first of them, the lines over them, and the ticks to the end of the last. */
export interface NoteClip {
  slurs: readonly ClipLine<EditorSlur>[];
  octaves: readonly ClipLine<EditorOctave>[];
  wedges: readonly ClipLine<EditorWedge>[];
  notes: readonly LongNote[];
  ticks: number;
}

const startOf = (piece: EditorPiece, n: Pick<EditorNote, 'bar' | 'start'>) => barStartTick(piece, n.bar) + n.start;
const endOf = (piece: EditorPiece, n: Pick<EditorNote, 'bar' | 'start' | 'length'>) => startOf(piece, n) + LENGTH_TICKS[n.length];

/** The notes given, with every line that has both its ends among them, or null when none of them is there. */
export function copyNotes(piece: EditorPiece, refs: readonly NoteRef[]): NoteClip | null {
  const held = new Set(refs.map(refKey));
  const notes = longNotes(piece, held);
  if (notes.length === 0) return null;
  const from = Math.min(...notes.map((n) => n.at));
  const cut = <L extends Pick<HandLine, 'hand' | 'from' | 'to'>>(lines: readonly L[]): ClipLine<L>[] => lines.flatMap((line) => {
    const [first, last] = [line.from, line.to].map((onset) => startOf(piece, onset)).map((tick) => notes.find(({ parts }) => parts.some((n) => n.hand === line.hand && startOf(piece, n) === tick)));
    return first && last ? [{ ...line, from: first.at - from, to: last.at - from }] : [];
  });
  // a tie into a note left behind is not copied: at its new place it would hold on a note nobody picked
  const alone = (note: EditorNote): EditorNote => {
    const target = note.tieNext ? tieTargetOf(piece, note) : null;
    if (!note.tieNext || (target && held.has(refKey(target)))) return note;
    const free = { ...note };
    delete free.tieNext;
    return free;
  };
  return { slurs: cut(slursOf(piece)), octaves: cut(octavesOf(piece)), wedges: cut(wedgesOf(piece)), notes: notes.map((n) => ({ ...n, parts: n.parts.map(alone), at: n.at - from })), ticks: Math.max(...notes.map((n) => n.at + n.ticks)) - from };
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
 * all start inside it. Notes of one hand go to the hand of the place, those of both hands stay in theirs, and one that comes to
 * lie over a bar line is written as tied notes (ft_1_02g.AC14). Refused whole past the piece's end, and where a note is held on
 * into the clip's time or a repeat sign would cut one of the clip's.
 */
export function pasteNotes(piece: EditorPiece, at: { hand: EditorHand; bar: number; start: number }, clip: NoteClip): NotesEdit & { over: NoteRef[] } {
  const own = new Set(clip.notes.map(({ parts }) => parts[0]!.hand));
  const handFor = (hand: EditorHand) => (own.size === 1 ? at.hand : hand);
  const hands = new Set([...own].map(handFor));
  const from = startOf(piece, at), to = from + clip.ticks;
  const refuse = (reason: 'hand' | 'bar-cross' | 'bar' | 'no-room', where: NoteRef[] = []) => ({ ok: false as const, reason, at: where, over: [] });
  if ([...hands].some((hand) => !handsOf(piece).includes(hand))) return refuse('hand');
  if (to > barStartTick(piece, piece.bars - 1) + barLength(piece, piece.bars - 1)) return refuse('bar');
  const meets = piece.notes.filter((n) => hands.has(n.hand) && startOf(piece, n) < to && endOf(piece, n) > from);
  const heldInto = meets.filter((n) => startOf(piece, n) < from);
  if (heldInto.length > 0) return refuse('no-room', heldInto.map(refOf));
  // what each note of the clip is written as, by its hand there and its ticks: the lines go from its first and to its last note
  const ends = new Map<string, { first: EditorNote; last: EditorNote }>();
  const written: EditorNote[] = [], tied = new Set<string>();
  for (const long of clip.notes) {
    const was = long.parts[0]!.hand, hand = handFor(was);
    // another hand's finger numbers mean nothing here
    const notes = writtenAt(piece, long, { hand, at: from + long.at, ticks: long.ticks }).map((n) => (hand === was ? n : withoutFinger(n)));
    ends.set(`${was}:${long.at}`, { first: notes[0]!, last: notes.at(-1)! });
    for (const n of notes.slice(0, -1)) tied.add(refKey(n));
    written.push(...notes);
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
  const next = settleSlurs(withRests({ ...piece, notes: ordered([...stays, ...written]) }, rests));
  if (next.notes.some((n) => tied.has(refKey(n)) && !tieWritten(next, n))) return refuse('bar-cross');
  // a copied line is written where it fits, as in a paste of bars
  const put = <L extends Pick<HandLine, 'hand' | 'from' | 'to'>>(lines: readonly ClipLine<L>[]) => lines.map((line) => {
    const { first } = ends.get(`${line.hand}:${line.from}`)!, { last } = ends.get(`${line.hand}:${line.to}`)!;
    return { ...line, hand: first.hand, from: { bar: first.bar, start: first.start }, to: { bar: last.bar, start: last.start } };
  });
  return { ok: true, piece: withClipLines(next, { slurs: put<EditorSlur>(clip.slurs), octaves: put<EditorOctave>(clip.octaves), wedges: put<EditorWedge>(clip.wedges) }, 0), notes: written.map(refOf), over: meets.map(refOf) };
}
