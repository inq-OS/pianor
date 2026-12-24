import { describe, expect, it } from 'vitest';
import type { NoteJudged } from '../judge/types';
import { SHIFT_RULES, ShiftWatch } from './shiftWatch';

const HINTS = { noteNames: false, fingers: false };
const key = (stepIndex: number, midi: number, awaited: number): NoteJudged => ({
  v: 1, type: 'NoteJudged', timeMs: stepIndex * 500, stepIndex, bar: 0, midi, hints: HINTS,
  ...(midi === awaited ? { verdict: 'correct', noteIndex: stepIndex, firstTry: true, intervalErrorMs: null }
    : { verdict: 'wrong', expectedMidi: awaited, reason: 'wrong-letter', direction: midi > awaited ? 'higher' : 'lower' }),
});
/** Plays `notes` with every key off by what `off` says for it; returns the shift noticed after each. */
const play = (watch: ShiftWatch, notes: readonly number[], off: (note: number) => number, run = 'a') =>
  notes.map((note, i) => { watch.judged(key(i, note + off(note), note), note, run); return watch.shift; });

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
      watch.judged(key(i, note + 1, note), note, 'a');
      watch.judged(key(i, note + 4, note), note, 'a');
      watch.judged(key(i, note, note), note, 'a');
    });
    expect(watch.shift).toBe(1);
  });

  it.each([
    ['F G A Bb C with the hand on G', [65, 67, 69, 70, 72], [67, 69, 71, 72, 74]],
    ['D E F# G A with the hand on C', [62, 64, 66, 67, 69], [60, 62, 64, 65, 67]],
    ['F G A Bb C with the hand on C', [65, 67, 69, 70, 72], [60, 62, 64, 65, 67]],
  ])('a hand on the wrong white keys is no shift where the piece has a black one: %s', (_, notes, keys) => {
    const watch = new ShiftWatch();
    for (const run of ['a', 'b']) notes.forEach((note, i) => watch.judged(key(i, keys[i]!, note), note, run));
    expect(watch.shift).toBe(0);
  });

  it('a chord tells nothing and breaks nothing, since the key meant cannot be told', () => {
    const watch = new ShiftWatch();
    FIVE.slice(0, 5).forEach((note, i) => {
      watch.judged(key(2 * i, note + 1, note), note, 'a');
      watch.judged(key(2 * i + 1, 72, i % 2 === 0 ? 72 : 71), null, 'a');
    });
    expect(watch.shift).toBe(1);
  });

  it('a learning run that starts again after each wrong key collects the notes, found keys right in between', () => {
    const watch = new ShiftWatch();
    const found: number[] = [];
    for (const [run, note] of [60, 62, 64, 65, 67].entries()) {
      found.forEach((n, i) => watch.judged(key(i, n, n), n, `r${run}`));
      watch.judged(key(found.length, note + 1, note), note, `r${run}`);
      found.push(note);
    }
    expect(watch.shift).toBe(1);
    // the next run opens with a found key: the piano is still shifted
    watch.judged(key(0, 60, 60), 60, 'next');
    expect(watch.shift).toBe(1);
    // three right in a row: it is not any more
    watch.judged(key(1, 62, 62), 62, 'next');
    watch.judged(key(2, 64, 64), 64, 'next');
    expect(watch.shift).toBe(0);
  });

  it('on a short piano the step is counted from the key that plays the note', () => {
    const watch = new ShiftWatch();
    [40, 41, 43, 48, 50].forEach((note, i) => {
      const plays = note < 48 ? note + 12 : note;
      watch.judged(key(i, plays + 1, note), note, 'a', plays);
    });
    expect(watch.shift).toBe(1);
  });

  it('Transpose turned down one step at a time: the old number goes and the new one comes', () => {
    const watch = new ShiftWatch();
    play(watch, FIVE, () => 2);
    expect(watch.shift).toBe(2);
    const after = play(watch, [...FIVE, ...FIVE], () => 1, 'b');
    expect(after[2]).toBe(0);
    expect(after.at(-1)).toBe(1);
  });

  it('a mended piano loses the sign though the player slips now and then', () => {
    const watch = new ShiftWatch();
    play(watch, FIVE, () => 2);
    let i = 0;
    expect(play(watch, FIVE.slice(0, 5), () => [0, 0, 4, 0, 0][i++]!, 'b').at(-1)).toBe(0);
  });

  it('on a mended piano one slip by the old step does not bring the sign back', () => {
    const watch = new ShiftWatch();
    play(watch, FIVE.slice(0, 5), () => 2);
    let i = 0;
    expect(play(watch, [60, 62, 64, 65, 67, 65], () => [0, 0, 0, 2, 0, 2][i++]!, 'b')).toEqual([2, 2, 0, 0, 0, 0]);
  });

  it('another piano starts with nothing noticed', () => {
    const watch = new ShiftWatch();
    play(watch, FIVE, () => 1);
    watch.reset();
    expect(watch.shift).toBe(0);
  });

  it('it stays over a slip and into the next piece, and a right first key at a note not missed before ends it', () => {
    const watch = new ShiftWatch();
    play(watch, FIVE, () => 1);
    watch.judged(key(0, 70, 60), 60, 'b');
    expect(watch.shift).toBe(1);
    watch.judged(key(1, 69, 69), 69, 'b');
    expect(watch.shift).toBe(0);
  });
});
