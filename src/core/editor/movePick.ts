/**
 * Moving what is picked (ft_1_02g.AC7, AC8): to the other hand, or earlier and later in time, over what is free there. The
 * slurs, octave lines and wedges wholly over picked notes go with them; every other note stays as it was. Pure, one call is
 * one undo step.
 */
import { meterAtBar } from './changes';
import { lineBetween, lineSpan, onsetsBetween, withOctaves, withWedges, type HandLine } from './handLines';
import { barStartTick, LENGTH_TICKS, placedRests, refKey, refOf, withRests, withSlurs, type EditorNote, type EditorPiece, type NoteRef, type SlurOnset } from './model';
import { placeAt } from './noteClip';
import { changeNotes, type NotesEdit } from './noteEdits';
import { slurProblem, slurSpan } from './slurRules';
import { tieTargetOf } from './ties';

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
  if (lost.length > 0) return { ok: false, reason: 'bar', at: lost.map(refOf) };
  return moved(piece, refs, (n) => ({ ...n, ...to(n)! }));
}

/** The earliest beat of the notes given decides how far a move by a beat goes. */
export function shiftBeat(piece: EditorPiece, refs: readonly NoteRef[], direction: 1 | -1): NotesEdit {
  if (refs.length === 0) return { ok: false, reason: 'no-note', at: [] };
  return shiftNotes(piece, refs, direction * beatTicks(piece, Math.min(...refs.map((n) => n.bar))));
}

function moved(piece: EditorPiece, refs: readonly NoteRef[], change: (note: EditorNote) => EditorNote): NotesEdit {
  const held = new Set(refs.map(refKey));
  const picked = piece.notes.filter((n) => held.has(refKey(n)));
  // a line goes with the notes when all it lies over is picked, and then leaves its old place
  const [slurs, octaves, wedges] = [piece.slurs ?? [], piece.octaves ?? [], piece.wedges ?? []];
  const carried = (hand: EditorNote['hand'], [from, to]: [number, number]) => {
    const under = onsetsBetween(piece, hand, from, to);
    return under.length > 0 && under.every((o) => piece.notes.every((n) => n.hand !== hand || n.bar !== o.bar || n.start !== o.start || held.has(refKey(n))));
  };
  const goes = { slurs: slurs.filter((s) => carried(s.hand, slurSpan(piece, s))), octaves: octaves.filter((o) => carried(o.hand, lineSpan(piece, o))), wedges: wedges.filter((w) => carried(w.hand, lineSpan(piece, w))) };
  let bare = piece;
  if (goes.slurs.length > 0) bare = withSlurs(bare, slurs.filter((s) => !goes.slurs.includes(s)));
  if (goes.octaves.length > 0) bare = withOctaves(bare, octaves.filter((o) => !goes.octaves.includes(o)));
  if (goes.wedges.length > 0) bare = withWedges(bare, wedges.filter((w) => !goes.wedges.includes(w)));

  // a placed rest is free time: one a note comes to stand in gives way
  const places = picked.map(change);
  const rests = placedRests(piece).filter((r) => !places.some((n) => n.hand === r.hand && n.bar === r.bar && n.start < r.start + LENGTH_TICKS[r.length] && r.start < n.start + LENGTH_TICKS[n.length]));
  const made = changeNotes(rests.length < placedRests(piece).length ? withRests(bare, rests) : bare, refs, change);
  if (!made.ok) return made;

  let next = settledTies(piece, made.piece, held, change);
  const onset = (hand: EditorNote['hand'], at: SlurOnset) => {
    const { bar, start, hand: now } = change(picked.find((n) => n.hand === hand && n.bar === at.bar && n.start === at.start)!);
    return { hand: now, at: { bar, start } };
  };
  const place = <T extends { hand: EditorNote['hand']; from: SlurOnset; to: SlurOnset }>(line: T): T =>
    ({ ...line, hand: onset(line.hand, line.from).hand, from: onset(line.hand, line.from).at, to: onset(line.hand, line.to).at });
  // each only where it fits, as in a paste
  for (const slur of goes.slurs.map(place)) if (!slurProblem(next, slur)) next = withSlurs(next, [...(next.slurs ?? []), slur]);
  const free = (line: HandLine, all: readonly HandLine[]) => !lineBetween(next, all, line.hand, ...lineSpan(next, line));
  for (const line of goes.octaves.map(place)) if (free(line, next.octaves ?? [])) next = withOctaves(next, [...(next.octaves ?? []), line]);
  for (const line of goes.wedges.map(place)) if (free(line, next.wedges ?? [])) next = withWedges(next, [...(next.wedges ?? []), line]);
  return { ...made, piece: next };
}

/** The ties after a move: one whose two notes still follow each other stays, any other goes, so no note is held on by surprise. */
function settledTies(before: EditorPiece, after: EditorPiece, held: ReadonlySet<string>, change: (note: EditorNote) => EditorNote): EditorPiece {
  const now = (n: EditorNote) => refKey(held.has(refKey(n)) ? change(n) : n);
  const wanted = new Map(before.notes.filter((n) => n.tieNext).map((n) => {
    const target = tieTargetOf(before, n);
    return [now(n), target && now(target)];
  }));
  return { ...after, notes: after.notes.map((n) => {
    const target = wanted.get(refKey(n));
    if (!n.tieNext || !target) return n;
    const next = tieTargetOf(after, n);
    if (next && refKey(next) === target) return n;
    const free = { ...n };
    delete free.tieNext;
    return free;
  }) };
}
