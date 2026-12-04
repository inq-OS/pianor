// Covers ft_1_45.AC1 and ft_1_45.AC4 (which plans the road draws, and how far each is).
import { describe, expect, it } from 'vitest';
import type { Curriculum } from '../curriculum/curriculum.ts';
import { checkPlan, type Plan } from './plan.ts';
import { playerRoads, type PlayerRoadInput } from './playerRoad.ts';

const shipped: Plan = checkPlan({
  schemaVersion: 1, id: 'scales', nodes: [
    { id: 'l1', kind: 'lesson', ref: 'half-step' },
    { id: 'tune', kind: 'piece', ref: 'fern-path' },
    { id: 'flag', kind: 'milestone', prize: 'lantern' },
  ], links: [{ from: 'l1', to: 'tune', kind: 'needs' }, { from: 'tune', to: 'flag', kind: 'needs' }],
});
const piece = (id: string, deadline: string) => ({ piece: id, deadline, priority: 5 });
const input = (curriculum: Partial<Curriculum> | null, over: Partial<PlayerRoadInput> = {}): PlayerRoadInput => ({
  curriculum: curriculum === null ? null : { pieces: [], ...curriculum } as Curriculum,
  shipped: new Map([[shipped.id, shipped]]),
  who: { id: 'p1' },
  today: '2000-03-01',
  medals: {},
  piecesDone: new Set(),
  tests: new Set(),
  ...over,
});

describe('the plans on the student\'s road (ft_1_45)', () => {
  it('ft_1_45.AC4 a player with no curriculum, or one with no pieces and no plans, has no road', () => {
    expect(playerRoads(input(null))).toEqual([]);
    expect(playerRoads(input({}))).toEqual([]);
  });

  it('ft_1_45.AC1 the teacher\'s pieces are the default plan, each due on its deadline, a retained piece done', () => {
    const [first] = playerRoads(input({ pieces: [piece('fern-path', '2000-03-10'), piece('gentle-tide', '2000-02-20')] as never }, { piecesDone: new Set(['fern-path']) }));
    expect(first!.plan.nodes.map((n) => n.id)).toEqual(['gentle-tide', 'fern-path']);
    expect(Object.fromEntries(first!.road.nodes.map((n) => [n.id, n.state]))).toEqual({ 'gentle-tide': 'suggested', 'fern-path': 'done' });
    expect(first!.due).toEqual({ 'gentle-tide': '2000-02-20', 'fern-path': '2000-03-10' });
  });

  it('ft_1_45.AC1 a plan the curriculum lists, or an opened assignment gives, is drawn from the shipped plans, a piece node done by its ref', () => {
    const roads = playerRoads(input({ plans: [{ plan: 'scales' }] }, { medals: { 'half-step': 'gold' }, piecesDone: new Set(['fern-path']) }));
    expect(roads.map((r) => r.plan.id)).toEqual(['scales']);
    expect(roads[0]!.road.nodes.map((n) => n.state)).toEqual(['done', 'done', 'done']);
    const assigned = playerRoads(input({ assignments: [{ plan: 'scales', players: ['p1'], opens: '2000-02-01' }] }));
    expect(assigned.map((r) => r.plan.id)).toEqual(['scales']);
    expect(playerRoads(input({ assignments: [{ plan: 'scales', players: ['p1'], opens: '2000-04-01' }] }))).toEqual([]);
  });

  it('ft_1_45.AC1 the teacher\'s own copy is drawn in place of the shipped plan, and a plan nobody knows is passed over', () => {
    const own: Plan = { ...shipped, nodes: [shipped.nodes[0]!], links: [] };
    expect(playerRoads(input({ plans: [{ plan: 'scales', own }] }))[0]!.plan.nodes).toHaveLength(1);
    expect(playerRoads(input({ plans: [{ plan: 'gone' }] }))).toEqual([]);
  });
});
