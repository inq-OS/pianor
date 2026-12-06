/**
 * Ties in the editor (core_09.AC13): a parent ties the selected note to the next note of the same pitch, also across a bar
 * line, or takes the tie away with a second press. A chord is tied as a whole, note by note to the same pitches. Pure.
 */
import { LENGTH_TICKS, findNote, placeAfter, tickOf, soundingMidi, type Edit, type EditorNote, type EditorPiece, type NoteRef } from './model.ts';
import { repeatsOf } from './repeats.ts';

/**
 * The note a tie from `note` enters: same hand, same sounding pitch, starting where `note` ends. Null when there is none, or
 * when the tie would cross a repeat sign (ABC has no tie across one). Also used when the ABC is written, so a tie whose
 * target was edited away is not written (it would not compile).
 */
export function tieTargetOf(piece: EditorPiece, note: EditorNote): EditorNote | null {
  const { bar, start } = placeAfter(piece, note.bar, note.start + LENGTH_TICKS[note.length]);
  if (bar !== note.bar && repeatsOf(piece).some((r) => r.endBar === note.bar || r.startBar === bar)) return null;
  return piece.notes.find((n) => n.hand === note.hand && n.bar === bar && n.start === start && soundingMidi(n) === soundingMidi(note)) ?? null;
}

/** The notes that start with `note` in its hand, bar and time: its chord (a single note is a chord of one). */
function chordOf(piece: EditorPiece, note: EditorNote): EditorNote[] {
  return piece.notes.filter((n) => n.hand === note.hand && n.bar === note.bar && n.start === note.start);
}

/**
 * The heads of a chord that can be tied (core_09.AC75): those with a note of their pitch right after them. A chord ties
 * only the keys that repeat, so C+E then C+G ties the C alone. Empty when no head has a target.
 */
const sameOnset = (a: EditorNote, b: EditorNote) => a.bar === b.bar && a.start === b.start;

function tiedHeads(piece: EditorPiece, chord: readonly EditorNote[]): EditorNote[] {
  return chord.filter((n) => tieTargetOf(piece, n) !== null);
}

/**
 * "Tie" on the selected note or chord (core_09.AC13): every key of the chord that is there again right after it is tied,
 * so a C/G chord ties to the next C/G, and C/E to C/G ties the C alone (core_09.AC75). A second press takes the ties away
 * from the whole chord. Pure.
 */
export function toggleTie(piece: EditorPiece, ref: NoteRef): Edit {
  const note = findNote(piece, ref);
  if (!note) return { ok: false, reason: 'no-note' };
  const chord = chordOf(piece, note);
  if (chord.some((n) => n.tieNext)) return { ok: true, piece: withTies(piece, chord, false) };
  const heads = tiedHeads(piece, chord);
  if (heads.length === 0) return { ok: false, reason: 'tie-none' };
  return { ok: true, piece: withTies(piece, heads, true) };
}

/** Whether the note's chord is tied (any head of it): a press of tie then takes the tie away. */
export function chordTied(piece: EditorPiece, ref: NoteRef): boolean {
  const note = findNote(piece, ref);
  return !!note && chordOf(piece, note).some((n) => n.tieNext);
}

/**
 * "Tie all" (core_09.AC13): every chord that has its matching chord right after it is tied, so a repeated figure is tied
 * across the whole piece in one press. Chords already tied stay tied; nothing is untied. Pure.
 */
export function tieAll(piece: EditorPiece): Edit {
  const todo = new Set<EditorNote>();
  for (const n of piece.notes) {
    if (n.tieNext) continue;
    const chord = chordOf(piece, n);
    if (chord.some((c) => c.tieNext)) continue;
    // a whole repeated chord only: a key that repeats in a changing chord is often struck again
    const heads = tiedHeads(piece, chord);
    if (heads.length === chord.length && heads.every((h) => sameOnset(tieTargetOf(piece, h)!, tieTargetOf(piece, heads[0]!)!))) heads.forEach((c) => todo.add(c));
  }
  if (todo.size === 0) return { ok: false, reason: 'tie-none' };
  return { ok: true, piece: { ...piece, notes: piece.notes.map((n) => (todo.has(n) ? { ...n, tieNext: true } : n)) } };
}

/**
 * Whether the ABC writes a tie for this note: it is tied and its target is there (a whole chord after the chord, a key
 * alone inside the brackets, core_09.AC75). The ABC and the chart both use this one rule. Pure.
 */
export function tieWritten(piece: EditorPiece, note: EditorNote): boolean {
  return note.tieNext === true && tieTargetOf(piece, note) !== null;
}

/**
 * Whether some note has a later note of its pitch in its hand but no tie target: the same pitch is there, only not right
 * after it (another note or a rest sits between). Tells the author why "tie all" found nothing to tie. Pure.
 */
export function samePitchNotAdjacent(piece: EditorPiece): boolean {
  const tick = (n: EditorNote) => tickOf(piece, n.bar, n.start);
  return piece.notes.some((n) => {
    if (tieTargetOf(piece, n)) return false;
    return piece.notes.some((m) => m.hand === n.hand && soundingMidi(m) === soundingMidi(n) && tick(m) > tick(n));
  });
}

function withTies(piece: EditorPiece, chord: readonly EditorNote[], tied: boolean): EditorPiece {
  return {
    ...piece,
    notes: piece.notes.map((n) => {
      if (!chord.includes(n)) return n;
      const rest: EditorNote = { ...n };
      delete rest.tieNext;
      return tied ? { ...rest, tieNext: true } : rest;
    }),
  };
}

/**
 * Pick two notes (core_09.AC13): the chord of `from` ties into the chord of `into` where `into` is the chord the tie would
 * enter; only the keys of `from` that are there again are tied (core_09.AC75). Pure.
 */
export function tieInto(piece: EditorPiece, from: NoteRef, into: NoteRef): Edit {
  const note = findNote(piece, from);
  const target = findNote(piece, into);
  if (!note || !target) return { ok: false, reason: 'no-note' };
  // the heads that reach the clicked chord at its time, in the same hand (tieTargetOf already matches the pitch): the keys
  // that repeat there are tied, the others not (core_09.AC75)
  const heads = tiedHeads(piece, chordOf(piece, note)).filter((n) => {
    const t = tieTargetOf(piece, n)!;
    return target.hand === note.hand && t.bar === target.bar && t.start === target.start;
  });
  if (heads.length === 0) return { ok: false, reason: 'tie-none' };
  return { ok: true, piece: withTies(piece, heads, true) };
}
