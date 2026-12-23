// Covers core_26.AC7, core_26.AC8, core_26.AC9: which exercise is suggested beside the piece a student is working on.
import { describe, expect, it } from 'vitest';
import { shiftDay } from '../plans/give';
import { EXERCISE_RULES, exerciseToday, lagsOf, MAX_EXERCISES, withDone, type ExerciseInput, type SuggestedExercise } from './exercise';

const DAY = '1998-10-05';
const reading = [{ id: 'c4', top: 10 }, { id: 'c3', top: 10 }], ear = { id: 'ear', top: 20 };
const played = [{ c4: 5, c3: 2, values: 9 }, { c4: 3, c3: 4 }];
const input = (over: Partial<ExerciseInput> = {}): ExerciseInput => ({ played, levels: {}, reading, ear, open: { shape: 0, chord: 0 }, left: () => true, doneToday: () => false, log: [], today: DAY, ...over });

describe('the exercise suggested beside a piece', () => {
  it('core_26.AC7 the reading lags by the levels the pieces ask above the student\'s, on every hand position together, and only those', () => {
    expect(lagsOf(input())).toEqual({ note: 9, shape: 0, chord: 0, ear: 0 });
    expect(lagsOf(input({ levels: { c4: 5, c3: 3 } })).note).toBe(1);
    // reading further than the pieces go on one position does not hide a gap on another
    expect(lagsOf(input({ levels: { c4: 10, c3: 0 } })).note).toBe(4);
    expect(lagsOf(input({ played: [] })).note).toBe(0);
  });

  it('core_26.AC7 the ear lags by its own levels when it has come less far up its ladder than the reading', () => {
    expect(lagsOf(input({ levels: { c4: 10, c3: 5 } })).ear).toBe(15);
    expect(lagsOf(input({ levels: { c4: 10, c3: 5, ear: 14 } })).ear).toBe(1);
    expect(lagsOf(input({ levels: { ear: 14 } })).ear).toBe(0);
  });

  it('core_26.AC7 the reading comes first, then the ear, and nothing when neither lags enough', () => {
    expect(exerciseToday(input())?.shown).toEqual({ day: DAY, trainer: 'note', lag: 9 });
    expect(exerciseToday(input({ levels: { c4: 5, c3: 4 } }))?.shown).toEqual({ day: DAY, trainer: 'ear', lag: 9 });
    expect(exerciseToday(input({ levels: { c4: 5, c3: 4 - (EXERCISE_RULES.readingLag - 1), ear: 20 } }))).toBeNull();
    expect(exerciseToday(input({ levels: { c4: 5, c3: 4 - EXERCISE_RULES.readingLag, ear: 20 } }))?.shown.trainer).toBe('note');
  });

  it('core_26.AC7 an exercise with nothing left to pay is passed over', () => {
    expect(exerciseToday(input({ levels: { c4: 5, c3: 2 }, left: (trainer) => trainer !== 'note' }))?.shown.trainer).toBe('ear');
    expect(exerciseToday(input({ left: () => false }))).toBeNull();
  });

  it('core_26.AC8 one a day: it stands all day until it is done, then none until tomorrow', () => {
    const { log } = exerciseToday(input())!;
    expect(exerciseToday(input({ log, levels: { c4: 4, c3: 4 } }))).toEqual({ shown: log[0], log });
    const done = withDone(log, 'note', DAY);
    expect(done).toEqual([{ day: DAY, trainer: 'note', lag: 9, taken: true }]);
    expect(withDone(done, 'note', DAY)).toBe(done);
    expect(withDone(log, 'ear', DAY)).toBe(log);
    expect(withDone(log, 'note', shiftDay(DAY, 1))).toBe(log);
    expect(exerciseToday(input({ log: done }))).toBeNull();
    expect(exerciseToday(input({ log: done, today: shiftDay(DAY, 1) }))?.shown.trainer).toBe('note');
  });

  it('core_26.AC8 one done today unasked is not asked for, nor is the other in its place', () => {
    expect(exerciseToday(input({ doneToday: (trainer) => trainer === 'ear' }))).toBeNull();
  });

  it('core_26.AC8 one passed by three days running rests two weeks and the next one that lags comes instead', () => {
    let log: readonly SuggestedExercise[] = [];
    const shown: (string | null)[] = [];
    for (let i = 0; i < 21; i++) {
      const found = exerciseToday(input({ levels: { c4: 5, c3: 2 }, log, today: shiftDay(DAY, i) }));
      log = found?.log ?? log;
      shown.push(found?.shown.trainer ?? null);
    }
    expect(shown).toEqual([...Array<string>(3).fill('note'), ...Array<string>(3).fill('ear'), ...Array<null>(11).fill(null), ...Array<string>(3).fill('note'), 'ear']);
  });

  it('core_26.AC8 the only one that lags comes back for three days after each rest, not for one', () => {
    let log: readonly SuggestedExercise[] = [];
    const days: number[] = [];
    for (let i = 0; i < 50; i++) {
      const found = exerciseToday(input({ log, today: shiftDay(DAY, i) }));
      log = found?.log ?? log;
      if (found) days.push(i);
    }
    expect(days).toEqual([0, 1, 2, 17, 18, 19, 34, 35, 36]);
  });

  /** The trainers shown over `days` days to a student who does what `does` says. */
  const journey = (days: number, over: Partial<ExerciseInput>, does: (trainer: string) => boolean = () => true) => {
    let log: readonly SuggestedExercise[] = [];
    return Array.from({ length: days }, (_, i) => {
      const today = shiftDay(DAY, i), found = exerciseToday(input({ ...over, log, today }));
      if (found) log = does(found.shown.trainer) ? withDone(found.log, found.shown.trainer, today) : found.log;
      return found?.shown.trainer ?? null;
    });
  };
  const READS = { c4: 5, c3: 4, ear: 20 };

  it('core_26.AC9 the piece\'s scale and chords take turns with the notes, every other day the notes, and the ear waits for them', () => {
    expect(journey(6, { open: { shape: 2, chord: 1 } })).toEqual(['note', 'shape', 'note', 'chord', 'note', 'shape']);
    expect(journey(4, { levels: { ...READS, ear: 0 }, open: { shape: 1, chord: 1 } })).toEqual(['shape', 'chord', 'ear', 'shape']);
    expect(journey(2, { levels: READS, open: { shape: 0, chord: 1 } })).toEqual(['chord', 'chord']);
    expect(journey(1, { levels: READS })).toEqual([null]);
  });

  it('core_26.AC9 a scale passed by three times rests, though the notes were done in between', () => {
    const shown = journey(12, { open: { shape: 1, chord: 0 } }, (trainer) => trainer === 'note');
    expect(shown).toEqual(['note', 'shape', 'note', 'shape', 'note', 'shape', ...Array<string>(6).fill('note')]);
  });

  it('core_26.AC9 with another piece in hand that asks no scale, today\'s is chosen anew, one record a day', () => {
    const { log } = exerciseToday(input({ levels: READS, open: { shape: 1, chord: 0 } }))!;
    expect(exerciseToday(input({ log, levels: READS }))).toBeNull();
    expect(exerciseToday(input({ log, levels: READS, open: { shape: 0, chord: 2 } }))?.log).toEqual([{ day: DAY, trainer: 'chord', lag: 2 }]);
  });

  it('core_26.AC8 the record is held to its longest', () => {
    const log = Array.from({ length: MAX_EXERCISES }, (_, i): SuggestedExercise => ({ day: shiftDay('1997-01-01', i), trainer: 'note', lag: 2, taken: true }));
    expect(exerciseToday(input({ log }))?.log).toHaveLength(MAX_EXERCISES);
  });
});
