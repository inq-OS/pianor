/**
 * The octave lines of an own piece (core_09.AC110): 8va, 8vb, 15ma or 15mb over a stretch of one hand, from its first onset
 * to its last. The notes are kept as they sound, as in the chart (core_09.AC103), so only the staff prints them elsewhere.
 * Pure: it imports only types from model.ts, so model.ts can use these rules without a runtime cycle.
 */
import type { EditorOctave, EditorPiece } from './model.ts';
import { onsetTick } from './slurRules.ts';
import type { Timed } from './changes.ts';

type OctavePiece = Timed & Pick<EditorPiece, 'notes' | 'octaves'>;

/** The first and the last tick of a line's onsets. */
export const octaveSpan = (piece: Timed, line: Pick<EditorOctave, 'from' | 'to'>): [number, number] => [onsetTick(piece, line.from), onsetTick(piece, line.to)];

/** The onsets of a hand between two ticks, both included, in order. */
export function onsetsBetween(piece: OctavePiece, hand: EditorOctave['hand'], from: number, to: number): { bar: number; start: number; tick: number }[] {
  const at = new Map<number, { bar: number; start: number; tick: number }>();
  for (const { hand: h, bar, start } of piece.notes) {
    const tick = onsetTick(piece, { bar, start });
    if (h === hand && tick >= from && tick <= to) at.set(tick, { bar, start, tick });
  }
  return [...at.values()].sort((a, b) => a.tick - b.tick);
}

/** The line over the onsets of its hand that `from` to `to` (ticks) still holds, or null when there are none. */
export function lineOver(piece: OctavePiece, line: Pick<EditorOctave, 'hand' | 'kind'>, from: number, to: number): EditorOctave | null {
  const onsets = onsetsBetween(piece, line.hand, from, to), first = onsets[0], last = onsets.at(-1);
  return first && last ? { hand: line.hand, kind: line.kind, from: { bar: first.bar, start: first.start }, to: { bar: last.bar, start: last.start } } : null;
}

/** The lines fitted to the notes there are, in time order: one shrinks when its end notes go, and goes with its last note. */
export function fittedOctaves(piece: OctavePiece): EditorOctave[] {
  return (piece.octaves ?? [])
    .flatMap((line) => lineOver(piece, line, ...octaveSpan(piece, line)) ?? [])
    .sort((a, b) => octaveSpan(piece, a)[0] - octaveSpan(piece, b)[0] || (a.hand === b.hand ? 0 : a.hand === 'RH' ? -1 : 1));
}

/** The piece with these lines; one with none has no such field, so it reads as before. */
export function withOctaves<P extends Pick<EditorPiece, 'octaves'>>(piece: P, octaves: readonly EditorOctave[]): P {
  const rest = { ...piece };
  delete rest.octaves;
  return octaves.length > 0 ? { ...rest, octaves: [...octaves] } : rest;
}
