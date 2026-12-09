// Covers the ft_0_10 reward signals: trainer and lesson XP by the step's difficulty and by how new or due an item is.
import { describe, expect, it } from 'vitest';
import { LESSON_REWARD, SHAPE_REWARD, STREAK_REWARD, TRAINER_REWARD, evennessFactor, familiarity, lessonNoteXp, recordTrainerItem, runItemXp, shapeRunBase, streakXp, type TrainerItems } from './trainerReward';

const DAY = '1998-10-03';
const NEXT = '1998-10-04';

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

describe('lessonNoteXp (ft_0_10 reward signals)', () => {
  it('a new note pays 2 and a known one 1', () => {
    expect(lessonNoteXp(undefined, DAY)).toBe(LESSON_REWARD.newNote);
    let items: TrainerItems = {};
    for (let i = 0; i < TRAINER_REWARD.newUntil; i++) items = recordTrainerItem(items, 'lesson:x:60', NEXT);
    expect(lessonNoteXp(items['lesson:x:60'], NEXT.replace('04', '05'))).toBe(LESSON_REWARD.note);
  });

  it('drilling one known note all day soon pays nothing, and never less than 0', () => {
    let items: TrainerItems = {};
    let total = 0;
    for (let i = 0; i < 100; i++) {
      const xp = lessonNoteXp(items['lesson:x:60'], DAY);
      expect(xp).toBeGreaterThanOrEqual(0);
      total += xp;
      items = recordTrainerItem(items, 'lesson:x:60', DAY);
    }
    expect(total).toBeLessThan(15); // the flat rule paid 1000
  });

  it('records count every right answer and the answers of the day', () => {
    const items = recordTrainerItem(recordTrainerItem({}, 'a', DAY), 'a', NEXT);
    expect(items['a']).toEqual({ n: 2, day: NEXT, today: 1 });
  });
});

// Covers ft_0_17.AC13 and ft_1_10.AC14: the streak XP of the note-name and ear trainers.
describe('streakXp', () => {
  it('ft_0_17.AC13 pays 1 XP for the first right answer, one more each in a row, and 10 at most', () => {
    expect([1, 2, 3, 9, 10, 11, 50].map(streakXp)).toEqual([1, 2, 3, 9, 10, 10, 10]);
    expect(streakXp(0)).toBe(STREAK_REWARD.first);
  });
});

// Covers ft_1_29.AC9: scale and triad XP by difficulty and tempo evenness.
describe('evennessFactor', () => {
  it('ft_1_29.AC9 pays in full up to the fine spread, the floor share from the worst one, and in between a straight line', () => {
    expect(evennessFactor(null)).toBe(1);
    expect(evennessFactor(0)).toBe(1);
    expect(evennessFactor(SHAPE_REWARD.evenFine)).toBe(1);
    expect(evennessFactor(SHAPE_REWARD.evenWorst)).toBe(SHAPE_REWARD.evenFloor);
    expect(evennessFactor(3)).toBe(SHAPE_REWARD.evenFloor);
    const middle = evennessFactor((SHAPE_REWARD.evenFine + SHAPE_REWARD.evenWorst) / 2);
    expect(middle).toBeCloseTo((1 + SHAPE_REWARD.evenFloor) / 2);
  });
});

describe('shapeRunBase', () => {
  it('ft_1_29.AC9 is the chart score times the share played right times the tempo share', () => {
    expect(shapeRunBase(3.33, 1, 0)).toBeCloseTo(SHAPE_REWARD.perScore * 3.33);
    expect(shapeRunBase(3.33, 0.5, 0)).toBeCloseTo((SHAPE_REWARD.perScore * 3.33) / 2);
    expect(shapeRunBase(3.33, 1, 1)).toBeCloseTo(SHAPE_REWARD.perScore * 3.33 * SHAPE_REWARD.evenFloor);
    expect(shapeRunBase(-1, 2, 0)).toBe(0);
  });
});

describe('runItemXp', () => {
  it('ft_1_29.AC9 pays a shape by how new or due it is: three full runs, then a quarter and less on one day', () => {
    let items: TrainerItems = {};
    const paid: number[] = [];
    for (let i = 0; i < 6; i++) {
      paid.push(runItemXp(10, items['shape:C'], DAY));
      items = recordTrainerItem(items, 'shape:C', DAY);
    }
    expect(paid).toEqual([10, 10, 10, 2.5, 1.25, 0.625]);
    expect(runItemXp(10, items['shape:C'], NEXT)).toBe(10);
  });
});
