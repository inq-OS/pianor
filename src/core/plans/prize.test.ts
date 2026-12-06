// Covers core_16.AC3, core_16.AC8 (and the prizes the room gives, ft_1_45).
import { describe, expect, it } from 'vitest';
import { checkPlan, type Plan } from './plan.ts';
import { earnedPrizes, givePrizes, newPrizes } from './prize.ts';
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
  it('core_16.AC8 a milestone\'s prize is earned once what it needs is done, and names what was played to earn it', () => {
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

  it('core_16.AC8 the prizes the student does not hold yet are what the backpack would take', () => {
    const earned = prizes({ medals: { a: 'bronze', b: 'bronze' }, tests: new Set(['steps-test']) });
    expect(newPrizes(earned, ['lantern']).map((p) => p.prize)).toEqual(['oak-leaf']);
    expect(newPrizes(earned, [])).toEqual(earned);
  });
});

describe('the prizes into the backpack (core_16 rule 4, ft_1_45)', () => {
  it('core_16.AC8 a done milestone\'s prize goes into the items once; one not done, one held and one the catalogue lacks do not', () => {
    const chain = checkPlan({
      schemaVersion: 1, id: 'p', nodes: [
        { id: 'a', kind: 'lesson', ref: 'a' },
        { id: 'flag', kind: 'milestone', prize: 'lantern' },
        { id: 'b', kind: 'lesson', ref: 'b' },
        { id: 'far', kind: 'milestone', prize: 'acorn' },
        { id: 'odd', kind: 'milestone', prize: 'no-such-item' },
      ], links: [{ from: 'a', to: 'flag', kind: 'needs' }, { from: 'b', to: 'far', kind: 'needs' }, { from: 'a', to: 'odd', kind: 'needs' }],
    });
    const roads = [{ plan: chain, road: road(chain, { medals: { a: 'gold' } }) }];
    const known = new Set(['lantern', 'acorn']);
    expect(givePrizes(['oak-leaf'], roads, known)).toEqual(['oak-leaf', 'lantern']);
    expect(givePrizes(['oak-leaf', 'lantern'], roads, known)).toEqual(['oak-leaf', 'lantern']);
  });
});
