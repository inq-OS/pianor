/**
 * What a wrong key on the moved line missed (ft_1_72 rule 5), and whether a round counts (rule 6). The keys themselves are
 * judged by the Wait judge on the moved line; this names the slip of moving a tune, which the plain reasons (a neighbour key, an
 * octave off) do not. Pure.
 */
import type { Chart, ChartNote } from '../chart';
import { isBlackKey, pitchClass, spellingToMidi } from '../chart/pitch.ts';
import type { TransposeRound } from './round.ts';

/**
 * - `sign`: the right letter without its sharp or flat (or with one it does not have);
 * - `old-place`: the key the written line has there, so the tune was read and not moved;
 * - `direction`: down where the tune goes up, or up where it goes down, or a move where it stays;
 * - `too-far`, `too-near`: the right way by too much or too little (the key before struck again is no way at all: too near).
 */
export type MoveMiss = 'sign' | 'old-place' | 'direction' | 'too-far' | 'too-near';

/** What the key `played` missed for note `index`, the same note in both lines; `null` for the right key. */
export function moveMiss(written: Chart, moved: Chart, index: number, played: number): MoveMiss | null {
  const awaited = moved.notes[index]!;
  if (played === awaited.midi) return null;
  if (isSignMiss(moved, awaited, played)) return 'sign';
  const own = written.notes[index]!.midi;
  if (played === own) return 'old-place';
  const before = moved.notes.filter((n) => n.track === awaited.track && n.tick < awaited.tick).reduce<{ tick: number; midi: number } | null>((a, n) => (a && a.tick > n.tick ? a : n), null);
  // the first note has none before it: it is moved from where the tune is written
  const from = before?.midi ?? own;
  const asked = awaited.midi - from, went = played - from;
  if (went === 0) return 'too-near';
  if (Math.sign(asked) !== Math.sign(went)) return 'direction';
  return Math.abs(went) > Math.abs(asked) ? 'too-far' : 'too-near';
}

const nearest = (keys: readonly number[], played: number): number => keys.reduce((a, b) => (Math.abs(b - played) < Math.abs(a - played) ? b : a));

/** The keys right for note `index` now: its own, or, while the start is open, one for each start. */
function rightKeys({ moved, starts }: TransposeRound, index: number): number[] {
  return starts.length > 0 ? starts.map((s) => s.moved.notes[index]!.midi) : [moved.notes[index]!.midi];
}

/** Which of the notes asked together (`indexes`, one of each hand) a wrong key was meant for: the one a right key of which lies nearest. */
export function meantNote(round: TransposeRound, indexes: readonly number[], played: number): number {
  const far = (i: number) => Math.abs(nearest(rightKeys(round, i), played) - played);
  return indexes.reduce((a, b) => (far(b) < far(a) ? b : a));
}

/** What a wrong key missed, and the right key it is told from: the way to go is from the one to the other. */
export interface Missed {
  readonly miss: MoveMiss;
  readonly right: number;
}

/** What the key `played` missed for note `index`, or, while the start is open, for the nearest key that note may start at; `null` for a right key. */
export function missedIn(round: TransposeRound, index: number, played: number): Missed | null {
  const { written, moved, starts } = round;
  // one start alone is a note like any other
  if (starts.length < 2) {
    const miss = moveMiss(written, moved, index, played);
    return miss && { miss, right: moved.notes[index]!.midi };
  }
  const own = written.notes[index]!.midi, right = nearest(rightKeys(round, index), played);
  if (played === right) return null;
  if (played === own) return { miss: 'old-place', right };
  const asked = right - own, went = played - own;
  return { miss: Math.sign(asked) !== Math.sign(went) ? 'direction' : Math.abs(went) > Math.abs(asked) ? 'too-far' : 'too-near', right };
}

/** The awaited letter with its sharp or flat left out, or a white key's letter with one it does not have (a black key the tune has is another note of it). */
function isSignMiss(moved: Chart, awaited: ChartNote, played: number): boolean {
  if (awaited.spelling.alter !== 0) return played === spellingToMidi({ ...awaited.spelling, alter: 0 });
  return Math.abs(played - awaited.midi) === 1 && isBlackKey(played) && !moved.notes.some((n) => pitchClass(n.midi) === pitchClass(played));
}

/**
 * `AX-3 provisional`, tunables of the System config page: the share of the asked notes that must be right at the first key for a
 * round to count, the counted rounds in a row that clear a step, from how many tunes that serve the step one is drawn before
 * easier ones the student has not learned come in, and the pace of a round in time as a share of the tune's own.
 */
export const TRANSPOSE_RULES = { firstTry: 0.9, row: 3, tunes: 3, pace: 0.6 };

/** Whether a round counts: of the notes asked, enough were right at the first key. The notes that stood on the line do not count, right or wrong. */
export function transposeCounts(asked: readonly number[], missed: ReadonlySet<number>, rules: { readonly firstTry: number } = TRANSPOSE_RULES): boolean {
  const slips = asked.filter((i) => missed.has(i)).length;
  return slips <= Math.floor(asked.length * (1 - rules.firstTry) + 1e-9);
}
