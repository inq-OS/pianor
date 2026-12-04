// Covers core_15.AC1.
import { describe, expect, it } from 'vitest';
import { createEmptyCard, fsrs, generatorParameters, Rating as FsrsRating, type Grade } from 'ts-fsrs';
import { newSchedule, nextSchedule, retrievability, type CardSchedule, type Rating } from './fsrs.ts';

const day = (n: number, hour = 10) => new Date(Date.UTC(1998, 10, 17 + n, hour)).toISOString();
const daysBetween = (from: string, to: string) => (Date.parse(to) - Date.parse(from)) / 86_400_000;

/** ts-fsrs itself, set as the wrapper says: no learning steps, no fuzz, 90 percent recall. */
const reference = fsrs(generatorParameters({ request_retention: 0.9, enable_short_term: false, enable_fuzz: false }));

describe('core_15 rule 2: the schedule on ts-fsrs', () => {
  it('a new card is due when it is made, with nothing learned yet', () => {
    expect(newSchedule(day(1))).toEqual({ due: day(1), stability: 0, difficulty: 0, reps: 0, lapses: 0 });
  });

  it('core_15.AC1 a first review follows ts-fsrs for each rating, from fixed dates', () => {
    for (const rating of [1, 2, 3, 4] as const) {
      const ours = nextSchedule(newSchedule(day(0)), rating, day(1), 0.9);
      const theirs = reference.next(createEmptyCard(new Date(day(0))), new Date(day(1)), rating as Grade).card;
      expect(ours).toEqual({
        due: theirs.due.toISOString(), stability: theirs.stability, difficulty: theirs.difficulty, reps: 1, lapses: 0, last: day(1),
      });
    }
  });

  it('core_15.AC1 golden: a new card rated good is due 3 days later, easy later still, again the next day', () => {
    const after = (rating: Rating) => daysBetween(day(1), nextSchedule(newSchedule(day(1)), rating, day(1), 0.9).due);
    expect([after(1), after(2), after(3), after(4)]).toEqual([1, 2, 3, 8]);
  });

  it('core_15.AC1 a later review follows ts-fsrs from the days since the last one', () => {
    let ours = nextSchedule(newSchedule(day(0)), 3, day(0), 0.9);
    let theirs = reference.next(createEmptyCard(new Date(day(0))), new Date(day(0)), FsrsRating.Good).card;
    for (const [n, rating] of [[3, 3], [10, 1], [11, 2], [20, 4]] as const) {
      ours = nextSchedule(ours, rating, day(n), 0.9);
      theirs = reference.next(theirs, new Date(day(n)), rating as Grade).card;
      expect(ours.due).toBe(theirs.due.toISOString());
      expect([ours.stability, ours.difficulty, ours.reps, ours.lapses]).toEqual([theirs.stability, theirs.difficulty, theirs.reps, theirs.lapses]);
    }
    expect(ours.lapses).toBe(1);
  });

  it('core_15.AC1 the longer since the last review, the more a good answer adds to stability', () => {
    const first = nextSchedule(newSchedule(day(0)), 3, day(0), 0.9);
    const soon = nextSchedule(first, 3, day(1), 0.9);
    const onTime = nextSchedule(first, 3, day(3), 0.9);
    expect(onTime.stability).toBeGreaterThan(soon.stability);
    expect(Date.parse(onTime.due)).toBeGreaterThan(Date.parse(soon.due));
  });

  it('core_15.AC1 a forgotten card comes back sooner than a remembered one and counts a lapse', () => {
    const first = nextSchedule(newSchedule(day(0)), 3, day(0), 0.9);
    const again = nextSchedule(first, 1, day(3), 0.9);
    const good = nextSchedule(first, 3, day(3), 0.9);
    expect(Date.parse(again.due)).toBeLessThan(Date.parse(good.due));
    expect([again.lapses, good.lapses]).toEqual([1, 0]);
  });

  it('a lower recall target spaces the reviews further apart', () => {
    const first = nextSchedule(newSchedule(day(0)), 3, day(0), 0.9);
    expect(Date.parse(nextSchedule(first, 3, day(3), 0.8).due)).toBeGreaterThan(Date.parse(nextSchedule(first, 3, day(3), 0.9).due));
  });

  it('a review timed before the last one (a clock set back) counts as made at the last one', () => {
    const first = nextSchedule(newSchedule(day(0)), 3, day(5), 0.9);
    expect(nextSchedule(first, 3, day(4), 0.9)).toEqual(nextSchedule(first, 3, day(5), 0.9));
  });

  it('recall strength fades with the days since the last review, and is 0 before the first', () => {
    const card: CardSchedule = nextSchedule(newSchedule(day(0)), 3, day(0), 0.9);
    expect(retrievability(newSchedule(day(0)), day(3))).toBe(0);
    expect(retrievability(card, day(0))).toBeCloseTo(1, 5);
    const due = retrievability(card, card.due);
    expect(due).toBeGreaterThan(0.85);
    expect(due).toBeLessThan(0.95);
    expect(retrievability(card, day(30))).toBeLessThan(due);
  });
});

describe('the wrapper is the one door to ts-fsrs', () => {
  it('no other source file imports ts-fsrs', () => {
    const sources = import.meta.glob<string>(['../../**/*.ts', '!**/*.test.ts'], { query: '?raw', import: 'default', eager: true });
    expect(Object.keys(sources).length).toBeGreaterThan(100);
    const importers = Object.entries(sources).filter(([, text]) => /from 'ts-fsrs'/.test(text)).map(([path]) => path);
    expect(importers).toEqual(['./fsrs.ts']);
  });
});
