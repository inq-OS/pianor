import { describe, expect, it } from 'vitest';
import type { NoteJudged } from '../judge/types';
import { SHIFT_RULES, ShiftWatch } from './shiftWatch';

const HINTS = { noteNames: false, fingers: false };
const key = (stepIndex: number, midi: number, awaited: number): NoteJudged => ({
  v: 1, type: 'NoteJudged', timeMs: stepIndex * 500, stepIndex, bar: 0, midi, hints: HINTS,
  ...(midi === awaited ? { verdict: 'correct', noteIndex: stepIndex, firstTry: true, intervalErrorMs: null }
    : { verdict: 'wrong', expectedMidi: awaited, reason: 'wrong-letter', direction: midi > awaited ? 'higher' : 'lower' }),
} as NoteJudged);
/** Plays `notes` with every key off by what `off` says for it; returns the shift noticed after each. */
const play = (watch: ShiftWatch, notes: readonly number[], off: (note: number) => number, run = 'a') =>
  notes.map((note, i) => { watch.judged(key(i, note + off(note), note), [note], run); return watch.shift; });

const FIVE = [60, 62, 64, 65, 67, 65, 64, 62];

describe('ft_1_89.AC11 a piano left on Transpose is noticed', () => {
  it.each([1, 2, 3, -1, -5, 11])('every key off by %i steps shows that number, after enough notes', (off) => {
    const shown = play(new ShiftWatch(), [...FIVE, 69, 71, 72, 71], () => off);
    expect(shown.slice(0, SHIFT_RULES.inARow - 1)).toEqual([0, 0, 0, 0]);
    expect(shown.at(-1)).toBe(off);
  });

  it('a hand laid one white key off is no shifted piano', () => {
    const next: Record<number, number> = { 60: 2, 62: 2, 64: 1, 65: 2, 67: 2 };
    expect(new Set(play(new ShiftWatch(), [...FIVE, ...FIVE], (n) => next[n]!))).toEqual(new Set([0]));
    // nor where the notes happen to lie all two steps apart
    expect(new Set(play(new ShiftWatch(), [60, 62, 67, 60, 62, 67, 62], () => 2))).toEqual(new Set([0]));
  });

  it('a whole octave is left to the 8 beside the key', () => {
    expect(new Set(play(new ShiftWatch(), [...FIVE, ...FIVE], () => 12))).toEqual(new Set([0]));
  });

  it('one key pressed over and over, and guesses here and there, are no shift', () => {
    expect(new Set(play(new ShiftWatch(), [...FIVE, ...FIVE], (n) => 61 - n || 1))).toEqual(new Set([0]));
    const guesses = [1, 2, 1, -1, 1, 1, 3, 1];
    let i = 0;
    expect(new Set(play(new ShiftWatch(), FIVE, () => guesses[i++]!))).toEqual(new Set([0]));
  });

  it('the keys tried after the first at a note tell nothing', () => {
    const watch = new ShiftWatch();
    FIVE.forEach((note, i) => {
      watch.judged(key(i, note + 1, note), [note], 'a');
      watch.judged(key(i, note + 4, note), [note], 'a');
      watch.judged(key(i, note, note), [note], 'a');
    });
    expect(watch.shift).toBe(1);
  });

  it('in a chord any of its notes may be the one meant', () => {
    const watch = new ShiftWatch();
    [[60, 64], [62, 65], [64, 67], [62, 65], [60, 64]].forEach((chord, i) => {
      const meant = chord[i % 2]!;
      watch.judged(key(i, meant + 1, meant), chord, 'a');
    });
    expect(watch.shift).toBe(1);
  });

  it('it stays over a slip and into the next piece, and one right first key ends it', () => {
    const watch = new ShiftWatch();
    play(watch, FIVE, () => 1);
    watch.judged(key(0, 70, 60), [60], 'b');
    expect(watch.shift).toBe(1);
    expect(watch.judged(key(1, 62, 62), [62], 'b')).toBe(true);
    expect(watch.shift).toBe(0);
  });
});
