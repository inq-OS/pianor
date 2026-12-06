/**
 * Ties and slurs as one tool of the piece maker (merged into one item): both
 * are drawn as one curve, and which one a curve is follows from the notes. To the same key right after: a tie (one long
 * note); to any other note of the hand: a slur (played smoothly). The rules stay in ties.ts and slurs.ts. Pure.
 */
import { EDITOR_LENGTHS, findNote, LENGTH_TICKS, placedRests, soundingMidi, tickOf, withRests, type Edit, type EditorLength, type EditorNote, type EditorPiece, type NoteRef } from './model';
import { cut } from './rebar';
import { removeSlur, slurHolds, slurInto, toggleSlur } from './slurs';
import { chordTied, tieInto, tieTargetOf, toggleTie } from './ties';

/** Whether the note has the same key right after it: a curve from it is a tie (core_09.AC75). */
function repeatsNext(piece: EditorPiece, ref: NoteRef): boolean {
  const note = findNote(piece, ref);
  return !!note && tieTargetOf(piece, note) !== null;
}

/**
 * One press on the selected note: a tie or a slur on it goes (the tie first); otherwise, when the same key comes right after
 * it, it is tied (with the other keys of its chord that repeat, core_09.AC75), else slurred to the next note of its hand.
 */
export function toggleArc(piece: EditorPiece, ref: NoteRef): Edit {
  if (chordTied(piece, ref)) return toggleTie(piece, ref);
  if (slurHolds(piece, ref)) return removeSlur(piece, ref);
  return repeatsNext(piece, ref) ? toggleTie(piece, ref) : toggleSlur(piece, ref);
}

/**
 * Pick two notes: a curve between two notes of one key, the second right after the first, is a tie (the chord's other keys
 * that repeat there are tied with it, core_09.AC75); anything else is a slur from `from` to `into`.
 */
export function arcInto(piece: EditorPiece, from: NoteRef, into: NoteRef): Edit {
  const a = findNote(piece, from);
  const b = findNote(piece, into);
  const tie = a && b && soundingMidi(a) === soundingMidi(b) && tieTargetOf(piece, a) === b;
  if (tie) return tieInto(piece, from, into);
  const held = a && b ? holdThroughRest(piece, a, b) : null;
  return held ?? slurInto(piece, from, into);
}

/**
 * A curve from a single note to the next note of its hand, the same key after only rest (core_09.AC75): the note is held
 * through the rest into it, the rest becoming tied notes of its key, so the curve is a tie as asked. Null when anything
 * else is between, either is a chord, the second has a pre-note (it is not struck again), or a repeat sign is in the way.
 */
function holdThroughRest(piece: EditorPiece, a: EditorNote, b: EditorNote): Edit | null {
  const at = (n: { bar: number; start: number }) => tickOf(piece, n.bar, n.start);
  const [from, to] = [at(a), at(b)];
  const end = from + LENGTH_TICKS[a.length];
  if (a.hand !== b.hand || soundingMidi(a) !== soundingMidi(b) || end >= to || b.grace) return null;
  const hand = piece.notes.filter((n) => n.hand === a.hand);
  const single = (n: EditorNote) => hand.filter((m) => m.bar === n.bar && m.start === n.start).length === 1;
  if (!single(a) || !single(b) || hand.some((n) => at(n) > from && at(n) < to)) return null;
  const parts = cut(piece, from, to, EDITOR_LENGTHS, (l: EditorLength) => LENGTH_TICKS[l]);
  const held: EditorNote[] = parts.map((part, i) => {
    const made: EditorNote = i === 0 ? { ...a, ...part } : { hand: a.hand, step: a.step, octave: a.octave, alter: a.alter, ...part };
    return { ...made, tieNext: true };
  });
  const rests = placedRests(piece).filter((r) => r.hand !== a.hand || at(r) + LENGTH_TICKS[r.length] <= end || at(r) >= to);
  const next = withRests({ ...piece, notes: [...piece.notes.filter((n) => n !== a), ...held].sort((x, y) => at(x) - at(y)) }, rests);
  // every tie of the held note must be written (none across a repeat sign), else the curve stays a slur
  return held.every((h) => tieTargetOf(next, h) !== null) ? { ok: true, piece: next } : null;
}
