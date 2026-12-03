// Covers the ft_0_10 reward signals: trainer and lesson XP by the step's difficulty and by how new or due an item is.
import { describe, expect, it } from 'vitest';
import { TRAINER_REWARD, familiarity, recordTrainerItem, stepDifficulty, trainerItemXp, type TrainerItems } from './trainerReward';

const DAY = '1998-10-03';
const NEXT = '1998-10-04';

describe('stepDifficulty', () => {
  it('runs from the easiest share at the first step to 1 at the last', () => {
    expect(stepDifficulty(0, 5)).toBe(TRAINER_REWARD.easiest);
    expect(stepDifficulty(4, 5)).toBe(1);
    expect(stepDifficulty(2, 5)).toBeCloseTo((TRAINER_REWARD.easiest + 1) / 2);
  });

  it('a trainer with one step pays it in full; an index out of range is clamped', () => {
    expect(stepDifficulty(0, 1)).toBe(1);
    expect(stepDifficulty(9, 3)).toBe(1);
    expect(stepDifficulty(-1, 3)).toBe(TRAINER_REWARD.easiest);
  });
});

describe('familiarity', () => {
  it('a new item pays in full', () => {
    expect(familiarity(undefined, DAY)).toBe(1);
  });

  it('a known item drilled again and again on one day pays half each time past the full answers of the day, down to nothing', () => {
    let items: TrainerItems = {};
    const factors: number[] = [];
    for (let i = 0; i < 10; i++) {
      factors.push(familiarity(items['note:60'], DAY));
      items = recordTrainerItem(items, 'note:60', DAY);
    }
    const free = TRAINER_REWARD.newUntil;
    expect(factors.slice(0, free)).toEqual(Array(free).fill(1));
    // the answers that made it known were today's free ones: the next pays a quarter, then an eighth
    expect(factors[free]).toBe(0.25);
    expect(factors[free + 1]).toBe(0.125);
    expect(factors.at(-1)).toBeLessThan(0.05);
  });

  it('a known item is due again on a new day: its first right answers pay in full', () => {
    let items: TrainerItems = {};
    for (let i = 0; i < 10; i++) items = recordTrainerItem(items, 'note:60', DAY);
    expect(familiarity(items['note:60'], NEXT)).toBe(1);
    for (let i = 0; i < TRAINER_REWARD.fullPerDay; i++) items = recordTrainerItem(items, 'note:60', NEXT);
    expect(familiarity(items['note:60'], NEXT)).toBe(0.5);
  });
});

describe('trainerItemXp', () => {
  it('a new note of the hardest step pays the full 10, of the easiest 3', () => {
    expect(trainerItemXp(1, 1, undefined, DAY)).toBe(10);
    expect(trainerItemXp(1, TRAINER_REWARD.easiest, undefined, DAY)).toBe(3);
  });

  it('a chord pays per note', () => {
    expect(trainerItemXp(3, 1, undefined, DAY)).toBe(30);
  });

  it('drilling one easy known note all day soon pays nothing, and never less than 0', () => {
    let items: TrainerItems = {};
    let total = 0;
    for (let i = 0; i < 100; i++) {
      const xp = trainerItemXp(1, TRAINER_REWARD.easiest, items['note:60'], DAY);
      expect(xp).toBeGreaterThanOrEqual(0);
      total += xp;
      items = recordTrainerItem(items, 'note:60', DAY);
    }
    expect(total).toBeLessThan(15); // the flat rule paid 1000
  });

  it('records count every right answer and the answers of the day', () => {
    const items = recordTrainerItem(recordTrainerItem({}, 'a', DAY), 'a', NEXT);
    expect(items['a']).toEqual({ n: 2, day: NEXT, today: 1 });
  });
});
