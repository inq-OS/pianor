// Covers the ft_0_10 reward signals: trainer and lesson XP by the step's difficulty and by how new or due an item is.
import { describe, expect, it } from 'vitest';
import { SHAPE_REWARD, STREAK_REWARD, TRAINER_REWARD, evennessFactor, exercisePot, exerciseXp, familiarity, missedXp, recordExercise, recordTrainerItem, shapeAnswer, shapeRunBase, steadinessOf, steadinessShare, streakAnswer, streakXp, type TrainerItems } from './trainerReward';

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

describe('an exercise pays only for doing better than before (ft_0_10.AC11)', () => {
  const at = (day: number) => new Date(Date.UTC(1998, 9, 1 + day)).toISOString().slice(0, 10);
  /** The answers given one after another to one item: `[place in the run, day]`; what each paid. */
  const paidFor = (answers: readonly (readonly [run: number, day: number])[], from: TrainerItems = {}): { paid: number[]; items: TrainerItems } => {
    let items = from;
    const paid = answers.map(([run, day]) => {
      const answer = streakAnswer(run), out = exerciseXp(items.x, answer, at(day));
      items = recordExercise(items, 'x', out.paid, at(day));
      return out.xp;
    });
    return { paid, items };
  };
  const many = (n: number, run: number, day = 0) => Array.from({ length: n }, () => [run, day] as const);
  const sum = (xs: readonly number[]) => xs.reduce((a, b) => a + b, 0);

  it('ft_0_10.AC11 a better answer pays what it adds to the best before, so who knows a note takes all it holds at once', () => {
    expect(paidFor([[2, 0], [5, 0], [10, 0], [10, 0]]).paid).toEqual([2, 3, 5, 0]);
    expect(paidFor([[10, 0], [10, 0], [10, 1]]).paid).toEqual([10, 0, 0]);
  });

  it('ft_0_10.AC11 no order of answers pays more than the item holds: answering badly first gains nothing', () => {
    for (const run of [1, 3, 10]) for (const first of [0, 5, 200]) expect(sum(paidFor([...many(first, 1), ...Array.from({ length: 20 }, (_, day) => many(20, run, day)).flat(), ...many(5, 10, 21)]).paid)).toBeCloseTo(10, 5);
  });

  it('ft_0_10.AC11 who keeps making mistakes and never gets past the third in a row still gets a little every day, until nothing is left', () => {
    const { paid } = paidFor(Array.from({ length: 12 }, (_, day) => many(5, 3, day)).flat());
    const days = Array.from({ length: 12 }, (_, day) => sum(paid.slice(5 * day, 5 * day + 5)));
    expect(days).toEqual([3, 1, 1, 1, 1, 1, 1, 1, 0, 0, 0, 0]);
  });

  it('ft_0_10.AC11 a bad day takes nothing and refills nothing', () => {
    const { items } = paidFor(many(3, 10));
    expect(paidFor([[1, 1], [2, 1], [10, 2]], items).paid).toEqual([0, 0, 0]);
  });

  it('ft_0_10.AC11 the first right answer after two weeks away pays a tenth again, after two months three tenths, once', () => {
    const { items } = paidFor([[10, 0]]);
    expect(paidFor([[1, 13]], items).paid).toEqual([0]);
    expect(paidFor([[1, 14], [1, 14], [10, 15]], items).paid).toEqual([1, 0, 0]);
    expect(paidFor([[1, 60], [2, 60]], items).paid).toEqual([3, 0]);
    // what is still to earn is paid as ever, never both
    expect(paidFor([[4, 0], [6, 30]]).paid).toEqual([4, 2]);
  });

  it('ft_0_10.AC11 a question found after wrong keys pays its part, once a day past the first XP, and never what a clean one does', () => {
    const missed = { ...streakAnswer(1), xp: missedXp(1) };
    let items: TrainerItems = {};
    const paid = Array.from({ length: 12 }, (_, i) => {
      const day = i < 4 ? 0 : i, out = exerciseXp(items.x, missed, at(day));
      items = recordExercise(items, 'x', out.paid, at(day));
      return out.xp;
    });
    expect(paid.slice(0, 6)).toEqual([0.5, 0.5, 0, 0, 0.5, 0.5]);
    expect(exerciseXp(paidFor([[10, 0]]).items.x, missed, at(20)).xp).toBe(0.5);
  });

  it('ft_0_10.AC11 a clock set back pays nothing for coming back, and a save from before the rule starts with all its items hold', () => {
    const { items } = paidFor([[10, 90]]);
    expect(paidFor([[1, 0]], items).paid).toEqual([0]);
    expect(paidFor([[10, 0]], { x: { n: 300, day: at(0), today: 5 } }).paid).toEqual([10]);
  });

  it('ft_0_10.AC15 a step tells what its items have paid of all they hold, in whole XP', () => {
    const { items } = paidFor([...many(1, 4), ...many(3, 1)]);
    expect(exercisePot({ ...items, y: { n: 1, day: DAY, today: 1, paid: 12 } }, { x: 10, y: 10, z: 10 })).toEqual({ paid: 14, full: 30 });
    expect(exercisePot({ y: { n: 1, day: DAY, today: 1, paid: 9.4 } }, { y: 9.4 })).toEqual({ paid: 9, full: 9 });
    expect(exercisePot({}, {})).toEqual({ paid: 0, full: 0 });
  });

  it('ft_1_29.AC9 a scale pays what a more even round adds; the same round again pays nothing more that day, a tenth of what the scale holds the next', () => {
    const even = { spread: 0, stops: 0 }, uneven = { spread: 1, stops: 0 };
    const first = shapeAnswer(4, 1, uneven), better = shapeAnswer(4, 1, even);
    expect([first.xp, better.xp, first.full]).toEqual([3, 12, 12]);
    const one = exerciseXp(undefined, first, DAY);
    const items = recordExercise({}, 'shape:C', one.paid, DAY);
    expect(exerciseXp(items['shape:C'], first, DAY).xp).toBe(0);
    expect(exerciseXp(items['shape:C'], first, NEXT).xp).toBeCloseTo(1.2);
    expect(exerciseXp(items['shape:C'], better, DAY).xp).toBe(9);
  });
});
