/**
 * Putting an octave line over notes and taking it away (core_09.AC110). The notes keep the place they are printed at, as when
 * a printed score is copied: under a new 8va they sound an octave higher, and without it an octave lower again. Pure.
 */
import { OCTAVES_UP, type OctaveLine } from '../chart/octaveLines.ts';
import { gracesOf, KEY_HIGH, KEY_LOW, mapGraces, soundingMidi, type Edit, type EditorHand, type EditorNote, type EditorOctave, type EditorPiece, type NoteRef, type SlurOnset } from './model.ts';
import { fittedLines, lineOver, lineSpan, onsetsBetween, withOctaves } from './handLines.ts';
import { onsetTick } from './slurRules.ts';
import { tieTargetOf, tieWritten } from './ties.ts';

/** Bars from the first to the last, both included (as `BarRange` of the bar edits). */
interface BarRange {
  from: number;
  to: number;
}
type Onset = SlurOnset & { hand: EditorHand };

/** A stretch of a hand grown over the ties that reach out of it, so no tie joins a note under the line to one outside; it stops where `free` says no. */
function overTies(piece: EditorPiece, hand: EditorHand, span: [number, number], free: (tick: number) => boolean = () => true): [number, number] {
  let [from, to] = span;
  const ties = piece.notes.filter((n) => n.hand === hand && tieWritten(piece, n)).map((n) => [onsetTick(piece, n), onsetTick(piece, tieTargetOf(piece, n)!)] as const);
  for (let grown = true; grown;) {
    grown = false;
    for (const [a, b] of ties) {
      if (a < from && b >= from && b <= to && free(a)) [from, grown] = [a, true];
      if (b > to && a >= from && a <= to && free(b)) [to, grown] = [b, true];
    }
  }
  return [from, to];
}

/** The lines the ABC and the chart write: fitted to the notes and the ties, in time order, no two of a hand over one note. */
export function octavesOf(piece: EditorPiece): EditorOctave[] {
  if (!piece.octaves) return [];
  const fitted = fittedLines(piece, piece.octaves), written: EditorOctave[] = [];
  for (const line of fitted) {
    const others = [...written, ...fitted.filter((o) => o !== line)].filter((o) => o.hand === line.hand).map((o) => lineSpan(piece, o));
    const span = overTies(piece, line.hand, lineSpan(piece, line), (tick) => !others.some(([a, b]) => tick >= a && tick <= b));
    const taken = written.some((o) => o.hand === line.hand && lineSpan(piece, o)[0] <= span[1] && span[0] <= lineSpan(piece, o)[1]);
    if (!taken) written.push(lineOver(piece, line, ...span)!);
  }
  return written;
}

/** The line over the note or place at `at`, if there is one. */
export function octaveAt(piece: EditorPiece, at: Onset): EditorOctave | undefined {
  const tick = onsetTick(piece, at);
  return octavesOf(piece).find((o) => o.hand === at.hand && lineSpan(piece, o)[0] <= tick && tick <= lineSpan(piece, o)[1]);
}

/** How many octaves the notes at `at` sound over the place they are printed at. */
export function octavesUpOf(piece: EditorPiece, at: Onset): number {
  const line = octaveAt(piece, at);
  return line ? OCTAVES_UP[line.kind] : 0;
}

/**
 * The line `kind` over a hand's notes between two ticks, or with null none there. Lines that were there give way, and what
 * they hold outside the stretch stays under them. Refused with no note there, or where a new line would take a note off the
 * keyboard; a line taken away is never refused: a note that has no key without it keeps its sound and is printed there.
 */
function setOver(piece: EditorPiece, hand: EditorHand, span: [number, number], kind: OctaveLine | null): Edit {
  if (onsetsBetween(piece, hand, ...span).length === 0) return { ok: false, reason: 'octave-target' };
  const [from, to] = overTies(piece, hand, span);
  const before = octavesOf(piece);
  const up = kind ? OCTAVES_UP[kind] : 0;
  let off = false;
  const notes = piece.notes.map((note): EditorNote => {
    const tick = onsetTick(piece, note);
    if (note.hand !== hand || tick < from || tick > to) return note;
    const by = up - octavesUpOf(piece, note);
    if (by === 0) return note;
    const moved = mapGraces({ ...note, octave: note.octave + by }, (g) => ({ ...g, octave: g.octave + by }));
    if ([moved, ...gracesOf(moved)].some((p) => soundingMidi(p) < KEY_LOW || soundingMidi(p) > KEY_HIGH)) {
      if (!kind) return note;
      off = true;
    }
    return moved;
  });
  if (off) return { ok: false, reason: 'octave-range' };
  const kept = before.flatMap((line) => {
    const [a, b] = lineSpan(piece, line);
    if (line.hand !== hand || b < from || a > to) return [line];
    return [lineOver(piece, line, a, from - 1), lineOver(piece, line, to + 1, b)].flatMap((part) => part ?? []);
  });
  const made = kind ? lineOver(piece, { hand, kind }, from, to) : null;
  const next = withOctaves({ ...piece, notes }, [...kept, ...(made ? [made] : [])]);
  return { ok: true, piece: withOctaves(next, fittedLines(next, next.octaves)) };
}

/** The line `kind` from one note to another of its hand, whichever comes first; the same note twice is a line over it alone. */
export function octaveInto(piece: EditorPiece, from: NoteRef, into: NoteRef, kind: OctaveLine): Edit {
  if (from.hand !== into.hand) return { ok: false, reason: 'octave-target' };
  const ticks = [onsetTick(piece, from), onsetTick(piece, into)];
  return setOver(piece, from.hand, [Math.min(...ticks), Math.max(...ticks)], kind);
}

/** The whole line over a note away. */
export function removeOctave(piece: EditorPiece, ref: NoteRef): Edit {
  const line = octaveAt(piece, ref);
  return line ? setOver(piece, line.hand, lineSpan(piece, line), null) : { ok: false, reason: 'octave-target' };
}

/** The ticks of a hand's first and last onset in the bars, or null with no note there. */
function spanIn(piece: EditorPiece, hand: EditorHand, range: BarRange): [number, number] | null {
  const ticks = piece.notes.filter((n) => n.hand === hand && n.bar >= range.from && n.bar <= range.to).map((n) => onsetTick(piece, n));
  return ticks.length > 0 ? [Math.min(...ticks), Math.max(...ticks)] : null;
}

/** The line that covers every note of the hand in the bars, if one kind does. */
export function octaveOverBars(piece: EditorPiece, hand: EditorHand, range: BarRange): OctaveLine | null {
  const kinds = new Set(piece.notes.filter((n) => n.hand === hand && n.bar >= range.from && n.bar <= range.to).map((n) => octaveAt(piece, n)?.kind ?? null));
  return kinds.size === 1 ? [...kinds][0]! : null;
}

/** The line `kind` over a hand's notes in the bars; pressed again, where it covers them all, it is taken away there. */
export function toggleOctaveBars(piece: EditorPiece, hand: EditorHand, range: BarRange, kind: OctaveLine): Edit {
  const span = spanIn(piece, hand, range);
  return span ? setOver(piece, hand, span, octaveOverBars(piece, hand, range) === kind ? null : kind) : { ok: false, reason: 'octave-target' };
}
