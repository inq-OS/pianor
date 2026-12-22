// Covers the ft_0_10 reward signals: trainer and lesson XP by the step's difficulty and by how new or due an item is.
import { describe, expect, it } from 'vitest';
import { SHAPE_REWARD, STREAK_REWARD, TRAINER_REWARD, evennessFactor, familiarity, recordTrainerItem, runItemXp, shapeRunBase, steadinessOf, steadinessShare, streakXp, type TrainerItems } from './trainerReward';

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

describe('how steady a play was (ft_0_10.AC9)', () => {
  const share = (times: number[]) => steadinessShare(steadinessOf(times));
  const clean = (n: number) => Array.from({ length: n }, (_, i) => 500 + (i % 2) * 20);

  it('ft_0_10.AC9 one stop in a steady play costs a tenth, however long the stop and the piece are', () => {
    for (const n of [14, 64, 373]) for (const stop of [3_000, 6_000, 60_000]) expect(share([...clean(n), stop])).toBeCloseTo(SHAPE_REWARD.stopShare, 5);
    expect(share([...clean(64), 6_000, 6_000, 6_000])).toBeCloseTo(SHAPE_REWARD.stopShare ** 3, 5);
  });

  it('ft_0_10.AC9 a longer stop never pays more, nor one stop more', () => {
    let last = 1;
    for (let stop = 520; stop < 20_000; stop += 100) {
      const now = share([...clean(20), stop]);
      expect(now).toBeLessThanOrEqual(last + 1e-9);
      last = now;
    }
    for (let stops = 1; stops < 40; stops++) {
      const now = share([...clean(40), ...Array.from({ length: stops }, () => 4_000)]);
      expect(now).toBeLessThanOrEqual(last + 1e-9);
      last = now;
    }
    expect(last).toBe(SHAPE_REWARD.evenFloor);
  });

  it('ft_0_10.AC9 a beat uneven all through is no row of stops', () => {
    const wobbly = Array.from({ length: 60 }, (_, i) => 500 * (1 + 0.5 * Math.sin(i * 2.4)));
    expect(share(wobbly)).toBeLessThan(0.65);
  });

  it('with too few times it says nothing', () => {
    expect(steadinessOf([500, 9_000])).toEqual({ spread: null, stops: 0 });
  });
});

describe('shapeRunBase', () => {
  const even = { spread: 0, stops: 0 };
  it('ft_1_29.AC9 is the chart score times the share played right times the tempo share', () => {
    expect(shapeRunBase(3.33, 1, even)).toBeCloseTo(SHAPE_REWARD.perScore * 3.33);
    expect(shapeRunBase(3.33, 0.5, even)).toBeCloseTo((SHAPE_REWARD.perScore * 3.33) / 2);
    expect(shapeRunBase(3.33, 1, { spread: 1, stops: 0 })).toBeCloseTo(SHAPE_REWARD.perScore * 3.33 * SHAPE_REWARD.evenFloor);
    expect(shapeRunBase(-1, 2, even)).toBe(0);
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
