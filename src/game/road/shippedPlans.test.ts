// Covers core_16.AC8 (a shipped milestone and its prize pass the plan's checks) and core_16.AC1 for the shipped plans.
import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { checkPlan } from '../../core/plans/plan';
import { road } from '../../core/plans/road';
import { earnedPrizes } from '../../core/plans/prize';
import { FIRST_STEPS_PLAN, PLAN_REFS, SHIPPED_PLANS } from './shippedPlans';
import { prizesEarnedBy, roadOffer } from './roadData';

describe('the shipped plans (content/curricula/)', () => {
  it('core_16.AC1 each checks against the lessons, tests and items, and names only pieces the game ships', () => {
    for (const plan of SHIPPED_PLANS.values()) {
      expect(() => checkPlan(plan, PLAN_REFS)).not.toThrow();
      for (const n of plan.nodes.filter((x) => x.kind === 'piece')) expect(existsSync(`content/pieces/${n.ref}/piece.meta.json`), n.ref).toBe(true);
    }
  });

  it('core_16.AC8 the first steps\' milestone gives the compass once all of it is done, naming what was played', () => {
    const medals = { 'half-step': 'gold', 'whole-step': 'gold' };
    const pieces = new Set(['pebble-hop', 'chord-steps', 'cave-rumble', 'steps-review']);
    const without = road(FIRST_STEPS_PLAN, { medals, done: pieces });
    expect(earnedPrizes(FIRST_STEPS_PLAN, without)).toEqual([]);
    const all = road(FIRST_STEPS_PLAN, { medals, done: pieces, tests: new Set(['steps-test']) });
    expect(earnedPrizes(FIRST_STEPS_PLAN, all)).toEqual([{ milestone: 'first-month', prize: 'road-compass', earnedBy: ['stage-2'] }]);
  });

  it('core_16.AC8 the compass\'s tooltip names the nodes its stage held, a group by what is in it', () => {
    const medals = { 'half-step': 'gold', 'whole-step': 'gold' } as const;
    const r = road(FIRST_STEPS_PLAN, { medals, done: new Set(['pebble-hop', 'chord-steps', 'cave-rumble', 'steps-review']), tests: new Set(['steps-test']) });
    const pieces = { find: (id: string) => (id === 'cave-rumble' ? ({ chart: { title: 'Cave Rumble' } } as never) : undefined) };
    expect(prizesEarnedBy([{ plan: FIRST_STEPS_PLAN, road: r } as never], pieces)).toEqual(new Map([['road-compass', 'Whole steps, Cave Rumble, Review']]));
  });
});

describe('Kiur\'s offer from the road (ft_1_45 rule 5)', () => {
  const pieces = { find: () => undefined };
  it('ft_1_45.AC2 offers the first plan\'s next step by its name, passing over the teacher\'s pieces', () => {
    const first = { plan: FIRST_STEPS_PLAN, road: road(FIRST_STEPS_PLAN, {}), due: {} };
    const def = { plan: { ...FIRST_STEPS_PLAN, id: 'default' }, road: road(FIRST_STEPS_PLAN, {}), due: {} };
    expect(roadOffer([def, first], pieces)).toMatchObject({ road: first, name: 'Piece' });
    expect(roadOffer([def], pieces)).toBeNull();
  });
});
