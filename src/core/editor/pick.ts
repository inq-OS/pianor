/**
 * Picking any part of a piece (ft_1_02g): chosen notes wherever they stand, or bars of one hand or both. Every tool of the
 * piece maker changes what is picked and nothing else. Pure: the screen holds the pick and draws it.
 */
import type { Chart } from '../chart/schema';
import type { StaffLayout } from '../layout/staff';
import { notesIn, type BarRange, type BarSelection } from './bars';
import { handsOf, keyAlterOf, mapGraces, LENGTH_TICKS, lengthsFor, refKey, refOf, STEP_LENGTHS, type EditorHand, type EditorLength, type EditorNote, type EditorPiece, type EditorSlur, type NoteRef } from './model';
import { meterAtBar } from './changes';
import { longNotes, type LongNote } from './longNotes';
import { moveTo } from './movePick';
import { changeNotes, type NotesEdit } from './noteEdits';
import { slursOf } from './slurRules';
import { barBoxes, barsInRect } from './staff';
import { tieWritten } from './ties';

/** What is picked: notes one by one, or bars with all that stands in them. */
export type Part = { kind: 'notes'; notes: readonly NoteRef[] } | { kind: 'bars'; bars: BarSelection };

/** The notes a tool changes. */
export function pickedNotes(piece: EditorPiece, pick: Part): NoteRef[] {
  if (pick.kind === 'bars') return notesIn(piece, pick.bars);
  const held = new Set(pick.notes.map(refKey));
  return piece.notes.filter((n) => held.has(refKey(n))).map(refOf);
}

/** Bars in the hands given; every hand of the piece is the whole bars, which name no hand. */
export function barsOf(piece: { hands: EditorPiece['hands'] }, range: BarRange, hands: readonly EditorHand[]): BarSelection {
  const { from, to } = range, own = handsOf(piece).filter((hand) => hands.includes(hand));
  return own.length === handsOf(piece).length || own.length === 0 ? { from, to } : { from, to, hands: own };
}

/** The bars between two places, in the hands of both: the first place clicked and the one Shift + clicked (AC2). */
export function barsBetween(piece: EditorPiece, a: { bar: number; hand: EditorHand }, b: { bar: number; hand: EditorHand }): BarSelection {
  return barsOf(piece, { from: Math.min(a.bar, b.bar), to: Math.max(a.bar, b.bar) }, [a.hand, b.hand]);
}

/** The same bars in the next hands: both, the left, the right, and both again (AC2). A one-hand piece has only its own. */
export function nextHands(piece: EditorPiece, bars: BarSelection): BarSelection {
  if (handsOf(piece).length === 1) return bars;
  if (!bars.hands || bars.hands.length !== 1) return barsOf(piece, bars, ['LH']);
  return barsOf(piece, bars, bars.hands[0] === 'LH' ? ['RH'] : ['RH', 'LH']);
}

/** Ctrl + click on a note: it joins the pick, or leaves it when it is in it (AC1). */
export function togglePick(notes: readonly NoteRef[], ref: NoteRef): NoteRef[] {
  const without = notes.filter((n) => refKey(n) !== refKey(ref));
  return without.length < notes.length ? without : [...notes, refOf(ref)];
}

/** The last bar with a note, from 0; 0 in an empty piece. */
const lastBar = (piece: EditorPiece) => Math.max(0, ...piece.notes.map((n) => n.bar));

/**
 * The pick one size wider (AC3): notes to every note of the same key and sign in their hand; that to the whole hand; one hand
 * to both; nothing picked to both hands at once. A step that would add nothing is passed over; the widest stays.
 */
export function widen(piece: EditorPiece, pick: Part | null): Part {
  const whole = { from: 0, to: lastBar(piece) };
  const all: Part = { kind: 'bars', bars: whole };
  if (!pick) return all;
  const now = pickedNotes(piece, pick);
  const hands = pick.kind === 'bars' ? [...(pick.bars.hands ?? handsOf(piece))] : [...new Set(now.map((n) => n.hand))];
  if (pick.kind === 'notes') {
    const sound = (n: EditorNote) => `${n.hand}|${n.step}|${n.octave}|${n.alter}`;
    const held = new Set(now.map(refKey));
    const kinds = new Set(piece.notes.filter((n) => held.has(refKey(n))).map(sound));
    const alike = piece.notes.filter((n) => kinds.has(sound(n))).map(refOf);
    if (alike.length > now.length) return { kind: 'notes', notes: alike };
  }
  const hand = barsOf(piece, whole, hands);
  const wider = pick.kind === 'notes' || pick.bars.from > 0 || pick.bars.to < whole.to;
  return wider ? { kind: 'bars', bars: hand } : all;
}

type Rect = { x1: number; y1: number; x2: number; y2: number };

/** The hand whose staff a point is on or nearest to, on a page; null with no line there. */
function handAt(layout: StaffLayout, page: number, y: number): EditorHand | null {
  const staves = layout.systems.filter((s) => s.page === page).flatMap((s) => s.staves);
  const off = (staff: (typeof staves)[number]) => Math.max(staff.topLineY - y, y - staff.bottomLineY, 0);
  const near = staves.reduce<(typeof staves)[number] | null>((best, s) => (!best || off(s) < off(best) ? s : best), null);
  return near && (near.trackId.toUpperCase() as EditorHand);
}

/**
 * What a box drawn from one corner to the other picks (AC2): exactly the note heads inside it, whatever bars they stand in.
 * A box round whole bars, from bar line to bar line with every note there of the hands it covers, picks those bars, and so
 * does a box with no note in it, so bars are copied with their rests and empty ones can be picked.
 */
export function framed(piece: EditorPiece, chart: Chart, layout: StaffLayout, page: number, rect: Rect): Part | null {
  const [left, right] = [Math.min(rect.x1, rect.x2), Math.max(rect.x1, rect.x2)];
  const [top, bottom] = [Math.min(rect.y1, rect.y2), Math.max(rect.y1, rect.y2)];
  const inside = new Set(layout.notes
    .filter((n) => layout.systems[n.system]?.page === page && n.x >= left && n.x <= right && n.y >= top && n.y <= bottom)
    .map((n) => {
      const { track, bar, tick, spelling } = chart.notes[n.index]!;
      return refKey({ hand: track.toUpperCase() as EditorHand, bar, start: tick - chart.bars[bar]!.startTick, step: spelling.step, octave: spelling.octave });
    }));
  const notes = piece.notes.filter((n) => inside.has(refKey(n))).map(refOf);
  const range = barsInRect(layout, page, rect);
  // every staff the box crosses, and the ones its corners are nearest to
  const crossed = layout.systems.filter((s) => s.page === page).flatMap((s) => s.staves)
    .filter((staff) => staff.bottomLineY >= top && staff.topLineY <= bottom).map((staff) => staff.trackId.toUpperCase() as EditorHand);
  const hands = [...crossed, handAt(layout, page, rect.y1), handAt(layout, page, rect.y2)].filter((hand) => hand !== null);
  if (!range || hands.length === 0) return notes.length > 0 ? { kind: 'notes', notes } : null;
  if (notes.length === 0) return { kind: 'bars', bars: barsOf(piece, range, hands) };
  // one staff space of slack: a box a little short of the bar line, or a little over it, is still round the bars
  const near = layout.staffSpace;
  const whole = Array.from({ length: range.to - range.from + 1 }, (_, i) => range.from + i)
    .filter((bar) => barBoxes(layout, { from: bar, to: bar }).every((b) => b.x1 >= left - near && b.x2 <= right + near));
  if (whole.length === 0) return { kind: 'notes', notes };
  const bars = barsOf(piece, { from: whole[0]!, to: whole.at(-1)! }, hands);
  const all = new Set(notesIn(piece, bars).map(refKey));
  return notes.length === all.size && notes.every((n) => all.has(refKey(n))) ? { kind: 'bars', bars } : { kind: 'notes', notes };
}

/** The layout with only the staves of the hands picked, so what is drawn over picked bars stands on those. */
export function handLayout(layout: StaffLayout, bars: BarSelection): StaffLayout {
  if (!bars.hands) return layout;
  const tracks = bars.hands.map((hand) => hand.toLowerCase());
  return { ...layout, systems: layout.systems.map((s) => ({ ...s, staves: s.staves.filter((staff) => tracks.includes(staff.trackId)) })) };
}

/** The boxes that light picked bars: `barBoxes`, only over the staves of the hands picked. */
export function pickBoxes(layout: StaffLayout, bars: BarSelection): ReturnType<typeof barBoxes> {
  return barBoxes(handLayout(layout, bars), bars);
}

/** Every note given with the sign the key gives its letter there (ft_1_02g.AC12): the passage follows a key set after it was written. */
export function setKeySigns(piece: EditorPiece, refs: readonly NoteRef[]): NotesEdit {
  return changeNotes(piece, refs, (n) => mapGraces({ ...n, alter: keyAlterOf(piece, n.step, n.bar) }, (g) => ({ ...g, alter: keyAlterOf(piece, g.step, n.bar) })));
}

/** The notes whose tie or slur an edit of pitches leaves unwritten: two notes that are no longer one pitch, or now are. */
export function curvesLost(before: EditorPiece, after: EditorPiece): NoteRef[] {
  const tied = new Set(after.notes.filter((n) => tieWritten(after, n)).map(refKey));
  const curve = ({ hand, from, to }: EditorSlur) => [refKey({ hand, ...from, step: 'C', octave: 0 }), refKey({ hand, ...to, step: 'C', octave: 0 })].join();
  const slurred = new Set(slursOf(after).map(curve));
  const ends = slursOf(before).filter((s) => !slurred.has(curve(s))).flatMap(({ hand, from, to }) => [from, to].map((o) => ({ hand, ...o })));
  return before.notes.filter((n) => (tieWritten(before, n) && !tied.has(refKey(n))) || ends.some((o) => o.hand === n.hand && o.bar === n.bar && o.start === n.start)).map(refOf);
}

/** The notes of a hand from a note's start to the end of the piece (ft_1_02g.AC13), so all of it moves on when a beat is put in or taken out. */
export function restOfHand(piece: EditorPiece, from: Pick<NoteRef, 'hand' | 'bar' | 'start'>): NoteRef[] {
  return piece.notes.filter((n) => n.hand === from.hand && (n.bar > from.bar || (n.bar === from.bar && n.start >= from.start))).map(refOf);
}

/** The sign every note given has, or null when they differ or there is none. */
export function commonAlter(piece: EditorPiece, refs: readonly NoteRef[]): EditorNote['alter'] | null {
  const held = new Set(refs.map(refKey));
  const alters = new Set(piece.notes.filter((n) => held.has(refKey(n))).map((n) => n.alter));
  return alters.size === 1 ? [...alters][0]! : null;
}

/** The notes given with every other head of their chords: a chord has one length. */
export function wholeChords(piece: EditorPiece, refs: readonly NoteRef[]): NoteRef[] {
  const at = (n: NoteRef) => `${n.hand}|${n.bar}|${n.start}`;
  const places = new Set(refs.map(at));
  return piece.notes.filter((n) => places.has(at(n))).map(refOf);
}

/** Every note given, with its chord, of this length; refused when one does not fit before the next note. */
export function setLengths(piece: EditorPiece, refs: readonly NoteRef[], length: EditorLength): NotesEdit {
  return withTicks(piece, wholeChords(piece, refs), () => LENGTH_TICKS[length]);
}

/** Every note given, with its chord, one length longer or shorter; one already at the end of the lengths stays as it is. */
export function stepLengths(piece: EditorPiece, refs: readonly NoteRef[], direction: 1 | -1): NotesEdit {
  const chords = wholeChords(piece, refs);
  const stepOf = ({ parts, ticks }: LongNote): number => {
    const allowed = STEP_LENGTHS.filter((l) => lengthsFor(meterAtBar(piece, parts[0]!.bar)).includes(l)).map((l) => LENGTH_TICKS[l]);
    return (direction > 0 ? allowed.find((l) => l > ticks) : allowed.reverse().find((l) => l < ticks)) ?? ticks;
  };
  const longs = longNotes(piece, new Set(chords.map(refKey)));
  if (longs.length > 0 && longs.every((n) => stepOf(n) === n.ticks)) return { ok: false, reason: direction > 0 ? 'longest' : 'shortest', at: chords };
  return withTicks(piece, chords, stepOf);
}

/** Whole chords at other lengths, as they sound: one that comes to lie over a bar line is tied notes (ft_1_02g.AC14). */
function withTicks(piece: EditorPiece, chords: readonly NoteRef[], ticks: (note: LongNote) => number): NotesEdit {
  return moveTo(piece, chords, (n) => ({ hand: n.parts[0]!.hand, at: n.at, ticks: ticks(n) }), true);
}

/** This finger on every note given, the author's own; null takes their fingers away. A note tied over a bar line has it on its first part. */
export function setFingers(piece: EditorPiece, refs: readonly NoteRef[], finger: 1 | 2 | 3 | 4 | 5 | null): NotesEdit {
  const later = new Set(longNotes(piece, new Set(refs.map(refKey))).flatMap(({ parts }) => parts.slice(1).map(refKey)));
  return changeNotes(piece, refs, (n) => {
    if (finger !== null && later.has(refKey(n))) return n;
    const next: EditorNote = { ...n };
    delete next.finger;
    delete next.fingerAuto;
    return finger === null ? next : { ...next, finger };
  });
}
