// Covers ft_0_10.AC11 and AC15: an exercise's item holds a fixed amount of XP and pays it out as the student shows they know it.
import { describe, expect, it } from 'vitest';
import type { PracticeRecord } from '../trainer/noteBook';
import { emptyRecord, keepAnswers } from '../trainer/practiceRecord';
import { EXERCISE_PAY, exerciseHistory, exercisePot, ExerciseSitting, exerciseXp, QUICK_MS, recordExercise, stepAnswer, stepToAskAgain, type ExerciseAnswer } from './exercisePay';
import { applyTunables } from '../system/tunables';
import { shapeFull, type TrainerItems } from './trainerReward';

const at = (day: number) => new Date(Date.UTC(1998, 9, 1 + day)).toISOString().slice(0, 10);
const SLOW = 5000, QUICK = 1000;
const RIGHT: ExerciseAnswer = { how: 'right', full: 10, quickMs: QUICK_MS.note };
const WRONG: ExerciseAnswer = { how: 'missed', full: 10, share: 0, quickMs: QUICK_MS.note };
const sum = (xs: readonly number[]) => xs.reduce((a, b) => a + b, 0);

/** A student: answers go to a sitting a day, to the save's items and to the practice record, as the game keeps them. */
class Student {
  items: TrainerItems = {};
  record: PracticeRecord = emptyRecord();
  private sitting = new ExerciseSitting('');

  /** The XP of one answer to `item` on `day`. */
  play(answer: ExerciseAnswer, day: number, ms: number | null = SLOW, item = 'note:60'): number {
    if (this.sitting.day !== at(day)) this.sitting = new ExerciseSitting(at(day));
    const worth = this.sitting.answer(item, answer, ms, this.record);
    const { xp, paid } = exerciseXp(this.items[item], answer, worth, at(day));
    this.items = recordExercise(this.items, item, answer, paid, at(day));
    if (answer.how !== 'left') this.record = keepAnswers(this.record, [{ item, firstTry: answer.how === 'right' }], `${at(day)}T12:00:00.000Z`, (iso) => iso.slice(0, 10));
    return Math.round(xp * 100) / 100;
  }

  answered(item: string, day: number): boolean {
    return this.sitting.day === at(day) && this.sitting.has(item);
  }

  many(n: number, answer: ExerciseAnswer, day: number, ms = SLOW): number[] {
    return Array.from({ length: n }, () => this.play(answer, day, ms));
  }
}

describe('an exercise pays for showing that an item is known (ft_0_10.AC11)', () => {
  it('ft_0_10.AC11 one, two, three right in a row pay 1, 2 and 4 of a note\'s 10 XP in all, and more of the same that day nothing', () => {
    expect(new Student().many(20, RIGHT, 0)).toEqual([1, 1, 2, ...Array(17).fill(0)]);
  });

  it('ft_1_63.AC4 an item never pays more than it holds, however high a later day is set', () => {
    applyTunables({ 'pay.exercise.day': 0.8 });
    const student = new Student();
    const paid = [0, 1, 2, 3].map((day) => sum(student.many(4, RIGHT, day)));
    applyTunables({});
    expect(sum(paid)).toBe(10);
  });

  it('ft_0_10.AC17 a tune trainer\'s step pays all its 20 XP to who counts three rounds at once, whatever the tunes, and then nothing', () => {
    const student = new Student();
    const paid = Array.from({ length: 6 }, () => student.play(stepAnswer(true, 0), 0, null, 'steady:halves'));
    expect(paid).toEqual([2, 2, 16, 0, 0, 0]);
  });

  it('ft_0_10.AC17 who misses a round has the rest of a step\'s XP from later days, and wrong keys only make a round worth less', () => {
    const student = new Student();
    const play = (counted: boolean, wrong: number, day: number) => student.play(stepAnswer(counted, wrong), day, null, 'transpose:line');
    expect(play(false, 3, 0)).toBeLessThan(play(true, 0, 0));
    expect(play(true, 0, 0) + play(true, 0, 0)).toBeLessThan(10);
    const later = sum([1, 2, 3].flatMap((day) => [play(true, 0, day), play(true, 0, day), play(true, 0, day)]));
    expect(later).toBeGreaterThan(8);
    expect(student.items['transpose:line']!.paid).toBe(20);
    expect(play(true, 0, 4)).toBe(0);
  });

  it('ft_0_10.AC18 a cleared step that still holds XP is asked again on a later day, until it has paid all', () => {
    const student = new Student();
    const cleared = ['beats', 'waits', 'halves'] as const;
    const due = (day: number) => stepToAskAgain('steady', cleared, student.items, at(day), (item) => student.answered(item, day));
    // 'beats' was cleared before the rule, 'waits' with never a miss, 'halves' after one
    for (let i = 0; i < 3; i++) student.play(stepAnswer(true, 0), 0, null, 'steady:waits');
    for (const counted of [false, true, true, true]) student.play(stepAnswer(counted, 1), 0, null, 'steady:halves');
    expect(due(0)).toBeNull();
    let days = 0;
    // a miss waits for another day: today's rounds would pay nothing
    expect(due(1)).toBe('halves');
    expect(student.play(stepAnswer(false, 1, true), 1, null, 'steady:halves')).toBe(0);
    expect(due(1)).toBeNull();
    for (let day = 2; due(day) !== null; day++, days++) {
      expect(due(day)).toBe('halves');
      student.play(stepAnswer(true, 0, true), day, null, 'steady:halves');
      expect(due(day)).toBeNull();
      if (days > 10) break;
    }
    expect(days).toBe(3);
    expect(student.items['steady:halves']!.paid).toBe(20);
  });

  it('ft_0_10.AC11 each later day in a row begun right adds two, until the note has paid all ten', () => {
    const s = new Student();
    expect(sum(s.many(3, RIGHT, 0))).toBe(4);
    expect([1, 2, 3, 4].map((day) => sum(s.many(3, RIGHT, day)))).toEqual([2, 2, 2, 0]);
  });

  it('ft_0_10.AC11 a note right first only on some days starts its days again after a miss, and loses nothing', () => {
    const s = new Student();
    s.many(3, RIGHT, 0);
    s.many(3, RIGHT, 1);
    expect([s.play(WRONG, 2), ...s.many(3, RIGHT, 2)]).toEqual([0, 0, 0, 0]);
    expect(s.items['note:60']!.paid).toBe(6);
    expect([3, 4, 5].map((day) => sum(s.many(3, RIGHT, day)))).toEqual([0, 2, 2]);
  });

  it('ft_0_10.AC11 who knows a note takes all it holds with three quick right answers; after a miss it takes six in a row', () => {
    expect(new Student().many(4, RIGHT, 0, QUICK)).toEqual([1, 1, 8, 0]);
    const s = new Student();
    s.play(WRONG, 0);
    expect(s.many(7, RIGHT, 0, QUICK)).toEqual([1, 1, 2, 0, 0, 6, 0]);
  });

  it('ft_0_10.AC11 a slow answer, or a miss on an earlier day, does not leave the short quick way open', () => {
    const slow = new Student();
    expect([...slow.many(2, RIGHT, 0, QUICK), slow.play(RIGHT, 0, SLOW), ...slow.many(2, RIGHT, 0, QUICK), slow.play(RIGHT, 0, QUICK)]).toEqual([1, 1, 2, 0, 0, 6]);
    const before = new Student();
    before.play(WRONG, 0);
    expect(before.many(6, RIGHT, 1, QUICK)[2]).toBeLessThan(6);
    expect(before.items['note:60']!.paid).toBe(10);
  });

  it('ft_0_10.AC11 while the practice record is not read yet, an answer counts, but no day and not the short quick way', () => {
    const sitting = new ExerciseSitting(at(3));
    expect(Array.from({ length: 6 }, () => sitting.answer('note:60', RIGHT, QUICK, null))).toEqual([0.1, 0.2, 0.4, 0.4, 0.4, 1]);
  });

  it('ft_0_10.AC11 no order of answers pays more than the note holds: answering badly first gains nothing', () => {
    for (const bad of [0, 5, 100]) {
      const s = new Student();
      const paid = [...s.many(bad, WRONG, 0), ...Array.from({ length: 12 }, (_, day) => [...s.many(4, RIGHT, day), ...s.many(bad > 0 ? 1 : 0, WRONG, day), ...s.many(8, RIGHT, day, QUICK)]).flat()];
      expect(sum(paid)).toBeCloseTo(10, 5);
    }
  });

  it('ft_0_10.AC11 who misses every fourth answer is still paid on the first days, less each time, never for the miss', () => {
    const s = new Student();
    const days = Array.from({ length: 10 }, (_, day) => sum([...s.many(day % 4 === 3 ? 0 : 2, RIGHT, day), s.play(WRONG, day), ...s.many(2, RIGHT, day)]));
    expect(days[0]).toBe(2);
    expect(sum(days)).toBeGreaterThan(5);
    expect(s.play(WRONG, 11)).toBe(0);
  });

  it('ft_0_10.AC11 the first right answer after two weeks away pays a tenth again, after two months three tenths, once; a miss first does not use it up', () => {
    const known = () => {
      const s = new Student();
      s.many(3, RIGHT, 0, QUICK);
      return s;
    };
    const [soon, fortnight, months] = [known(), known(), known()];
    expect(soon.play(RIGHT, 13)).toBe(0);
    expect([fortnight.play(WRONG, 14), fortnight.play(RIGHT, 14), fortnight.play(RIGHT, 14), fortnight.play(RIGHT, 15)]).toEqual([0, 1, 0, 0]);
    expect([months.play(RIGHT, 60), months.play(RIGHT, 60)]).toEqual([3, 0]);
  });

  it('ft_0_10.AC11 an answer found after wrong tries pays its part of a right answer, once', () => {
    const s = new Student(), found = (share: number): ExerciseAnswer => ({ ...RIGHT, how: 'missed', share });
    expect([...s.many(3, found(0.25), 0), s.play(found(0.5), 0)]).toEqual([0.25, 0, 0, 0.25]);
    expect(s.many(2, RIGHT, 0)).toEqual([0.5, 1]);
  });

  it('ft_1_29.AC9 a round played worse never pays more: one with slips or left early adds nothing to a better one, and takes nothing from the next', () => {
    const uneven: ExerciseAnswer = { how: 'right', full: 10, counts: 3, share: 0.25 };
    const clean = new Student(), mixed = new Student();
    const best = clean.play(uneven, 0);
    expect([mixed.play({ ...uneven, how: 'left' }, 0), mixed.play({ ...uneven, how: 'missed', counts: 2 }, 0), mixed.play({ ...uneven, how: 'left' }, 0), mixed.play(uneven, 0)].reduce((a, b) => a + b)).toBeCloseTo(best);
  });

  it('ft_1_29.AC11 a change of two chords in time shows all there is to know: it pays all it holds, once; found after a wrong key half', () => {
    const change: ExerciseAnswer = { how: 'right', full: 2, whole: true };
    expect(new Student().many(3, change, 0)).toEqual([2, 0, 0]);
    const s = new Student();
    expect([s.play({ ...change, how: 'missed', share: 0.5 }, 0), s.play(change, 0)]).toEqual([1, 1]);
  });

  it('ft_1_29.AC9 a clean, even scale counts for three right answers, and three such rounds pay all; an uneven one pays its part, one with slips less, one left unfinished without a miss', () => {
    const scale: ExerciseAnswer = { how: 'right', full: 20, counts: 3 };
    expect(new Student().many(4, scale, 0)).toEqual([8, 0, 12, 0]);
    expect(new Student().many(4, { ...scale, share: 0.5 }, 0)).toEqual([4, 0, 0, 0]);
    expect(new Student().many(2, { ...scale, how: 'missed', counts: 2 }, 0)).toEqual([4, 0]);
    const s = new Student();
    expect(s.play({ ...scale, how: 'left', counts: 3, share: 0.25 }, 0)).toBe(2);
    expect(sum(s.many(3, scale, 0))).toBe(18);
  });

  it('ft_0_10.AC11 a clock set back pays nothing for coming back, and a save from before the rule starts with all its items hold', () => {
    const s = new Student();
    s.many(3, RIGHT, 90, QUICK);
    expect(s.play(RIGHT, 0)).toBe(0);
    s.items = { 'note:60': { n: 300, day: at(0), today: 5 } };
    expect(s.play(RIGHT, 100)).toBeGreaterThan(0);
  });
});

describe('what the practice record says of an item (ft_0_10.AC11)', () => {
  it('ft_0_10.AC11 counts the days in a row begun right after the one the item was met on; a record from before first answers were kept goes by its misses', () => {
    const day = (asked: number, missed: number) => [asked, missed] as const;
    const stat = { days: { [at(0)]: day(3, 0), [at(1)]: day(4, 1), [at(2)]: day(2, 0), [at(5)]: day(2, 2) }, times: [], lates: [], cold: { [at(1)]: [1, null] as const, [at(5)]: [0, null] as const } };
    const record = { items: { x: stat }, drill: [] };
    expect(exerciseHistory(record, 'x', at(5))).toEqual({ daysRight: 2, met: true, today: false, missed: true });
    expect(exerciseHistory(record, 'x', at(6))).toEqual({ daysRight: 0, met: true, today: null, missed: true });
    expect(exerciseHistory(record, 'x', at(0))).toMatchObject({ daysRight: 0, met: false, today: true });
    expect(exerciseHistory(record, 'y', at(5))).toEqual({ daysRight: 0, met: false, today: null, missed: false });
  });
});

describe('what a step has paid of all it holds (ft_0_10.AC15)', () => {
  it('ft_0_10.AC15 a scale\'s round pays in whole XP, so what it says it paid is what its bar moved by', () => {
    const full = shapeFull(3.13), answer: ExerciseAnswer = { how: 'right', full, counts: 3, inWhole: true };
    let items: TrainerItems = {}, shown = 0;
    expect(full).toBe(9);
    for (const worth of [0.4, 0.55, 0.6, 0.83, 1]) {
      const { xp, paid } = exerciseXp(items.x, answer, worth, at(0));
      items = recordExercise(items, 'x', answer, paid, at(0));
      shown += xp;
      expect(Number.isInteger(xp)).toBe(true);
      expect(exercisePot(items, { x: full })).toEqual({ paid: shown, full });
    }
    expect(shown).toBe(full);
  });

  it('ft_0_10.AC15 a scale paid in parts of an XP before still pays all it holds, the pay as its bar moves', () => {
    const full = shapeFull(3.13), answer: ExerciseAnswer = { how: 'right', full, counts: 3, inWhole: true };
    for (const kept of [8.55, 4.695, 0.4]) {
      const items: TrainerItems = { x: { n: 1, day: at(0), today: 1, paid: kept } };
      const before = exercisePot(items, { x: full }).paid;
      const { xp, paid } = exerciseXp(items.x, answer, 1, at(0));
      expect(before + xp).toBe(full);
      expect(exercisePot(recordExercise(items, 'x', answer, paid, at(0)), { x: full })).toEqual({ paid: full, full });
    }
  });

  it('ft_0_10.AC15 adds up its items in whole XP, none past what it holds', () => {
    const item = (paid: number) => ({ n: 1, day: at(0), today: 1, paid });
    expect(exercisePot({ x: item(4), y: item(12) }, { x: 10, y: 10, z: 10 })).toEqual({ paid: 14, full: 30 });
    expect(exercisePot({ y: item(9.4) }, { y: 9.4 })).toEqual({ paid: 9, full: 9 });
    // rounded up or down, it is used up when all of it is paid and not before
    expect([13.6, 13.4].map((holds) => exercisePot({ x: item(holds) }, { x: holds }))).toEqual([{ paid: 14, full: 14 }, { paid: 13, full: 13 }]);
    expect(exercisePot({ x: item(13.2) }, { x: 13.4 })).toEqual({ paid: 12, full: 13 });
    expect(exercisePot({}, {})).toEqual({ paid: 0, full: 0 });
  });

  it('the run and the later days together make the whole', () => {
    expect(EXERCISE_PAY.run.at(-1)! + EXERCISE_PAY.day * EXERCISE_PAY.days).toBeCloseTo(1);
  });
});
