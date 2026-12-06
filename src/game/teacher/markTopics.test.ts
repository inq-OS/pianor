// Covers ft_1_43 rule 6's reading back per topic: which topics the teacher's Marks page lists.
import { describe, expect, it } from 'vitest';
import { road } from '../../core/plans/road';
import { FIRST_STEPS_PLAN } from '../road/shippedPlans';
import { planTopics } from './markTopics';

describe('the topics of a player\'s plans (the teacher\'s Marks page)', () => {
  it('core_14.AC7 lists each lesson\'s topic and each test\'s topics once, in the plan\'s order', () => {
    expect(planTopics([{ plan: FIRST_STEPS_PLAN, road: road(FIRST_STEPS_PLAN, {}), due: {} }])).toEqual(['D1', 'D2']);
    expect(planTopics([])).toEqual([]);
  });
});
