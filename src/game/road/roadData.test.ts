// Covers core_16.AC4 as the teacher's Plans page reads it: a player's roads on a day other than today, and by the teacher's marks.
import { describe, expect, it } from 'vitest';
import type { Curriculum } from '../../core/curriculum/curriculum';
import { emptyKnowledge, addEvidence } from '../../core/knowledge/knowledge';
import { teacherMarkEvidence } from '../../core/knowledge/assessment';
import { roadsOf, type RoadInput } from './roadData';
import { FIRST_STEPS_PLAN } from './shippedPlans';

const input = (assignment: object, over: Partial<RoadInput> = {}): RoadInput => ({
  id: 'p-1', knowledge: emptyKnowledge(), piecesDone: new Set(), today: '1999-01-10',
  curriculum: { schemaVersion: 1, pieces: [], assignments: [{ plan: 'first-steps', players: ['p-1'], ...assignment }] } as unknown as Curriculum, ...over,
});
const stateOf = (roads: ReturnType<typeof roadsOf>, node: string) => roads[0]?.road.nodes.find((n) => n.id === node)?.state;

describe('a player\'s roads on a day (roadsOf)', () => {
  it('a plan that opens later is on no road today and on the road of the day it opens', () => {
    const later = input({ opens: '1999-01-20' });
    expect(roadsOf(later)).toEqual([]);
    expect(roadsOf(later, later.curriculum, '1999-01-20').map((r) => r.plan.id)).toEqual(['first-steps']);
  });

  it('a due day is reached on the day asked, not on today', () => {
    const due = input({ node: 'whole-step', due: '1999-01-15' });
    expect(stateOf(roadsOf(due), 'whole-step')).toBe('open');
    expect(stateOf(roadsOf(due, due.curriculum, '1999-01-15'), 'whole-step')).toBe('due');
  });

  it('a lesson the teacher grades waits for a mark of 3 or 4, whatever its medal', () => {
    const marked = (mark: 2 | 3) => addEvidence({ ...emptyKnowledge(), medals: { 'half-step': 'gold' as const } }, [teacherMarkEvidence({ at: '1999-01-09T10:00:00.000Z', topics: ['D1'], ref: 'touch', mark })]);
    const done = new Set(['pebble-hop', 'chord-steps']);
    expect(stateOf(roadsOf(input({ grading: 'teacher' }, { knowledge: marked(2), piecesDone: done })), 'half-step')).toBe('suggested');
    expect(stateOf(roadsOf(input({ grading: 'teacher' }, { knowledge: marked(3), piecesDone: done })), 'half-step')).toBe('done');
  });
});

describe('the first steps\' review', () => {
  it('names the two lessons it reviews, so another lesson in the plan would not hold the compass', () => {
    expect(FIRST_STEPS_PLAN.links.filter((l) => l.to === 'steps-review').map((l) => l.from)).toEqual(['half-step', 'whole-step']);
  });
});
