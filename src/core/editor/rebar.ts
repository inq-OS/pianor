/**
 * A written piece in another time (ft_1_02d.AC56): every note and placed rest stays where it sounds and as long, and the bar
 * lines of the new time are drawn through the music. A note a new bar line cuts is split and tied, so it still sounds as
 * one; a length the staff has no single note for is written as tied notes too. What goes past the longest piece (MAX_BARS)
 * is lost. The change is always made, however messy: fixing a re-barred piece is quicker than writing it again. Pure.
 */
import {
  barLength, BARS_MIN, pickupTicks, sameMeter, unitTicks, withMeter, type EditorMeter, EDITOR_LENGTHS, LENGTH_TICKS, MAX_BARS, placedRests, PLAIN_RESTS, settleSlurs, tickOf, withRests,
  type EditorLength, type EditorNote, type EditorPiece, type PlacedRest,
} from './model.ts';
import { repeatsOf } from './repeats.ts';


/** How the notes came through (counted per head): unchanged in length, split into tied notes, or lost past the last bar. */
export interface RebarReport {
  notes: number;
  kept: number;
  split: number;
  lost: number;
}

export interface Rebarred {
  piece: EditorPiece;
  report: RebarReport;
}

type Shape = Pick<EditorPiece, 'beats' | 'unit' | 'bars' | 'pickup'>;

/** The ticks the piece holds: its bars, a pick-up and the short last bar after it making one whole bar. */
function capacity(shape: Shape): number {
  return tickOf(shape, shape.bars - 1, 0) + barLength(shape, shape.bars - 1);
}

/** The fewest bars (BARS_MIN at least, MAX_BARS at most) in which `ticks` fit with this time and pick-up. */
function barsFor(shape: Omit<Shape, 'bars'>, ticks: number): number {
  for (let bars = BARS_MIN; bars < MAX_BARS; bars++) if (capacity({ ...shape, bars }) >= ticks) return bars;
  return MAX_BARS;
}

/** The place of an absolute tick: its bar and the ticks into it (the bar past the last when it is at or past the end). */
function placeOf(shape: Shape, tick: number): { bar: number; start: number } {
  let bar = 0, from = 0;
  // by each bar's own length: the last bar after a pick-up is short, and what lies past it is in no bar
  while (bar < shape.bars && from + barLength(shape, bar) <= tick) from += barLength(shape, bar++);
  return { bar, start: tick - from };
}

/** `ticks` as lengths, longest first, each taken from `lengths` (which hold a sixteenth, so every grid length is made). */
function lengthsOf<L extends string>(ticks: number, lengths: readonly L[], tickOfLength: (l: L) => number): L[] {
  const out: L[] = [];
  let left = ticks;
  while (left > 0) {
    const length = lengths.find((l) => tickOfLength(l) <= left);
    if (!length) break;
    out.push(length);
    left -= tickOfLength(length);
  }
  return out;
}

/** The span [from, to) cut at the bar lines of `shape` and into written lengths: each piece's bar, start and length. */
export function cut<L extends string>(shape: Shape, from: number, to: number, lengths: readonly L[], tickOfLength: (l: L) => number): { bar: number; start: number; length: L }[] {
  const out: { bar: number; start: number; length: L }[] = [];
  let at = from;
  while (at < to) {
    const { bar, start } = placeOf(shape, at);
    if (bar >= shape.bars) break;
    const end = Math.min(to, at - start + barLength(shape, bar));
    let s = start;
    for (const length of lengthsOf(end - at, lengths, tickOfLength)) {
      out.push({ bar, start: s, length });
      s += tickOfLength(length);
    }
    at = end;
  }
  return out;
}

/**
 * The piece in another time (ft_1_02d.AC56, any the piece maker writes: core_09.AC77). A pick-up keeps its length where the new bar has room for it (else what is left
 * over a whole new bar, or none), so the downbeats after it stay downbeats. The piece keeps at least its length.
 */
export function rebar(piece: EditorPiece, meter: EditorMeter): Rebarred {
  const heads = piece.notes.length;
  if (sameMeter(meter, piece)) return { piece, report: { notes: heads, kept: heads, split: 0, lost: 0 } };
  // the pick-up in beats of the new meter's note: kept where it is whole beats of it (core_09.AC77), else none
  const unit = unitTicks(meter);
  const pickupLength = pickupTicks(piece) % (meter.beats * unit);
  const pickupBeats = pickupLength % unit === 0 ? pickupLength / unit : 0;
  const timed = withMeter({ beats: piece.beats }, meter);
  const base: Omit<Shape, 'bars'> = pickupBeats > 0 ? { ...timed, pickup: pickupBeats } : timed;
  const at = (e: { bar: number; start: number }) => tickOf(piece, e.bar, e.start);
  const lastEnd = Math.max(0, ...[...piece.notes, ...placedRests(piece)].map((e) => at(e) + LENGTH_TICKS[e.length]));
  const bars = barsFor(base, Math.max(lastEnd, capacity(piece)));
  const shape: Shape = { ...base, bars };

  const report: RebarReport = { notes: heads, kept: 0, split: 0, lost: 0 };
  const notes: EditorNote[] = [];
  for (const note of piece.notes) {
    const from = at(note);
    const parts = cut(shape, from, from + LENGTH_TICKS[note.length], EDITOR_LENGTHS, (l: EditorLength) => LENGTH_TICKS[l]);
    if (parts.length === 0) {
      report.lost++;
      continue;
    }
    if (parts.length === 1 && parts[0]!.length === note.length) report.kept++;
    else report.split++;
    // a note cut at the last bar keeps no tie out: what it tied into is lost
    const cutShort = parts.reduce((sum, p) => sum + LENGTH_TICKS[p.length], 0) < LENGTH_TICKS[note.length];
    parts.forEach((part, i) => {
      // the first part keeps what is written on the note's head; the tie out of the note stays on its last part
      const made: EditorNote = i === 0 ? { ...note, ...part } : { hand: note.hand, step: note.step, octave: note.octave, alter: note.alter, ...part };
      delete made.tieNext;
      if (i < parts.length - 1 || (note.tieNext && !cutShort)) made.tieNext = true;
      notes.push(made);
    });
  }
  const rests: PlacedRest[] = placedRests(piece).flatMap((rest) =>
    // a rest a new bar line cuts is written in plain rests; one that is not keeps its length, dotted ones too
    cut(shape, at(rest), at(rest) + LENGTH_TICKS[rest.length], [rest.length, ...PLAIN_RESTS], (l: EditorLength) => LENGTH_TICKS[l]).map((part) => ({ hand: rest.hand, ...part })),
  );

  // in time order, as the edits keep them (a chord's split heads were added head by head)
  notes.sort((x, y) => tickOf(shape, x.bar, x.start) - tickOf(shape, y.bar, y.start));
  const moved: EditorPiece = { ...withMeter(piece, meter), ...shape, notes };
  if (pickupBeats === 0) delete moved.pickup;
  // a slur keeps its ends on the notes it joined; `settleSlurs` fits it to what is left
  if (piece.slurs) moved.slurs = piece.slurs.map((s) => ({ ...s, from: placeOf(shape, at(s.from)), to: placeOf(shape, at(s.to)) }));
  // a repeat runs from the bar its start sign falls in to the bar its end sign closes
  const repeats = repeatsOf(piece)
    .map((r) => ({ startBar: placeOf(shape, tickOf(piece, r.startBar, 0)).bar, endBar: placeOf(shape, tickOf(piece, r.endBar, 0) + barLength(piece, r.endBar) - 1).bar }))
    .filter((r, i, all) => r.endBar < bars && r.startBar <= r.endBar && (i === 0 || r.startBar > all[i - 1]!.endBar));
  delete moved.repeats;
  if (repeats.length > 0) moved.repeats = repeats;
  return { piece: settleSlurs(withRests(moved, rests)), report };
}

/** The share of heads that came through unchanged, 0 to 100 (100 for a piece with no notes). */
export function keptPercent(report: RebarReport): number {
  return report.notes === 0 ? 100 : Math.floor((100 * report.kept) / report.notes);
}

