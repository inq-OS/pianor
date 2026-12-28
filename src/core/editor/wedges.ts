/**
 * Loudness wedges in the piece maker (core_09.AC111): a crescendo or a diminuendo over a stretch of one hand, from its first
 * onset to its last, where the last note ends. Two of one hand never share a note. Pure.
 */
import type { Hairpin } from '../chart/directions.ts';
import { fittedLines, lineBetween, lineOver, lineSpan, onsetsBetween, withWedges } from './handLines.ts';
import type { Edit, EditorHand, EditorPiece, EditorWedge, NoteRef, SlurOnset } from './model.ts';
import { onsetTick } from './slurRules.ts';

/** Bars from the first to the last, both included (as `BarRange` of the bar edits). */
interface BarRange {
  from: number;
  to: number;
}

const refused: Edit = { ok: false, reason: 'wedge-target' };

/** The wedges the ABC and the chart write: fitted to the notes, in time order, no two of a hand over one note. */
export function wedgesOf(piece: EditorPiece): EditorWedge[] {
  const written: EditorWedge[] = [];
  for (const wedge of fittedLines(piece, piece.wedges)) if (!lineBetween(piece, written, wedge.hand, ...lineSpan(piece, wedge))) written.push(wedge);
  return written;
}

/** The wedge over the note at `at`, if there is one. */
export function wedgeAt(piece: EditorPiece, at: SlurOnset & { hand: EditorHand }): EditorWedge | undefined {
  const tick = onsetTick(piece, at);
  return wedgesOf(piece).find((w) => lineBetween(piece, [w], at.hand, tick, tick));
}

/**
 * A wedge over a hand's notes between two ticks. One of the same kind that shares a note with it gives way whole (it is drawn
 * again, longer or shorter); one of the other kind keeps the notes the new one does not take.
 */
function setOver(piece: EditorPiece, hand: EditorHand, [from, to]: [number, number], kind: Hairpin): Edit {
  if (onsetsBetween(piece, hand, from, to).length === 0) return refused;
  const kept = wedgesOf(piece).flatMap((wedge) => {
    if (!lineBetween(piece, [wedge], hand, from, to)) return [wedge];
    if (wedge.kind === kind) return [];
    const [a, b] = lineSpan(piece, wedge);
    return [lineOver(piece, wedge, a, from - 1), lineOver(piece, wedge, to + 1, b)].flatMap((part) => part ?? []);
  });
  return { ok: true, piece: withWedges(piece, fittedLines(piece, [...kept, lineOver(piece, { hand, kind }, from, to)!])) };
}

/** The wedge `kind` from one note to another of its hand, whichever comes first; the same note twice is a wedge under it alone. */
export function wedgeInto(piece: EditorPiece, from: NoteRef, into: NoteRef, kind: Hairpin): Edit {
  if (from.hand !== into.hand) return refused;
  const ticks = [onsetTick(piece, from), onsetTick(piece, into)];
  return setOver(piece, from.hand, [Math.min(...ticks), Math.max(...ticks)], kind);
}

/** A copied wedge over its pasted notes: under one that says the same it is that one, and one of the other kind makes room for it. */
export function pasteWedge(piece: EditorPiece, wedge: EditorWedge): EditorPiece {
  const span = lineSpan(piece, wedge);
  if (lineBetween(piece, wedgesOf(piece).filter((w) => w.kind === wedge.kind), wedge.hand, ...span)) return piece;
  const made = setOver(piece, wedge.hand, span, wedge.kind);
  return made.ok ? made.piece : piece;
}

/** The whole wedge over a note away. */
export function removeWedge(piece: EditorPiece, ref: NoteRef): Edit {
  const wedge = wedgeAt(piece, ref);
  return wedge ? { ok: true, piece: withWedges(piece, wedgesOf(piece).filter((w) => lineSpan(piece, w)[0] !== lineSpan(piece, wedge)[0] || w.hand !== wedge.hand)) } : refused;
}

/** The first and the last onset of a hand in the bars, or null with no note there. */
function spanIn(piece: EditorPiece, hand: EditorHand, range: BarRange): [number, number] | null {
  const ticks = piece.notes.filter((n) => n.hand === hand && n.bar >= range.from && n.bar <= range.to).map((n) => onsetTick(piece, n));
  return ticks.length > 0 ? [Math.min(...ticks), Math.max(...ticks)] : null;
}

/** The kind of the one wedge that holds every note of the hand in the bars, or null. */
export function wedgeOverBars(piece: EditorPiece, hand: EditorHand, range: BarRange): Hairpin | null {
  const span = spanIn(piece, hand, range);
  return (span && wedgesOf(piece).find((w) => w.hand === hand && lineSpan(piece, w)[0] <= span[0] && span[1] <= lineSpan(piece, w)[1])?.kind) ?? null;
}

/** The wedge `kind` over a hand's notes in the bars; pressed again, where one holds them all, that whole wedge goes. */
export function toggleWedgeBars(piece: EditorPiece, hand: EditorHand, range: BarRange, kind: Hairpin): Edit {
  const span = spanIn(piece, hand, range);
  if (!span) return refused;
  if (wedgeOverBars(piece, hand, range) !== kind) return setOver(piece, hand, span, kind);
  return { ok: true, piece: withWedges(piece, wedgesOf(piece).filter((w) => !lineBetween(piece, [w], hand, ...span))) };
}
