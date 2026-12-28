/**
 * Picked notes as they sound, one length each, and written again in the bars where they come to stand (ft_1_02g.AC14): a note
 * over a bar line is two or more tied notes, and those are one note again where the bar line no longer cuts it. Pure.
 */
import { barLength, barStartTick, LENGTH_TICKS, LENGTHS, refKey, type EditorHand, type EditorLength, type EditorNote, type EditorPiece } from './model';
import { tieTargetOf } from './ties';

/** A note as it sounds: the notes it is written as, first to last, and its ticks. */
export interface LongNote {
  parts: readonly EditorNote[];
  at: number;
  ticks: number;
}
/** Where a sounding note goes. */
export interface Place { hand: EditorHand; at: number; ticks: number }

const chordKey = (n: Pick<EditorNote, 'hand' | 'bar' | 'start'>) => `${n.hand}:${n.bar}:${n.start}`;

/**
 * The notes whose keys are `held`, those tied over a bar line as one; a tie inside a bar was written so and stays. Only where the whole chord on both sides is held and
 * tied, as a chord has one length; and not where the later one has a loudness of its own, which would go.
 */
export function longNotes(piece: EditorPiece, held: ReadonlySet<string>): LongNote[] {
  const chords = new Map<string, EditorNote[]>();
  for (const n of piece.notes) chords.set(chordKey(n), [...(chords.get(chordKey(n)) ?? []), n]);
  const next = (n: EditorNote): EditorNote | null => (n.tieNext ? tieTargetOf(piece, n) : null);
  // a chord goes on as one when each of its heads does, into the whole chord after it
  const joined = (n: EditorNote): EditorNote | null => {
    const chord = chords.get(chordKey(n))!, target = next(n);
    if (!target) return null;
    const into = chords.get(chordKey(target))!;
    return chord.length === into.length && chord.every(next) && [...chord, ...into].every((x) => held.has(refKey(x))) && into.every((x) => x.dynamic === undefined) ? target : null;
  };
  const picked = piece.notes.filter((n) => held.has(refKey(n)));
  const later = new Set(picked.flatMap((n) => { const target = joined(n); return target ? [refKey(target)] : []; }));
  return picked.filter((n) => !later.has(refKey(n))).flatMap((first) => {
    const chain = [first];
    for (let n = joined(first); n; n = joined(n)) chain.push(n);
    return chain.at(-1)!.bar === first.bar ? chain.map((n) => [n]) : [chain];
  }).map((parts) => {
    const first = parts[0]!;
    return { parts, at: barStartTick(piece, first.bar) + first.start, ticks: parts.reduce((sum, n) => sum + LENGTH_TICKS[n.length], 0) };
  });
}

/** The fewest written lengths of so many ticks, longest first. */
function lengthsOf(ticks: number): EditorLength[] {
  const longest = [...LENGTHS].reverse(), out: EditorLength[] = [];
  for (let left = ticks; left > 0;) {
    const length = longest.find((l) => LENGTH_TICKS[l] <= left)!;
    out.push(length);
    left -= LENGTH_TICKS[length];
  }
  return out;
}

/**
 * The note written at its place: cut at every bar line, each part in the fewest lengths. The first has all that is written on
 * the note, the others only its pitch; the tie on from the last is that of the note's own last part. The place lies in the piece.
 */
export function writtenAt(piece: EditorPiece, { parts }: LongNote, { hand, at, ticks }: Place): EditorNote[] {
  const first = parts[0]!, out: EditorNote[] = [];
  for (let bar = 0; bar < piece.bars; bar++) {
    const from = barStartTick(piece, bar), to = from + barLength(piece, bar);
    const start = Math.max(from, at), end = Math.min(to, at + ticks);
    if (start >= end) continue;
    // up to the bar line the shorter comes first, after it the longer
    const lengths = lengthsOf(end - start);
    if (end === to && start > from) lengths.reverse();
    let tick = start - from;
    for (const length of lengths) {
      const { step, octave, alter } = first;
      out.push({ ...(out.length === 0 ? first : { step, octave, alter }), hand, bar, start: tick, length });
      tick += LENGTH_TICKS[length];
    }
  }
  const last = parts.at(-1)!;
  return out.map((n, i) => {
    const note = { ...n };
    delete note.tieNext;
    return i < out.length - 1 || last.tieNext ? { ...note, tieNext: true } : note;
  });
}

/** The note without the finger number of the hand it left. */
export function withoutFinger(note: EditorNote): EditorNote {
  const next = { ...note };
  delete next.finger;
  delete next.fingerAuto;
  return next;
}
