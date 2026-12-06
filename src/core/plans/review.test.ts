// Covers ft_1_45 rule 4 for a review node (core_16 rule 1): the topics whose due cards it asks.
import { describe, expect, it } from 'vitest';
import { checkPlan, type Plan } from './plan';
import { reviewTopics } from './review';

const topic = (lesson: string) => ({ 'half-step': 'D1', 'whole-step': 'D2', 'major-scale': 'D3' })[lesson];

const plan: Plan = checkPlan({
  schemaVersion: 1,
  id: 'p',
  nodes: [
    { id: 'g', kind: 'group' },
    { id: 'a', kind: 'lesson', ref: 'half-step', group: 'g' },
    { id: 'b', kind: 'lesson', ref: 'whole-step', group: 'g' },
    { id: 'c', kind: 'lesson', ref: 'major-scale' },
    { id: 'r1', kind: 'review' },
    { id: 'r2', kind: 'review' },
    { id: 'r3', kind: 'review' },
  ],
  links: [
    { from: 'g', to: 'r1', kind: 'needs' },
    { from: 'c', to: 'r2', kind: 'suggests' },
  ],
});

describe('a review node\'s topics (ft_1_45 rule 4)', () => {
  it('ft_1_45.AC1 asks the topics of the lessons linked into it, a group by the lessons it holds', () => {
    expect(reviewTopics(plan, 'r1', topic)).toEqual(['D1', 'D2']);
    expect(reviewTopics(plan, 'r2', topic)).toEqual(['D3']);
  });

  it('a review nothing links into asks every lesson of its plan; a lesson with no topic is passed over', () => {
    expect(reviewTopics(plan, 'r3', topic)).toEqual(['D1', 'D2', 'D3']);
    expect(reviewTopics(plan, 'r3', (l) => (l === 'half-step' ? 'D1' : undefined))).toEqual(['D1']);
  });
});
