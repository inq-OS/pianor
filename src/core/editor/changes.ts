/**
 * The key and the time a piece changes to at a bar line (core_09.AC107, AC108). The piece holds its first key and time as it
 * always did, and an optional list of changes, each from the bar it stands at to the next one. An edit that moves bars reads
 * them bar by bar, moves the bars and writes them back, so a change goes with its bars and one that changes nothing is gone.
 * Pure: it imports only types from model.ts, so model.ts can use it without a runtime cycle.
 */
import { PPQ } from '../chart/time.ts';
import type { EditorMeter, EditorPiece } from './model.ts';

export type EditorKey = Pick<EditorPiece, 'fifths' | 'mode'>;
type Keyed = Pick<EditorPiece, 'fifths' | 'mode' | 'keys'>;
export type Timed = Pick<EditorPiece, 'beats' | 'unit' | 'meters'>;

/** The change in force in `bar`: the latest that stands at it or before it. */
function changeAt<T extends { bar: number }>(changes: readonly T[] | undefined, bar: number): T | undefined {
  let found: T | undefined;
  for (const c of changes ?? []) if (c.bar <= bar && (!found || c.bar >= found.bar)) found = c;
  return found;
}

const meterOnly = (m: EditorMeter): EditorMeter => (m.unit === undefined ? { beats: m.beats } : { beats: m.beats, unit: m.unit });
const sameTime = (a: EditorMeter, b: EditorMeter): boolean => a.beats === b.beats && a.unit === b.unit;
const sameKey = (a: EditorKey, b: EditorKey): boolean => a.fifths === b.fifths && a.mode === b.mode;

/** The key bar `bar` is in. */
export function keyAtBar(piece: Keyed, bar: number): EditorKey {
  const { fifths, mode } = changeAt(piece.keys, bar) ?? piece;
  return { fifths, mode };
}

/** The time bar `bar` is in. */
export function meterAtBar(piece: Timed, bar: number): EditorMeter {
  return meterOnly(changeAt(piece.meters, bar) ?? piece);
}

/** The ticks of a whole bar of a time. */
export function meterTicks(meter: EditorMeter): number {
  return (meter.beats * 4 * PPQ) / (meter.unit ?? 4);
}

/** The ticks a whole bar has where bar `bar` stands (a pick-up and the last bar after it hold fewer: `barLength`). */
export function wholeBarAt(piece: Timed, bar: number): number {
  return meterTicks(meterAtBar(piece, bar));
}

/** The changes a list of one value a bar makes: a bar whose value is not the one before it. */
function changesOf<T>(perBar: readonly T[], same: (a: T, b: T) => boolean): (T & { bar: number })[] {
  return perBar.flatMap((value, bar) => (bar > 0 && !same(value, perBar[bar - 1]!) ? [{ bar, ...value }] : []));
}

const perBarOf = <T>(bars: number, at: (bar: number) => T): T[] => Array.from({ length: bars }, (_, bar) => at(bar));

/** The key of every bar. */
export const keysPerBar = (piece: Keyed & { bars: number }): EditorKey[] => perBarOf(piece.bars, (bar) => keyAtBar(piece, bar));
/** The time of every bar. */
export const metersPerBar = (piece: Timed & { bars: number }): EditorMeter[] => perBarOf(piece.bars, (bar) => meterAtBar(piece, bar));

/** The key changes inside the piece's bars, in order: each really another key than the bar before it. */
export const keyChanges = (piece: Keyed & { bars: number }) => changesOf(keysPerBar(piece), sameKey);
/** The time changes inside the piece's bars, in order: each really another time than the bar before it. */
export const meterChanges = (piece: Timed & { bars: number }) => changesOf(metersPerBar(piece), sameTime);

/** The piece with these keys, one a bar (none leaves its key); no list where nothing changes, as in every piece before. */
export function withKeysPerBar<P extends Keyed>(piece: P, perBar: readonly EditorKey[]): P {
  const { fifths, mode } = perBar[0] ?? piece;
  const out = { ...piece, fifths, mode };
  delete out.keys;
  const keys = changesOf(perBar.map((k) => ({ fifths: k.fifths, mode: k.mode })), sameKey);
  return keys.length > 0 ? { ...out, keys } : out;
}

/** The piece with these times, one a bar (none leaves its time); `unit` is left out for quarters as in every piece before (core_09.AC77). */
export function withMetersPerBar<P extends Timed>(piece: P, perBar: readonly EditorMeter[]): P {
  const { beats, unit } = perBar[0] ?? piece;
  const out = { ...piece, beats };
  delete out.unit;
  delete out.meters;
  const meters = changesOf(perBar.map(meterOnly), sameTime);
  return { ...out, ...(unit === undefined ? {} : { unit }), ...(meters.length > 0 ? { meters } : {}) };
}

/** The key of the piece from `bar` to its next change of key (the end when there is none). The notes keep their own alters. */
export function setKeyFrom<P extends Keyed & { bars: number }>(piece: P, bar: number, key: EditorKey): P {
  const end = Math.min(piece.bars, ...keyChanges(piece).filter((c) => c.bar > bar).map((c) => c.bar));
  return withKeysPerBar(piece, keysPerBar(piece).map((k, b) => (b >= bar && b < end ? key : k)));
}

/** Where the change in force in `bar` stands, 0 for the piece's own first one: the signs shown there are set and taken away there. */
export const changeStart = (changes: readonly { bar: number }[], bar: number): number => Math.max(0, ...changes.filter((c) => c.bar <= bar).map((c) => c.bar));
