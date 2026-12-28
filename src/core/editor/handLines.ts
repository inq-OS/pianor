/**
 * The lines along a hand of an own piece, from its first onset under them to its last: the octave lines (core_09.AC110) and the
 * wedges (core_09.AC111). Under an octave line the notes are kept as they sound, as in the chart (core_09.AC103), so only the
 * staff prints them elsewhere.
 * Pure: it imports only types from model.ts, so model.ts can use these rules without a runtime cycle.
 */
import type { EditorHand, EditorOctave, EditorPiece, EditorWedge, SlurOnset } from './model.ts';
import { onsetTick } from './slurRules.ts';
import type { Timed } from './changes.ts';

type LinePiece = Timed & Pick<EditorPiece, 'notes'>;
/** A line of any kind over a stretch of one hand. */
export interface HandLine<K extends string = string> { hand: EditorHand; kind: K; from: SlurOnset; to: SlurOnset }

/** The first and the last tick of a line's onsets. */
export const lineSpan = (piece: Timed, line: Pick<HandLine, 'from' | 'to'>): [number, number] => [onsetTick(piece, line.from), onsetTick(piece, line.to)];

/** The onsets of a hand between two ticks, both included, in order. */
export function onsetsBetween(piece: LinePiece, hand: EditorHand, from: number, to: number): { bar: number; start: number; tick: number }[] {
  const at = new Map<number, { bar: number; start: number; tick: number }>();
  for (const { hand: h, bar, start } of piece.notes) {
    const tick = onsetTick(piece, { bar, start });
    if (h === hand && tick >= from && tick <= to) at.set(tick, { bar, start, tick });
  }
  return [...at.values()].sort((a, b) => a.tick - b.tick);
}

/** The line over the onsets of its hand that `from` to `to` (ticks) still holds, or null when there are none. */
export function lineOver<K extends string>(piece: LinePiece, line: Pick<HandLine<K>, 'hand' | 'kind'>, from: number, to: number): HandLine<K> | null {
  const onsets = onsetsBetween(piece, line.hand, from, to), first = onsets[0], last = onsets.at(-1);
  return first && last ? { hand: line.hand, kind: line.kind, from: { bar: first.bar, start: first.start }, to: { bar: last.bar, start: last.start } } : null;
}

/** The lines fitted to the notes there are, in time order: one shrinks when its end notes go, and goes with its last note. */
export function fittedLines<K extends string>(piece: LinePiece, lines: readonly HandLine<K>[] | undefined): HandLine<K>[] {
  return (lines ?? [])
    .flatMap((line) => lineOver(piece, line, ...lineSpan(piece, line)) ?? [])
    .sort((a, b) => lineSpan(piece, a)[0] - lineSpan(piece, b)[0] || (a.hand === b.hand ? 0 : a.hand === 'RH' ? -1 : 1));
}

/** Whether one of `lines` holds a note of the hand between two ticks, both included. */
export const lineBetween = (piece: Timed, lines: readonly HandLine[], hand: EditorHand, from: number, to: number): boolean =>
  lines.some((o) => o.hand === hand && lineSpan(piece, o)[0] <= to && from <= lineSpan(piece, o)[1]);

/** The lines with the bar of each end moved by `shift`. */
export const shiftedLines = <T extends HandLine>(lines: readonly T[], shift: (bar: number) => number): T[] =>
  lines.map((o) => ({ ...o, from: { ...o.from, bar: shift(o.from.bar) }, to: { ...o.to, bar: shift(o.to.bar) } }));

/** The piece with these lines; one with none has no such field, so it reads as before. */
export function withOctaves<P extends Pick<EditorPiece, 'octaves'>>(piece: P, octaves: readonly EditorOctave[]): P {
  const rest = { ...piece };
  delete rest.octaves;
  return octaves.length > 0 ? { ...rest, octaves: [...octaves] } : rest;
}

/** The piece with these wedges; one with none has no such field, so it reads as before. */
export function withWedges<P extends Pick<EditorPiece, 'wedges'>>(piece: P, wedges: readonly EditorWedge[]): P {
  const rest = { ...piece };
  delete rest.wedges;
  return wedges.length > 0 ? { ...rest, wedges: [...wedges] } : rest;
}
