/**
 * A written piece in another time (ft_1_02d.AC56): every note and placed rest stays where it sounds and as long, and the bar
 * lines of the new time are drawn through the music. A note a new bar line cuts is split and tied, so it still sounds as
 * one; a length the staff has no single note for is written as tied notes too. What goes past the longest piece (MAX_BARS)
 * is lost. The change is always made, however messy: fixing a re-barred piece is quicker than writing it again. Pure.
 */
import {
  barLength, BARS_MIN, pickupTicks, sameMeter, unitTicks, type EditorMeter, EDITOR_LENGTHS, LENGTH_TICKS, MAX_BARS, placedRests, PLAIN_RESTS, settleSlurs, tickOf, wholeFirstBar, withRests,
  type BarShape, type EditorLength, type EditorNote, type EditorPiece, type PlacedRest,
} from './model.ts';
import { keyChanges, keyAtBar, meterAtBar, meterChanges, metersPerBar, meterTicks, withKeysPerBar, withMetersPerBar, type EditorKey } from './changes.ts';
import { withClefs } from './handClefs.ts';
import type { HandLine } from './handLines.ts';
import { repeatsOf, repeatsRebarred } from './repeats.ts';
import { roadOf, roadRebarred, withRoad } from './road.ts';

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

type Shape = BarShape;

/** The ticks the piece holds: its bars, a pick-up and the short last bar after it making one whole bar. */
function capacity(shape: Shape): number {
  return tickOf(shape, shape.bars - 1, 0) + barLength(shape, shape.bars - 1);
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

/** The bars of the piece in its new times, and where a tick of the old ones went. */
interface Frame {
  shape: Shape;
  /** The new tick of an old one: the music after the re-barred stretch waits for its change of time to stand at a bar line. */
  moved: (tick: number) => number;
}

/** The shape after the bars from `from` to the next change of time are re-barred; the bars before and after keep their time. */
function frameOf(piece: EditorPiece, meter: EditorMeter, from: number): Frame {
  // the pick-up in beats of the new meter's note: kept where it is whole beats of it (core_09.AC77), else none
  const unit = unitTicks(meter);
  const pickupLength = pickupTicks(piece) % meterTicks(meter);
  const pickup = from > 0 ? piece.pickup : pickupLength > 0 && pickupLength % unit === 0 ? pickupLength / unit : undefined;
  const times = metersPerBar(piece);
  const next = meterChanges(piece).find((c) => c.bar > from)?.bar;
  const shapeOf = (count: number): Shape => {
    const perBar = [...times.slice(0, from), ...Array.from({ length: count }, () => meter), ...(next === undefined ? [] : times.slice(next))].slice(0, MAX_BARS);
    return { ...withMetersPerBar<Pick<Shape, 'beats' | 'unit' | 'meters'>>({ beats: meter.beats }, perBar), bars: perBar.length, ...(pickup === undefined ? {} : { pickup }) };
  };
  if (next === undefined) {
    const lastEnd = Math.max(0, ...[...piece.notes, ...placedRests(piece)].map((e) => tickOf(piece, e.bar, e.start) + LENGTH_TICKS[e.length]));
    const ticks = Math.max(lastEnd, capacity(piece));
    let count = Math.max(1, BARS_MIN - from);
    while (from + count < MAX_BARS && capacity(shapeOf(count)) < ticks) count++;
    return { shape: shapeOf(count), moved: (tick) => tick };
  }
  // counted without the end of the piece, as the bars after the stretch may go past MAX_BARS
  const start = tickOf(piece, from, 0), end = tickOf(piece, next, 0), whole = meterTicks(meter);
  const short = from === 0 && pickup !== undefined ? whole - pickup * unit : 0;
  const count = Math.max(1, Math.ceil((end - start + short) / whole));
  const pad = start + count * whole - short - end;
  return { shape: shapeOf(count), moved: (tick) => (tick >= end ? tick + pad : tick) };
}

/** The key of every bar of `shape`: a change of key goes to the bar line nearest to where it stood (core_09.AC107). */
function movedKeys(piece: EditorPiece, { shape, moved }: Frame): EditorKey[] {
  const keys: EditorKey[] = Array.from({ length: shape.bars }, () => keyAtBar(piece, 0));
  for (const change of keyChanges(piece)) {
    const { bar, start } = placeOf(shape, moved(tickOf(piece, change.bar, 0)));
    const at = Math.max(1, bar + (bar < shape.bars && start * 2 >= barLength(shape, bar) ? 1 : 0));
    keys.fill({ fifths: change.fifths, mode: change.mode }, at);
  }
  return keys;
}

/**
 * The piece in another time from bar `fromBar` to its next change of time (ft_1_02d.AC56, core_09.AC108; any time the piece
 * maker writes: core_09.AC77). A pick-up keeps its length where the new bar has room for it (else what is left over a whole
 * new bar, or none), so the downbeats after it stay downbeats. The piece keeps at least its length; where the stretch does
 * not fill its last new bar, the music after it starts at the next bar line.
 */
export function rebar(piece: EditorPiece, meter: EditorMeter, fromBar = 0): Rebarred {
  const heads = piece.notes.length;
  const from = Math.max(0, Math.min(piece.bars - 1, fromBar));
  if (sameMeter(meter, meterAtBar(piece, from))) return { piece, report: { notes: heads, kept: heads, split: 0, lost: 0 } };
  const frame = frameOf(piece, meter, from);
  const { shape, moved } = frame;
  // a last bar with no room for what the pick-up takes from it: the pick-up becomes a whole bar first (core_09.AC30)
  if (shape.pickup !== undefined && barLength(shape, shape.bars - 1) <= 0) return rebar(wholeFirstBar(piece), meter, from);
  const at = (e: { bar: number; start: number }) => moved(tickOf(piece, e.bar, e.start));

  const report: RebarReport = { notes: heads, kept: 0, split: 0, lost: 0 };
  const notes: EditorNote[] = [];
  for (const note of piece.notes) {
    const head = at(note);
    const parts = cut(shape, head, head + LENGTH_TICKS[note.length], EDITOR_LENGTHS, (l: EditorLength) => LENGTH_TICKS[l]);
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
  const out: EditorPiece = withKeysPerBar({ ...withMetersPerBar(piece, metersPerBar(shape)), bars: shape.bars, notes }, movedKeys(piece, frame));
  delete out.pickup;
  if (shape.pickup !== undefined) out.pickup = shape.pickup;
  // a slur keeps its ends on the notes it joined; `settleSlurs` fits it to what is left
  if (piece.slurs) out.slurs = piece.slurs.map((s) => ({ ...s, from: placeOf(shape, at(s.from)), to: placeOf(shape, at(s.to)) }));
  // an octave line or a wedge ends with the last part its last note was split into (core_09.AC110, AC111)
  const lastEnd = (hand: string, tick: number) => Math.max(...piece.notes.filter((n) => n.hand === hand && tickOf(piece, n.bar, n.start) === tick).map((n) => at(n) + LENGTH_TICKS[n.length]), 1);
  const over = <T extends HandLine>(lines: readonly T[]): T[] => lines.map((o) => ({ ...o, from: placeOf(shape, at(o.from)), to: placeOf(shape, lastEnd(o.hand, tickOf(piece, o.to.bar, o.to.start)) - 1) }));
  if (piece.octaves) out.octaves = over(piece.octaves);
  if (piece.wedges) out.wedges = over(piece.wedges);
  // a clef stays before the note it stood before (core_09.AC114)
  const clefed = withClefs(out, (piece.clefs ?? []).map((c) => ({ ...c, ...(c.bar === 0 && c.start === 0 ? {} : placeOf(shape, at(c))) })).filter((c) => c.bar < shape.bars));
  // a repeat runs from the bar its start sign falls in to the bar its end sign closes
  const lineAt = (bar: number, side: 'start' | 'end') => {
    // a bar filled up to its line, where a stretch in one time ends, still ends there: the next bar starts on that line
    const next = side === 'end' && bar + 1 < piece.bars ? placeOf(shape, at({ bar: bar + 1, start: 0 })) : null;
    if (next?.start === 0 && next.bar > 0) return { bar: next.bar - 1, line: true };
    const place = placeOf(shape, at({ bar, start: side === 'start' ? 0 : barLength(piece, bar) - 1 }));
    return { bar: place.bar, line: side === 'start' ? place.start === 0 : place.start === barLength(shape, place.bar) - 1 };
  };
  const repeats = repeatsRebarred(repeatsOf(piece), lineAt, shape.bars), road = roadOf(piece);
  delete clefed.repeats;
  if (repeats.length > 0) clefed.repeats = repeats;
  return { piece: settleSlurs(withRests(withRoad(clefed, road && roadRebarred(road, lineAt)), rests)), report };
}

/** The share of heads that came through unchanged, 0 to 100 (100 for a piece with no notes). */
export function keptPercent(report: RebarReport): number {
  return report.notes === 0 ? 100 : Math.floor((100 * report.kept) / report.notes);
}

