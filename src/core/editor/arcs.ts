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
 * One press on the selected note: every curve on it goes (`removeArc`, either end); otherwise, when the same key comes right
 * after it, it is tied (with the other keys of its chord that repeat, core_09.AC75), else slurred to the next note of its hand.
 */
export function toggleArc(piece: EditorPiece, ref: NoteRef): Edit {
  return curveOn(piece, ref) ? removeArc(piece, ref) : addArc(piece, ref);
}

/**
 * A curve from the note onward: a tie to the same key right after it, else a slur to the next note of its hand. Refused
 * while a tie leaves its chord or a slur holds it; a tie into it does not stop a curve onward (ft_1_02d.AC57).
 */
export function addArc(piece: EditorPiece, ref: NoteRef): Edit {
  if (chordTied(piece, ref) || slurHolds(piece, ref)) return { ok: false, reason: 'slur-overlap' };
  return repeatsNext(piece, ref) ? toggleTie(piece, ref) : toggleSlur(piece, ref);
}

/** The ties into the note's chord: the heads of the chord before whose tie enters one of its keys. */
function tiesInto(piece: EditorPiece, note: EditorNote): EditorNote[] {
  const chord = piece.notes.filter((n) => n.hand === note.hand && n.bar === note.bar && n.start === note.start);
  return piece.notes.filter((p) => p.tieNext && chord.includes(tieTargetOf(piece, p)!));
}

/** Whether a curve touches the note (ft_1_02d.AC57): a tie out of its chord or into it, or a slur over it. */
export function curveOn(piece: EditorPiece, ref: NoteRef): boolean {
  const note = findNote(piece, ref);
  return !!note && (chordTied(piece, ref) || tiesInto(piece, note).length > 0 || slurHolds(piece, ref));
}

/**
 * Takes away every curve on the note, from either end (ft_1_02d.AC57): the ties out of its chord and into it, and the slur
 * over it. The notes stay. Refused when no curve touches it.
 */
export function removeArc(piece: EditorPiece, ref: NoteRef): Edit {
  const note = findNote(piece, ref);
  if (!note || !curveOn(piece, ref)) return { ok: false, reason: 'slur-none' };
  let next = chordTied(piece, ref) ? toggleTie(piece, ref) : { ok: true as const, piece };
  if (!next.ok) return next;
  const into = new Set(tiesInto(next.piece, findNote(next.piece, ref)!));
  if (into.size > 0) {
    next = { ok: true, piece: { ...next.piece, notes: next.piece.notes.map((n) => {
      if (!into.has(n)) return n;
      const untied = { ...n };
      delete untied.tieNext;
      return untied;
    }) } };
  }
  return slurHolds(next.piece, ref) ? removeSlur(next.piece, ref) : next;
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
