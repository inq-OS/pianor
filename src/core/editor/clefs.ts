/**
 * Clef changes in the piece maker (core_09.AC114): from a place on, or over selected bars, a hand's staff goes on in the other
 * clef. The notes stay as they sound, and only the line or space each is printed on changes. There are two clefs, so one
 * press is enough: where a change stands, the other clef is the one before it, and the change is gone. Pure.
 */
import { naturalAtPosition, staffPosition, type Clef } from '../chart/pitch.ts';
import { clefsOfHand, HAND_CLEF, otherClef, withClefs } from './handClefs.ts';
import { barLength, barStartTick, fitBars, handsOf, LENGTH_TICKS, restsFor, tickOf, type EditorClef, type EditorHand, type EditorPiece, type NoteRef, type SlurOnset } from './model.ts';
import { octavesUpOf } from './octaves.ts';
import { roadOf, withRoad } from './road.ts';

/** Bars from the first to the last, both included (as `BarRange` of the bar edits). */
interface BarRange {
  from: number;
  to: number;
}
type Place = SlurOnset & { hand: EditorHand };
export type WrittenClef = EditorClef & { tick: number };

const endOf = (piece: EditorPiece): number => barStartTick(piece, piece.bars - 1) + barLength(piece, piece.bars - 1);

/** Every note, chord and rest of a hand in time order. */
function eventsOf(piece: EditorPiece, hand: EditorHand): { bar: number; start: number; tick: number; end: number; rest: boolean }[] {
  const event = (e: { bar: number; start: number }, ticks: number, rest: boolean) => ({ bar: e.bar, start: e.start, tick: tickOf(piece, e.bar, e.start), end: tickOf(piece, e.bar, e.start) + ticks, rest });
  return [
    ...piece.notes.filter((n) => n.hand === hand).map((n) => event(n, LENGTH_TICKS[n.length], false)),
    ...restsFor(piece, hand).map((r) => event(r, r.length === 'bar' ? barLength(piece, r.bar) : LENGTH_TICKS[r.length], true)),
  ].sort((a, b) => a.tick - b.tick);
}

/**
 * The changes the ABC and the chart write, in time order: each before a note or a rest. One the music has grown over goes to
 * the note after the one that holds there, or to the start of the rest there; one past the end is not written.
 */
export function clefsWritten(piece: EditorPiece): WrittenClef[] {
  if (!piece.clefs) return [];
  return handsOf(piece).flatMap((hand) => {
    const events = eventsOf(piece, hand);
    const placed = clefsOfHand(piece.clefs, hand).flatMap((c) => {
      const tick = tickOf(piece, c.bar, c.start);
      const over = events.find((e) => e.tick <= tick && tick < e.end);
      const at = over && (over.rest || over.tick === tick) ? over : events.find((e) => e.tick > tick);
      return at ? [{ hand, bar: at.bar, start: at.start, clef: c.clef }] : [];
    });
    return clefsOfHand(placed, hand).map((c) => ({ ...c, tick: tickOf(piece, c.bar, c.start) }));
  }).sort((a, b) => a.tick - b.tick || (a.hand === b.hand ? 0 : a.hand === 'RH' ? -1 : 1));
}

/**
 * The piece as the piece maker keeps it after an edit: its bars fitted (`fitBars`), the signs of its way back only where they can be played (`roadOf`), and each clef change where it is printed.
 * One left standing in the middle of a rest or a note would move again when the next note is written there, and that note
 * would stand on another line than the one clicked.
 */
export function keptPiece(piece: EditorPiece, floor?: number): EditorPiece {
  const barred = fitBars(piece, floor), road = roadOf(barred);
  const fitted = JSON.stringify(road) === JSON.stringify(barred.road) ? barred : withRoad(barred, road);
  if (!fitted.clefs) return fitted;
  const hands = handsOf(fitted);
  const settled = withClefs(fitted, [...fitted.clefs.filter((c) => !hands.includes(c.hand)), ...clefsWritten(fitted).map(({ hand, bar, start, clef }) => ({ hand, bar, start, clef }))]);
  return JSON.stringify(settled.clefs) === JSON.stringify(fitted.clefs) ? fitted : settled;
}

/** Whether a clef change stands at a place, so that the choice of the other clef takes it away; a hand's first clef is no change. */
export function changeStandsAt(piece: EditorPiece, at: Place): boolean {
  const tick = tickOf(piece, at.bar, at.start);
  return tick > 0 && clefsWritten(piece).some((c) => c.hand === at.hand && c.tick === tick);
}

/** The change in force at a place: the one its clef was written with, or none where the hand is still in its first clef. */
function changeAt(piece: EditorPiece, at: Place): WrittenClef | undefined {
  const tick = tickOf(piece, at.bar, at.start);
  return clefsWritten(piece).filter((c) => c.hand === at.hand && c.tick <= tick).at(-1);
}

/** The clef a hand's staff is in at a place. */
export const clefAt = (piece: EditorPiece, at: Place): Clef => changeAt(piece, at)?.clef ?? HAND_CLEF[at.hand];

/** The clef `clef` for a hand from `from` to `to` (ticks); after it the staff goes on as it did. */
function setOver(piece: EditorPiece, hand: EditorHand, from: SlurOnset, to: SlurOnset | null, clef: Clef): EditorPiece {
  const a = tickOf(piece, from.bar, from.start), b = to ? tickOf(piece, to.bar, to.start) : endOf(piece);
  const kept = clefsWritten(piece).filter((c) => c.hand === hand && (c.tick < a || c.tick > b)).map(({ bar, start, clef: own }) => ({ hand, bar, start, clef: own }));
  const after = to && b < endOf(piece) ? [{ hand, ...to, clef: clefAt(piece, { hand, ...to }) }] : [];
  return withClefs(piece, [...(piece.clefs ?? []).filter((c) => c.hand !== hand), ...kept, { hand, bar: from.bar, start: from.start, clef }, ...after]);
}

/** The place a change asked for at `at` is written at: the note or the rest there. */
function onsetAt(piece: EditorPiece, at: Place): SlurOnset {
  const tick = tickOf(piece, at.bar, at.start), there = eventsOf(piece, at.hand).find((e) => e.tick <= tick && tick < e.end);
  return there ? { bar: there.bar, start: there.start } : { bar: at.bar, start: at.start };
}

/** The other clef from a place on, to the hand's next change; pressed where a change stands it takes that change away. */
export function turnClef(piece: EditorPiece, at: Place): EditorPiece {
  const from = onsetAt(piece, at), here = { hand: at.hand, ...from }, tick = tickOf(piece, from.bar, from.start);
  const next = clefsWritten(piece).find((c) => c.hand === at.hand && c.tick > tick);
  return setOver(piece, at.hand, from, next ? { bar: next.bar, start: next.start } : null, otherClef(clefAt(piece, here)));
}

/** Where the clef in force at a place was written: the clef at the start of a line is changed there. */
export function clefStart(piece: EditorPiece, at: Place): Place {
  const change = changeAt(piece, at);
  return change ? { hand: at.hand, bar: change.bar, start: change.start } : { hand: at.hand, bar: 0, start: 0 };
}

/** The other clef over whole bars than the one they start in; the bars after them stay in theirs. */
export function turnClefBars(piece: EditorPiece, hand: EditorHand, range: BarRange): EditorPiece {
  const from = { bar: range.from, start: 0 };
  return setOver(piece, hand, from, range.to + 1 < piece.bars ? { bar: range.to + 1, start: 0 } : null, otherClef(clefAt(piece, { hand, ...from })));
}

/** The pitch on the same line or space at another place, or in the piece an edit made: a clef or an octave line between the two changes it. */
export function pitchThere(piece: EditorPiece, from: NoteRef, to: Place, after: EditorPiece = piece): Pick<NoteRef, 'step' | 'octave'> {
  const position = staffPosition({ step: from.step, alter: 0, octave: from.octave - octavesUpOf(piece, from) }, clefAt(piece, from));
  const there = naturalAtPosition(position, clefAt(after, to));
  return { step: there.step, octave: there.octave + octavesUpOf(after, to) };
}
