// Covers ft_1_43 rule 6 (reading back: the plans and the topics of a student).
import { describe, expect, it } from 'vitest';
import type { TopicReport } from '../knowledge/report';
import { playerRoads } from '../plans/playerRoad';
import type { Plan } from '../plans/plan';
import { planStanding, topicsBegun } from './standing';

const plan: Plan = {
  schemaVersion: 1, id: 'p', nodes: [{ id: 'u', kind: 'group' }, { id: 'a', kind: 'lesson', ref: 'a', group: 'u' }, { id: 'b', kind: 'lesson', ref: 'b', group: 'u' }, { id: 'c', kind: 'lesson', ref: 'c' }, { id: 'm', kind: 'milestone' }],
  links: [{ from: 'a', to: 'b', kind: 'needs' }, { from: 'u', to: 'c', kind: 'needs' }, { from: 'c', to: 'm', kind: 'needs' }],
};
const standing = (medals: Record<string, string>, today: string) => planStanding(playerRoads({
  curriculum: { pieces: [], assignments: [{ plan: 'p', players: ['x'], due: '1999-01-10' }] }, shipped: new Map([['p', plan]]), who: { id: 'x' }, today, medals, piecesDone: new Set(), tests: new Set(),
}).find((r) => r.plan.id === 'p')!, today);

describe('how a student stands (ft_1_43 rule 6)', () => {
  it('counts the steps done without the units and prizes, and names the next one', () => {
    const at = standing({ a: 'gold' }, '1999-01-01');
    expect([at.steps.map((s) => s.id), at.done, at.next, at.late]).toEqual([['a', 'b', 'c'], 1, 'b', []]);
    expect(standing({ a: 'gold', b: 'gold', c: 'gold' }, '1999-01-20')).toMatchObject({ done: 3, next: null, late: [] });
  });

  it('a step is late the day after its due day, not on it', () => {
    expect(standing({ a: 'gold' }, '1999-01-10').late).toEqual([]);
    expect(standing({ a: 'gold' }, '1999-01-11')).toMatchObject({ late: ['b', 'c'], due: '1999-01-10' });
    expect(standing({ a: 'gold', b: 'gold', c: 'gold' }, '1999-01-11').due).toBeNull();
  });

  it('shows the topics begun, the ones going down first, then the lowest result', () => {
    const topic = (id: string, more: Partial<TopicReport> = {}): TopicReport => ({ topic: id, rung: 'new', last: [], trend: null, latencyMs: null, marks: {}, ...more });
    const last = [{ share: 0.5, at: '1999-01-01' }];
    expect(topicsBegun([topic('none'), topic('well', { last: [{ share: 0.9, at: '1999-01-01' }], trend: 'up' }), topic('up', { last, trend: 'up' }), topic('seen', { rung: 'seen' }), topic('down', { last, trend: 'down' }), topic('marked', { marks: { touch: 2 } })]).map((r) => r.topic)).toEqual(['down', 'up', 'well', 'seen', 'marked']);
  });
});
