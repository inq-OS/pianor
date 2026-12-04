// Covers core_16.AC3, core_16.AC7.
import { describe, expect, it } from 'vitest';
import { checkPlan, type Plan } from './plan.ts';
import { earnedPrizes, newPrizes } from './prize.ts';
import { road, type RoadProgress } from './road.ts';

const lesson = (id: string, group?: string) => ({ id, kind: 'lesson' as const, ref: id, ...(group ? { group } : {}) });
const needs = (from: string, to: string) => ({ from, to, kind: 'needs' as const });

const plan: Plan = checkPlan({
  schemaVersion: 1,
  id: 'fixture',
  nodes: [
    { id: 'y1', kind: 'group' },
    lesson('a', 'y1'),
    lesson('b', 'y1'),
    { id: 'quiz', kind: 'test', ref: 'steps-test', group: 'y1' },
    { id: 'flag', kind: 'milestone', prize: 'lantern', group: 'y1' },
    { id: 'plain', kind: 'milestone' },
    { id: 'end', kind: 'milestone', prize: 'oak-leaf' },
  ],
  links: [needs('a', 'b'), needs('b', 'quiz'), needs('quiz', 'flag'), needs('a', 'plain'), needs('y1', 'end')],
});
const prizes = (progress: RoadProgress) => earnedPrizes(plan, road(plan, progress));

describe('milestones and their prizes (core_16 rules 1 and 4, slice 3)', () => {
  it('core_16.AC7 a milestone\'s prize is earned once what it needs is done, and names what was played to earn it', () => {
    expect(prizes({})).toEqual([]);
    expect(prizes({ medals: { a: 'bronze', b: 'bronze' } })).toEqual([]);
    expect(prizes({ medals: { a: 'bronze', b: 'bronze' }, tests: new Set(['steps-test']) })).toEqual([
      { milestone: 'flag', prize: 'lantern', earnedBy: ['quiz'] },
      { milestone: 'end', prize: 'oak-leaf', earnedBy: ['y1'] },
    ]);
  });

  it('core_16.AC3 a milestone whose needs were raced ahead of earns nothing until they are done', () => {
    // the test passed and b played before a: both ahead, so the milestone after them gives no prize yet
    expect(prizes({ medals: { b: 'gold' }, tests: new Set(['steps-test']) })).toEqual([]);
  });

  it('core_16.AC7 the prizes the student does not hold yet are what the backpack would take', () => {
    const earned = prizes({ medals: { a: 'bronze', b: 'bronze' }, tests: new Set(['steps-test']) });
    expect(newPrizes(earned, ['lantern']).map((p) => p.prize)).toEqual(['oak-leaf']);
    expect(newPrizes(earned, [])).toEqual(earned);
  });
});
