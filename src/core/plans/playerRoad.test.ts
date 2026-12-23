// Covers ft_1_45.AC1 and ft_1_45.AC4 (which plans the road draws, and how far each is).
import { describe, expect, it } from 'vitest';
import type { Curriculum } from '../curriculum/curriculum.ts';
import { TRAINER_SESSIONS_EACH } from '../progression/profile.ts';
import { SIGHT_LOG_LIMIT } from '../sight/log.ts';
import { checkPlan, PLAN_ROUNDS_MAX, type Plan } from './plan.ts';
import { nextRoad, playerRoads, type PlayerRoadInput } from './playerRoad.ts';

const shipped: Plan = checkPlan({
  schemaVersion: 1, id: 'scales', nodes: [
    { id: 'l1', kind: 'lesson', ref: 'half-step' },
    { id: 'tune', kind: 'piece', ref: 'fern-path' },
    { id: 'flag', kind: 'milestone', prize: 'lantern' },
  ], links: [{ from: 'l1', to: 'tune', kind: 'needs' }, { from: 'tune', to: 'flag', kind: 'needs' }],
});
const piece = (id: string, deadline: string) => ({ piece: id, deadline, priority: 5 });
const input = (curriculum: Partial<Curriculum> | null, over: Partial<PlayerRoadInput> = {}): PlayerRoadInput => ({
  curriculum: curriculum === null ? null : { pieces: [], ...curriculum },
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

describe('the plan with the next step', () => {
  it('core_26.AC2 is the first with a step to take, and none once every plan is done', () => {
    const both = (piecesDone: string[], medals: PlayerRoadInput['medals'] = {}) =>
      nextRoad(playerRoads(input({ pieces: [piece('gentle-tide', '2000-02-20')] as never, plans: [{ plan: 'scales' }] }, { piecesDone: new Set(piecesDone), medals })))?.plan.id;
    expect(both([])).toBe('default');
    expect(both(['gentle-tide'])).toBe('scales');
    expect(both(['gentle-tide', 'fern-path'], { 'half-step': 'gold' })).toBeUndefined();
    expect(nextRoad([])).toBeNull();
  });
});

describe('a trainer on the road (core_16 rule 1)', () => {
  const plan = checkPlan({ schemaVersion: 1, id: 'mix', nodes: [{ id: 'new-music', kind: 'trainer', ref: 'sight', plays: 3 }, { id: 'by-ear', kind: 'trainer', ref: 'ear', plays: 2 }], links: [{ from: 'new-music', to: 'by-ear', kind: 'needs' }] });
  const states = (rounds?: { sight?: number; ear?: number }) =>
    playerRoads(input({ plans: [{ plan: 'mix' }] }, { shipped: new Map([['mix', plan]]), ...(rounds ? { rounds } : {}) }))[0]!.road.nodes.map((n) => n.state);

  it('core_16.AC9 is done once its rounds are played, and the next step is suggested then', () => {
    expect(states()).toEqual(['suggested', 'open']);
    expect(states({ sight: 2 })).toEqual(['suggested', 'open']);
    expect(states({ sight: 3, ear: 1 })).toEqual(['done', 'suggested']);
    expect(states({ sight: 3, ear: 2 })).toEqual(['done', 'done']);
  });

  it('core_16.AC9 a trainer nobody knows, or one with no number of rounds, fails the plan\'s check', () => {
    const one = (node: object) => () => checkPlan({ schemaVersion: 1, id: 'x', nodes: [{ id: 'a', kind: 'trainer', ...node } as never], links: [] });
    expect(one({ ref: 'juggling', plays: 3 })).toThrow(/juggling/);
    expect(one({ ref: 'ear' })).toThrow(/a/);
    expect(one({ ref: 'ear', plays: 3, bars: [1, 2] })).toThrow(/bars/);
  });

  it('core_16.AC9 a trainer asks for no more rounds than a profile always keeps, so a node done stays done', () => {
    const asks = (ref: string, plays: number) => () => checkPlan({ schemaVersion: 1, id: 'x', nodes: [{ id: 'a', kind: 'trainer', ref, plays }], links: [] });
    expect(PLAN_ROUNDS_MAX).toBeLessThanOrEqual(Math.min(TRAINER_SESSIONS_EACH, SIGHT_LOG_LIMIT));
    expect(asks('ear', PLAN_ROUNDS_MAX)).not.toThrow();
    expect(asks('ear', PLAN_ROUNDS_MAX + 1)).toThrow(/rounds: a/);
  });
});

describe('a lesson the teacher grades (core_16 rule 4)', () => {
  const given = (grading: 'medal' | 'teacher', over: Partial<PlayerRoadInput>) =>
    playerRoads(input({ assignments: [{ plan: 'scales', players: ['p1'], grading }] }, over))[0]!.road.nodes[0]!.state;
  const marks = (...passed: string[]) => ({ passed: new Set(passed), topicOf: (l: string) => (l === 'half-step' ? 'D1' : undefined) });

  it('is done by the teacher\'s mark of its topic, not by its medal; one graded by medal is done by its medal alone', () => {
    expect(given('teacher', { medals: { 'half-step': 'gold' }, marks: marks() })).toBe('suggested');
    expect(given('teacher', { marks: marks('D1') })).toBe('done');
    expect(given('medal', { medals: { 'half-step': 'gold' }, marks: marks() })).toBe('done');
    expect(given('medal', { marks: marks('D1') })).toBe('suggested');
  });

  it('keeps its medal when nobody can mark it: a lesson with no topic known', () => {
    expect(given('teacher', { medals: { 'half-step': 'gold' }, marks: { passed: new Set(), topicOf: () => undefined } })).toBe('done');
  });
});

describe('a review node done (ft_1_45 rule 4)', () => {
  const reviewed: Plan = checkPlan({
    schemaVersion: 1, id: 'scales', nodes: [{ id: 'l1', kind: 'lesson', ref: 'half-step' }, { id: 'r1', kind: 'review' }],
    links: [{ from: 'l1', to: 'r1', kind: 'needs' }],
  });
  const state = (cards: PlayerRoadInput['cards']) =>
    playerRoads(input({ plans: [{ plan: 'scales' }] }, { shipped: new Map([['scales', reviewed]]), medals: { 'half-step': 'gold' }, ...(cards ? { cards } : {}) }))[0]!.road.nodes.find((n) => n.id === 'r1')!.state;
  const topicOf = (lesson: string) => (lesson === 'half-step' ? 'D1' : undefined);

  it('ft_1_45.AC1 a review is done once every topic it reviews holds a card and none is due; until then it waits', () => {
    expect(state({ held: new Set(['D1']), due: new Set(), topicOf })).toBe('done');
    expect(state({ held: new Set(['D1']), due: new Set(['D1']), topicOf })).not.toBe('done');
    expect(state({ held: new Set(), due: new Set(), topicOf })).not.toBe('done');
    expect(state(undefined)).not.toBe('done');
  });
});
