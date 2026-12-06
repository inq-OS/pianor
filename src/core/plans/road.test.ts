// Covers core_16.AC2, core_16.AC3, core_16.AC4.
import { describe, expect, expectTypeOf, it } from 'vitest';
import { checkPlan, type Plan, type PlanNode } from './plan.ts';
import { ROAD_STATES, road, type RoadProgress, type RoadState } from './road.ts';

const lesson = (id: string, group?: string): PlanNode => ({ id, kind: 'lesson', ref: id, ...(group ? { group } : {}) });
const needs = (from: string, to: string) => ({ from, to, kind: 'needs' as const });
const plan = (nodes: readonly PlanNode[], links: Plan['links']): Plan => checkPlan({ schemaVersion: 1, id: 'fixture', nodes, links });
const states = (p: Plan, progress: RoadProgress = {}) => Object.fromEntries(road(p, progress).nodes.map((n) => [n.id, n.state]));

/** A chain a → b → c, a milestone after c, and a loose piece. */
const chain = plan(
  [lesson('a'), lesson('b'), lesson('c'), { id: 'flag', kind: 'milestone', prize: 'lantern' }, { id: 'tune', kind: 'piece', ref: 'fern-path' }],
  [needs('a', 'b'), needs('b', 'c'), needs('c', 'flag')],
);

/** Two stages, each with a lesson, a piece, a test and a review, and a milestone ending the second. */
const stages = plan(
  [
    { id: 's1', kind: 'group' },
    { id: 's2', kind: 'group' },
    lesson('l1', 's1'),
    { id: 'p1', kind: 'piece', ref: 'fern-path', group: 's1' },
    { id: 't1', kind: 'test', ref: 'steps-test', group: 's1' },
    { id: 'r1', kind: 'review', group: 's1' },
    lesson('l2', 's2'),
    { id: 'p2', kind: 'piece', ref: 'gentle-tide', group: 's2' },
    { id: 'm2', kind: 'milestone', group: 's2' },
  ],
  [needs('l1', 'p1'), needs('p1', 't1'), needs('s1', 's2'), needs('l2', 'm2'), needs('p2', 'm2')],
);

describe('the road (core_16 rule 5)', () => {
  it('core_16.AC4 marks each node done, ready, suggested or open from the plan and the medals', () => {
    expect(states(chain)).toEqual({ a: 'suggested', b: 'open', c: 'open', flag: 'open', tune: 'ready' });
    expect(states(chain, { medals: { a: 'bronze' } })).toEqual({ a: 'done', b: 'suggested', c: 'open', flag: 'open', tune: 'ready' });
    expect(states(chain, { medals: { a: 'gold', b: 'silver', c: 'bronze' }, done: new Set(['tune']) })).toEqual({ a: 'done', b: 'done', c: 'done', flag: 'done', tune: 'done' });
    expect(road(chain, { medals: { a: 'gold', b: 'silver', c: 'bronze' }, done: new Set(['tune']) }).suggested).toBeNull();
  });

  it('core_16.AC4 done by kind: a lesson by its medal, a piece, test or review by the caller, a milestone and a group by their needs and nodes', () => {
    // a piece, test or review in `done` counts; a lesson in `done` does not (its medal decides)
    expect(states(stages, { done: new Set(['l1', 'p1', 't1', 'r1']) })).toMatchObject({ l1: 'suggested', p1: 'ahead', t1: 'ahead', r1: 'done', s1: 'ready' });
    const first = { medals: { l1: 'gold' }, done: new Set(['p1', 't1', 'r1']) };
    expect(states(stages, first)).toMatchObject({ s1: 'done', l1: 'done', p1: 'done', t1: 'done', r1: 'done', l2: 'suggested', p2: 'ready', m2: 'open', s2: 'ready' });
    const all = { medals: { l1: 'gold', l2: 'bronze' }, done: new Set(['p1', 't1', 'r1', 'p2']) };
    expect(states(stages, all)).toMatchObject({ m2: 'done', s2: 'done' });
  });

  it('core_16.AC4 suggests the ready node in the lowest group, then the earliest due day, then the plan\'s order', () => {
    // nothing done: the first stage's ready nodes come before the second's, whose nodes inherit its need of the first
    expect(road(stages).suggested).toBe('l1');
    expect(states(stages)).toMatchObject({ l1: 'suggested', r1: 'ready', l2: 'open', p2: 'open' });
    // the earliest due day wins in a group
    expect(road(stages, { due: { r1: '2000-03-02', l1: '2000-03-09' }, today: '2000-03-01' }).suggested).toBe('r1');
    // a due day never lifts a node of a higher group over a ready one of a lower group
    expect(road(stages, { due: { l2: '2000-01-01' }, today: '2000-03-01' }).suggested).toBe('l1');
    // no due days: the plan's order
    const loose = plan([lesson('x'), lesson('y'), { id: 'g', kind: 'group' }, lesson('z', 'g')], []);
    expect(road(loose).suggested).toBe('z');
    expect(road(loose, { medals: { z: 'gold' } }).suggested).toBe('x');
  });

  it('core_16.AC4 marks a node due once its due day is reached, until it is done', () => {
    const progress = { due: { r1: '2000-03-01', l2: '2000-03-05', p1: '2000-03-01' }, today: '2000-03-01' };
    // r1 is due and ready: the earliest due day makes it the suggested one; p1 is due before its needs are done
    expect(states(stages, progress)).toMatchObject({ l1: 'ready', r1: 'suggested', p1: 'due', l2: 'open' });
    expect(states(stages, { ...progress, today: '2000-03-05' })).toMatchObject({ l2: 'due' });
    expect(states(stages, { ...progress, done: new Set(['r1']) })).toMatchObject({ r1: 'done', l1: 'suggested' });
    // no today, nothing due; the due days still break the tie
    expect(states(stages, { due: progress.due })).toMatchObject({ r1: 'suggested', l1: 'ready', p1: 'open' });
  });
});

describe('the soft gate (core_16 rule 3)', () => {
  it('core_16.AC3 a node done before its needs keeps its medal, shows ahead, and counts once its needs are done', () => {
    const medals = { c: 'gold' } as const;
    const before = road(chain, { medals });
    expect(before.nodes.find((n) => n.id === 'c')?.state).toBe('ahead');
    expect(before.nodes.find((n) => n.id === 'flag')?.state).toBe('open');
    expect(medals).toEqual({ c: 'gold' });
    // the needs done later: c counts with the medal it kept, and so does the milestone after it
    expect(states(chain, { medals: { ...medals, a: 'bronze' } })).toMatchObject({ b: 'suggested', c: 'ahead', flag: 'open' });
    expect(states(chain, { medals: { ...medals, a: 'bronze', b: 'bronze' } })).toMatchObject({ c: 'done', flag: 'done' });
  });

  it('core_16.AC3 ahead runs down the chain: a node after one that is ahead is ahead too, never done', () => {
    expect(states(chain, { medals: { b: 'gold', c: 'gold' } })).toMatchObject({ a: 'suggested', b: 'ahead', c: 'ahead', flag: 'open' });
  });
});

describe('nothing is locked (core_16 rule 3, d305)', () => {
  it('core_16.AC2 every node of a plan has one of the six states, at every point of the road', () => {
    const nodes = stages.nodes.filter((n) => n.kind !== 'group' && n.kind !== 'milestone');
    for (let mask = 0; mask < 1 << nodes.length; mask++) {
      const doneNodes = nodes.filter((_, i) => mask & (1 << i));
      const medals = Object.fromEntries(doneNodes.filter((n) => n.kind === 'lesson').map((n) => [n.ref, 'bronze']));
      const r = road(stages, { medals, done: new Set(doneNodes.map((n) => n.id)), due: { r1: '2000-01-01' }, today: '2000-02-01' });
      expect(r.nodes.map((n) => n.id)).toEqual(stages.nodes.map((n) => n.id));
      for (const n of r.nodes) expect(ROAD_STATES).toContain(n.state);
      if (r.suggested !== null) expect(r.nodes.find((n) => n.id === r.suggested)?.state).toBe('suggested');
    }
    expect(ROAD_STATES).toEqual(['done', 'ready', 'suggested', 'due', 'ahead', 'open']);
    expectTypeOf<'locked'>().not.toExtend<RoadState>();
  });
});

describe('tests on links and as nodes (core_16 rules 2 and 4, slice 3)', () => {
  const tested = plan(
    [lesson('a'), lesson('b'), { id: 'quiz', kind: 'test', ref: 'steps-test' }, { id: 'flag', kind: 'milestone', prize: 'lantern' }],
    [{ from: 'a', to: 'b', kind: 'needs', test: 'steps-test' }, needs('b', 'quiz'), needs('quiz', 'flag')],
  );

  it('core_16.AC5 the node after a link with a test is suggested only once the test is passed; until then the test is the step suggested', () => {
    const before = road(tested, { medals: { a: 'gold' } });
    expect(before.suggested).toBeNull();
    expect(before.suggestedTest).toEqual({ from: 'a', to: 'b', test: 'steps-test', state: 'suggested' });
    expect(before.tests).toEqual([before.suggestedTest]);
    expect(states(tested, { medals: { a: 'gold' } })).toMatchObject({ a: 'done', b: 'open', quiz: 'open' });
    const after = road(tested, { medals: { a: 'gold' }, tests: new Set(['steps-test']) });
    expect(after.suggested).toBe('b');
    expect(after.suggestedTest).toBeNull();
    expect(after.tests).toEqual([{ from: 'a', to: 'b', test: 'steps-test', state: 'passed' }]);
  });

  it('core_16.AC5 a link\'s test waits for the node before it, and a test passed first still needs that node', () => {
    expect(road(tested).tests[0]?.state).toBe('open');
    expect(road(tested).suggested).toBe('a');
    // passed before a is done: b still waits for a, and the test node of the same spec is ahead of its needs
    expect(states(tested, { tests: new Set(['steps-test']) })).toMatchObject({ a: 'suggested', b: 'open', quiz: 'ahead' });
  });

  it('core_16.AC3 a node done before its link\'s test is passed is ahead, and counts once the test is passed', () => {
    expect(states(tested, { medals: { a: 'gold', b: 'gold' } })).toMatchObject({ b: 'ahead' });
    expect(states(tested, { medals: { a: 'gold', b: 'gold' }, tests: new Set(['steps-test']) })).toMatchObject({ b: 'done', quiz: 'done', flag: 'done' });
  });

  it('core_16.AC5 a test node is done once its test is passed, and a milestone when what it needs is done', () => {
    const other = plan(
      [lesson('a'), { id: 'quiz', kind: 'test', ref: 'scale-test' }, { id: 'flag', kind: 'milestone' }],
      [needs('a', 'quiz'), needs('quiz', 'flag')],
    );
    expect(states(other, { medals: { a: 'gold' } })).toMatchObject({ quiz: 'suggested', flag: 'open' });
    expect(states(other, { medals: { a: 'gold' }, tests: new Set(['scale-test']) })).toMatchObject({ quiz: 'done', flag: 'done' });
    // the caller may still name a test node done by its id
    expect(states(other, { medals: { a: 'gold' }, done: new Set(['quiz']) })).toMatchObject({ quiz: 'done', flag: 'done' });
  });

  it('core_16.AC5 a group\'s link test holds for every node in it, and a ready node of the group before comes first', () => {
    const years = plan(
      [{ id: 'y1', kind: 'group' }, { id: 'y2', kind: 'group' }, lesson('a', 'y1'), lesson('loose', 'y1'), lesson('b', 'y2')],
      [{ from: 'y1', to: 'y2', kind: 'needs', test: 'year-test' }],
    );
    const halfway = road(years, { medals: { a: 'gold' } });
    expect(halfway.suggested).toBe('loose');
    expect(halfway.tests[0]?.state).toBe('open');
    const yearDone = road(years, { medals: { a: 'gold', loose: 'gold' } });
    expect(yearDone.suggestedTest?.test).toBe('year-test');
    expect(yearDone.nodes.find((n) => n.id === 'b')?.state).toBe('open');
    expect(road(years, { medals: { a: 'gold', loose: 'gold' }, tests: new Set(['year-test']) }).suggested).toBe('b');
  });

  it('core_16.AC5 a link\'s ready test stands just before the node it leads to: a ready node earlier in the plan comes first', () => {
    const two = plan([lesson('a'), lesson('x'), lesson('b')], [{ from: 'a', to: 'b', kind: 'needs', test: 'steps-test' }]);
    expect(road(two, { medals: { a: 'gold' } }).suggested).toBe('x');
    expect(road(two, { medals: { a: 'gold', x: 'gold' } }).suggestedTest?.to).toBe('b');
  });

  it('core_16.AC5 a test on a suggests link holds nothing back', () => {
    const soft = plan([lesson('a'), lesson('b')], [{ from: 'a', to: 'b', kind: 'suggests', test: 'steps-test' }]);
    expect(road(soft, { medals: { a: 'gold' } }).suggested).toBe('b');
    expect(road(soft).tests).toEqual([]);
  });
});
