/**
 * Dances told by one bar of their tune (ft_1_39 slice 4): each by the lengths of its notes, and the waltz and the march by the low notes
 * their steps fall on. `AX-3 provisional:` one bar a dance, the plainest. Pure: no DOM, no engine. Never saved.
 */
import { spellingToMidi, type Spelling } from '../chart/pitch';

/** Each dance's meter in beats, its notes' lengths in quarters, and the places of its low notes, every other note of the bar being higher than all of them. */
const DANCES = {
  waltzBar: { beats: [1, 1, 1], low: [0] },
  mazurkaBar: { beats: [0.5, 0.5, 1, 1], low: null },
  sarabandeBar: { beats: [1, 2], low: null },
  marchBar: { beats: [1, 1, 1, 1], low: [0, 2] },
  tangoBar: { beats: [1.5, 0.5, 1, 1], low: null },
} as const;
export type Dance = keyof typeof DANCES;
/** What a mark and a question call a bar of a dance. */
export const DANCE_BARS = Object.keys(DANCES) as [Dance, ...Dance[]];
export const isDance = (kind: string): kind is Dance => kind in DANCES;

interface Tune { readonly written: readonly Spelling[]; readonly beats: readonly number[]; readonly inBar: number }
const total = (beats: readonly number[]): number => beats.reduce((sum, n) => sum + n, 0);
/** Whether the notes from `from` to `to` are one bar of the dance, `inBar` quarters long, and begin at its bar line. */
export function danceRight(dance: Dance, from: number, to: number, { written, beats, inBar }: Tune): boolean {
  const { beats: lengths, low } = DANCES[dance], keys = written.slice(from, to + 1).map(spellingToMidi);
  if (total(lengths) !== inBar || total(beats.slice(0, from)) % inBar !== 0) return false;
  if (keys.length !== lengths.length || lengths.some((length, i) => beats[from + i] !== length)) return false;
  if (low === null) return true;
  const lows: readonly number[] = low, under = Math.max(...lows.map((at) => keys[at]!));
  return keys.every((key, i) => lows.includes(i) || key > under);
}

/** The places of the one bar of the dance in a tune; null where there is none, or more than one. */
export function danceAsked(dance: Dance, tune: Tune): number[] | null {
  const count = DANCES[dance].beats.length, found = tune.written.flatMap((_, from) => (from + count <= tune.written.length && danceRight(dance, from, from + count - 1, tune) ? [from] : []));
  return found.length === 1 ? Array.from({ length: count }, (_, i) => found[0]! + i) : null;
}
