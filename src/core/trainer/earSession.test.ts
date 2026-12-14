import { describe, expect, it } from 'vitest';
import {
  acceptedNumbers, activeCount, earSessionSchema, intervalNumber, newEarSession, pickSessionQuestion, quizApplies, quizAnswerOf, quizRight,
  sessionQuestions,
} from './earSession';

const C4 = 60, D4 = 62, E4 = 64, G4 = 67;

describe('ft_1_10.AC16 a custom session', () => {
  it('asks only the chosen notes', () => {
    const s = newEarSession([C4, E4, G4]);
    for (let i = 0; i < 40; i += 1) expect(pickSessionQuestion('s', i, s, 0, null)).toHaveLength(1);
    const keys = new Set(Array.from({ length: 60 }, (_, i) => pickSessionQuestion('s', i, s, 0, null)[0]));
    expect([...keys].sort()).toEqual([C4, E4, G4]);
  });

  it('starts with two notes and adds one after N questions found with no wrong key', () => {
    const s = { ...newEarSession([C4, D4, E4, G4]), grow: { on: true, after: 3 } };
    expect(activeCount(s, 0)).toBe(2);
    expect(activeCount(s, 2)).toBe(2);
    expect(activeCount(s, 3)).toBe(3);
    expect(activeCount(s, 6)).toBe(4);
    expect(activeCount(s, 99)).toBe(4);
  });

  it('keeps the whole pool with growth off', () => {
    expect(activeCount(newEarSession([C4, D4, E4]), 0)).toBe(3);
  });

  it('a single-note pool with growth on has one note', () => {
    expect(activeCount({ ...newEarSession([C4]), grow: { on: true, after: 2 } }, 0)).toBe(1);
  });

  it('a note with intervals asks its intervals, not the note alone, unless 0 is listed', () => {
    const s = { ...newEarSession([C4]), notes: [{ midi: C4, intervals: [4, -3] }] };
    expect(sessionQuestions(s, 0)).toEqual([[C4, 64], [C4, 57]]);
    const alone = { ...s, notes: [{ midi: C4, intervals: [0, 4] }] };
    expect(sessionQuestions(alone, 0)).toEqual([[C4], [C4, 64]]);
  });

  it('keeps every question on the keys, and never repeats the last when it can', () => {
    const s = { ...newEarSession([36]), notes: [{ midi: 36, intervals: [-5, 7] }] };
    expect(sessionQuestions(s, 0)).toEqual([[36, 43]]);
    const two = newEarSession([C4, E4]);
    expect(pickSessionQuestion('x', 3, two, 0, [C4])).toEqual([E4]);
    expect(pickSessionQuestion('x', 3, newEarSession([C4]), 0, [C4])).toEqual([C4]);
  });

  it('is seeded', () => {
    const s = newEarSession([C4, D4, E4, G4]);
    expect(pickSessionQuestion('a', 7, s, 0, null)).toEqual(pickSessionQuestion('a', 7, s, 0, null));
  });

  it('refuses intervals past an octave and an empty pool', () => {
    expect(earSessionSchema.safeParse({ ...newEarSession([C4]), notes: [{ midi: C4, intervals: [13] }] }).success).toBe(false);
    expect(earSessionSchema.safeParse({ ...newEarSession([C4]), notes: [] }).success).toBe(false);
    expect(earSessionSchema.safeParse(newEarSession([C4, E4])).success).toBe(true);
  });
});

describe('ft_1_10.AC17 the interval quiz', () => {
  it('numbers the intervals by size', () => {
    expect([1, 2, 3, 4, 5, 7, 8, 9, 10, 11, 12].map(intervalNumber)).toEqual([2, 2, 3, 3, 4, 5, 6, 6, 7, 7, 8]);
    expect(intervalNumber(-4)).toBe(3);
    expect(intervalNumber(0)).toBeNull();
    expect(intervalNumber(13)).toBeNull();
  });

  it('accepts a fourth or a fifth for the tritone', () => {
    expect(acceptedNumbers(6)).toEqual([4, 5]);
    expect(quizRight(6, 5)).toBe(true);
    expect(quizRight(4, 3)).toBe(true);
    expect(quizRight(4, 4)).toBe(false);
  });

  it('answers by the digits 1 to 8 only', () => {
    expect(quizAnswerOf('3')).toBe(3);
    expect(quizAnswerOf('9')).toBeNull();
    // 1 (a unison) is never asked, so it is no answer key: it skips the quiz like any other key
    expect(quizAnswerOf('1')).toBeNull();
    expect(quizAnswerOf('a')).toBeNull();
    expect(quizAnswerOf('10')).toBeNull();
  });

  it('asks only intervals, with the quiz on', () => {
    const on = { ...newEarSession([C4]), quiz: true };
    expect(quizApplies(on, [C4, E4])).toBe(true);
    expect(quizApplies(on, [C4])).toBe(false);
    expect(quizApplies(on, [C4, C4])).toBe(false);
    expect(quizApplies({ ...on, quiz: false }, [C4, E4])).toBe(false);
  });
});
