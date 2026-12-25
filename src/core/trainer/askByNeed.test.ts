// Covers ft_0_17.AC15, ft_1_29.AC12, ft_1_10.AC21: the trainers ask by need and bring a missed item back.
import { describe, expect, it } from 'vitest';
import chordsJson from '../../../content/trainer/chords.json';
import { flatExercisePay } from '../progression/exercisePay';
import { Random } from '../random';
import { AskByNeed, NEED_RULES } from './askByNeed';
import { ChordRound, itemOfChord, loadChordContent } from './chordTrainer';
import { newEarSession, pickSessionQuestion } from './earSession';
import { pickQuestion } from './earTrainer';
import { createRound, onRange, pickTarget, pressKey, tellLost } from './noteTrainer';
import type { PracticeRecord } from './noteBook';
import { emptyRecord } from './practiceRecord';
import { earItem } from './trainerItems';

const QUICK = 2500;
const DAY = '2000-01-10';
/** Asked `asked` times and missed `missed` on one day, each right answer in `ms`. */
const stat = (asked: number, missed: number, ms = 1500, day = DAY) => ({ days: { [day]: [asked, missed] as const }, times: Array.from({ length: Math.min(9, asked - missed) }, () => [day, ms] as const), lates: [] });
const recordOf = (items: PracticeRecord['items']): PracticeRecord => ({ ...emptyRecord(), items });
const needsOf = (items: PracticeRecord['items'] = {}, kind = 'note') => {
  const needs = new AskByNeed(kind, QUICK);
  needs.start(recordOf(items));
  return needs;
};

describe('ft_0_17.AC15 what an item needs', () => {
  it('a note often missed needs more than one never asked, and that more than one always right', () => {
    const needs = needsOf({ 'note:60': stat(10, 0), 'note:62': stat(10, 8) });
    expect(needs.need('note:62')).toBeGreaterThan(needs.need('note:64'));
    expect(needs.need('note:64')).toBeGreaterThan(needs.need('note:60'));
    expect(needs.need('note:64')).toBeCloseTo(NEED_RULES.prior.miss);
  });

  it('the newest answers count most: a note learned since needs less than one missed lately', () => {
    const early = '2000-01-01';
    const learned = { days: { [early]: [6, 6] as const, [DAY]: [6, 0] as const }, times: [], lates: [] };
    const lost = { days: { [early]: [6, 0] as const, [DAY]: [6, 6] as const }, times: [], lates: [] };
    const needs = needsOf({ 'note:60': learned, 'note:62': lost });
    expect(needs.need('note:60')).toBeLessThan(0.3);
    expect(needs.need('note:62')).toBeGreaterThan(0.6);
  });

  it('a right answer that took long counts partly as a miss, but not for a student who takes long over every note', () => {
    const quick = Object.fromEntries([60, 62, 64].map((k) => [`note:${k}`, stat(9, 0)]));
    const needs = needsOf({ ...quick, 'note:65': stat(9, 0, 6000) });
    expect(needs.need('note:65')).toBeGreaterThan(needs.need('note:60'));
    const calm = needsOf(Object.fromEntries([60, 62, 64, 65].map((k) => [`note:${k}`, stat(9, 0, 6000)])));
    expect(calm.unsure('note:65')).toBe(false);
  });

  it('a note is unsure until it was asked three times with few misses', () => {
    const needs = needsOf({ 'note:60': stat(2, 0), 'note:62': stat(8, 0), 'note:64': stat(8, 4) });
    expect(['note:60', 'note:62', 'note:64', 'note:65'].map((item) => needs.unsure(item))).toEqual([true, false, true, true]);
  });

  it('the visit\'s answers are counted once: a record read again, with them in it, changes nothing', () => {
    const needs = needsOf({ 'note:60': stat(4, 0) });
    needs.answered('note:60', false);
    const before = needs.need('note:60');
    expect(needs.start(recordOf({ 'note:60': stat(5, 1) }))).toBe(false);
    expect(needs.need('note:60')).toBe(before);
  });

  it('only answers of its own kind are heard: a pair of chords paid for its quick change is no chord', () => {
    const needs = needsOf({}, 'chord');
    needs.answered('pair:C>G', false);
    needs.answered('chord:C-major', false);
    for (const item of ['chord:F-major', 'chord:G-major', 'chord:A-minor']) needs.answered(item, true);
    expect(needs.due(() => true)).toBe('chord:C-major');
  });
});

describe('ft_0_17.AC15 the note trainer asks by need', () => {
  const RANGE = { low: 60, high: 67, whiteKeys: true };
  const shares = (needs: AskByNeed) => {
    const counts = new Map<number, number>();
    let previous: number | null = null;
    for (let i = 0; i < 2000; i++) {
      previous = pickTarget(Random.derive('need', i), RANGE, previous, needs);
      counts.set(previous, (counts.get(previous) ?? 0) + 1);
    }
    return counts;
  };

  it('a needy note comes more often, never twice in a row, and the sure ones still come', () => {
    const counts = shares(needsOf({ 'note:60': stat(9, 0), 'note:62': stat(9, 0), 'note:64': stat(9, 7), 'note:65': stat(9, 0), 'note:67': stat(9, 0) }));
    for (const sure of [60, 62, 65, 67]) {
      expect(counts.get(64)!).toBeGreaterThan(1.5 * counts.get(sure)!);
      expect(counts.get(sure)!).toBeGreaterThan(100);
    }
  });

  it('a missed note comes back after three others, though the round was lost on it', () => {
    const needs = needsOf();
    const pay = needs.hears(flatExercisePay, () => 1000);
    let round = createRound(RANGE, 'back', pay, needs);
    const missed = round.target;
    const wrong = missed === 60 ? 61 : 60;
    for (let i = 0; i < 3; i++) round = pressKey(round, wrong).round;
    expect(round.over).toBe(true);
    tellLost(round);
    round = createRound(RANGE, 'again', pay, needs);
    const asked: number[] = [];
    // the round after may ask it by chance sooner; then it is no longer missed
    while (asked.length < 4 && !asked.includes(missed)) {
      asked.push(round.target);
      round = pressKey(round, round.target).round;
    }
    expect(asked).toContain(missed);
  });

  it('a missed note not yet asked again is due once three others were, oldest first', () => {
    const needs = needsOf();
    needs.answered('note:60', false);
    needs.answered('note:62', false);
    needs.answered('note:64', true);
    expect(needs.due(() => true)).toBeNull();
    needs.answered('note:65', true);
    expect(needs.due(() => true)).toBe('note:60');
    // one the step does not hold waits
    expect(needs.due((item) => item !== 'note:60')).toBeNull();
    needs.answered('note:60', true);
    expect(needs.due(() => true)).toBe('note:62');
  });

  it('the record read just after the round began keeps the note shown and asks the next ones from the new range', () => {
    const round = createRound({ low: 60, high: 62, keys: [60, 62] }, 'late');
    const wide = onRange(round, { low: 60, high: 79, keys: [60, 62, 79], newKeys: [79] });
    expect(wide.target).toBe(round.target);
    const seen = new Set<number>();
    let at = wide;
    for (let i = 0; i < 40; i++) {
      at = pressKey(at, at.target).round;
      seen.add(at.target);
    }
    expect(seen).toContain(79);
  });
});

describe('ft_1_29.AC12 the chord trainer asks by need', () => {
  const content = loadChordContent(chordsJson);
  const press = (round: ChordRound, keys: readonly number[]) => {
    for (const midi of keys) round.press({ kind: 'on', midi, velocity: 80, timeMs: 0, source: 'test' });
    for (const midi of keys) round.press({ kind: 'off', midi, velocity: 0, timeMs: 0, source: 'test' });
  };

  it('a missed chord comes back after three others at the latest', () => {
    for (const seed of ['a', 'b', 'c', 'd']) {
      const needs = needsOf({}, 'chord');
      const round = new ChordRound(content, 1, seed, needs.hears(flatExercisePay, () => 1000), [], needs);
      const missed = itemOfChord(content, round.target());
      let off = 60;
      while (round.target().pitchClasses.includes(off % 12)) off++;
      press(round, [off]);
      press(round, round.awaitedKeys());
      const asked: string[] = [];
      while (asked.length < 4) {
        asked.push(itemOfChord(content, round.target()));
        press(round, round.awaitedKeys());
      }
      expect(asked, seed).toContain(missed);
    }
  });
});

describe('ft_1_10.AC21 the ear trainer asks by need', () => {
  const ROW = { mode: 'two', keys: [60, 62, 64, 65, 67] } as const;

  it('a missed interval comes back after three others, from any first note but the last one', () => {
    const needs = needsOf({}, 'ear');
    needs.answered('ear:up3', false);
    for (const item of ['ear:up2', 'ear:down2', 'ear:up4']) needs.answered(item, true);
    const notes = pickQuestion('ear', 5, ROW, [62, 64], needs);
    expect(earItem(notes)).toBe('ear:up3');
    expect(notes[0]).not.toBe(62);
  });

  it('a session of the student\'s own notes asks by need too', () => {
    const needs = needsOf({ 'ear:60': stat(9, 0), 'ear:62': stat(9, 8), 'ear:64': stat(9, 0) }, 'ear');
    const asked = Array.from({ length: 600 }, (_, i) => pickSessionQuestion('s', i, newEarSession([60, 62, 64]), 0, null, needs)[0]);
    expect(asked.filter((k) => k === 62).length).toBeGreaterThan(300);
  });
});
