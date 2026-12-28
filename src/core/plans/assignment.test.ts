// Covers core_16.AC2, core_16.AC4, core_16.AC6.
import { describe, expect, it } from 'vitest';
import type { Curriculum } from '../curriculum/curriculum';
import {
  DEFAULT_PLAN_ID, assignedNodes, assignmentSchema, assignsTo, defaultPlan, dueDays, piecesDone, roadPlanIds, type Assignment,
} from './assignment.ts';
import { checkPlan, type Plan, type PlanNode } from './plan.ts';
import { road } from './road.ts';

const lesson = (id: string, group?: string): PlanNode => ({ id, kind: 'lesson', ref: id, ...(group ? { group } : {}) });
const needs = (from: string, to: string) => ({ from, to, kind: 'needs' as const });

/** A teacher's plan: two stages, a lesson and a test in the first, two lessons in the second. */
const steps: Plan = checkPlan({
  schemaVersion: 1,
  id: 'steps',
  nodes: [{ id: 's1', kind: 'group' }, { id: 's2', kind: 'group' }, lesson('l1', 's1'), { id: 't1', kind: 'test', ref: 'steps-test', group: 's1' }, lesson('l2', 's2'), lesson('l3', 's2')],
  links: [needs('l1', 't1'), needs('s1', 's2'), needs('l2', 'l3')],
});
const plans = new Map([[steps.id, steps]]);
const mia = { id: 'p-1' };

const curriculum = (assignments: readonly Assignment[] = [], pieces: Curriculum['pieces'] = []): Curriculum => ({
  base: 85, calendar: [], pieces, ...(assignments.length > 0 ? { assignments } : {}),
});
const ids = (c: Curriculum, today: string, who = mia) => assignedNodes(c, plans, who, today).map((n) => n.node);

describe('the default plan: the teacher\'s pieces read as piece nodes (core_16 rule 8)', () => {
  it('core_16.AC6 a curriculum with no plans reads its pieces as the piece nodes of the default plan, by deadline then priority', () => {
    const plan = defaultPlan(curriculum([], [
      { piece: 'late-tune', deadline: '1998-12-20', priority: 9 },
      { piece: 'low-tune', deadline: '1998-12-05', priority: 2 },
      { piece: 'high-tune', deadline: '1998-12-05', priority: 8 },
      { piece: 'low-tune', deadline: '1998-12-30', priority: 1 },
    ]));
    expect(plan.id).toBe(DEFAULT_PLAN_ID);
    expect(plan.nodes).toEqual([
      { id: 'high-tune', kind: 'piece', ref: 'high-tune' },
      { id: 'low-tune', kind: 'piece', ref: 'low-tune' },
      { id: 'late-tune', kind: 'piece', ref: 'late-tune' },
    ]);
    expect(plan.links).toEqual([]);
    expect(checkPlan(plan, { pieces: new Set(['high-tune', 'low-tune', 'late-tune']) })).toBe(plan);
    expect(defaultPlan(curriculum()).nodes).toEqual([]);
  });

  it('core_16.AC4 the road takes a piece as done once it is retained, and its deadline as its due day', () => {
    const c = curriculum([], [{ piece: 'a', deadline: '1998-12-01', priority: 5 }, { piece: 'b', deadline: '1998-12-10', priority: 5 }]);
    const plan = defaultPlan(c);
    const done = piecesDone([{ piece: 'a', retained: true }, { piece: 'b', retained: false }]);
    expect([...done]).toEqual(['a']);
    expect(dueDays(plan, c, mia, '1998-11-20')).toEqual({ a: '1998-12-01', b: '1998-12-10' });
    const r = road(plan, { done, due: dueDays(plan, c, mia, '1998-12-10'), today: '1998-12-10' });
    expect(r.nodes.map((n) => [n.id, n.state])).toEqual([['a', 'done'], ['b', 'suggested']]);
  });
});

describe('assignments (core_16 rule 6)', () => {
  it('the contract\'s fields, each checked: a priority 1 to 10, a grading of four, days as YYYY-MM-DD, players or a group', () => {
    const full = { plan: 'steps', node: 'l1', players: ['p-1'], group: 'tuesday', opens: '1998-11-02', due: '1998-11-09', priority: 7, grading: 'medal' };
    expect(assignmentSchema.parse(full)).toEqual(full);
    expect(assignmentSchema.parse({ plan: 'steps', players: [], group: 'tuesday' })).toEqual({ plan: 'steps', players: [], group: 'tuesday' });
    for (const wrong of [{ priority: 0 }, { priority: 11 }, { grading: 'stars' }, { due: '9.11.1998' }, { players: [] }, { plan: '' }]) {
      expect(assignmentSchema.safeParse({ plan: 'steps', players: ['p-1'], ...wrong }).success, JSON.stringify(wrong)).toBe(false);
    }
  });

  it('an assignment is the player\'s when it names them or a group they are in', () => {
    const toGroup: Assignment = { plan: 'steps', players: [], group: 'tuesday' };
    expect(assignsTo({ plan: 'steps', players: ['p-1'] }, mia)).toBe(true);
    expect(assignsTo({ plan: 'steps', players: ['p-2'] }, mia)).toBe(false);
    expect(assignsTo(toGroup, mia)).toBe(false);
    expect(assignsTo(toGroup, { id: 'p-1', groups: ['tuesday'] })).toBe(true);
  });

  it('core_16.AC4 an assignment counts from the day it opens: before that it is not on the road, nor its due day', () => {
    const c = curriculum([{ plan: 'steps', node: 'l2', players: ['p-1'], opens: '1998-11-10', due: '1998-11-12' }]);
    expect(ids(c, '1998-11-09')).toEqual([]);
    expect(dueDays(steps, c, mia, '1998-11-09')).toEqual({});
    expect(ids(c, '1998-11-10')).toEqual(['l2']);
    expect(dueDays(steps, c, mia, '1998-11-10')).toEqual({ l2: '1998-11-12' });
    expect(ids(c, '1998-11-10', { id: 'p-2' })).toEqual([]);
  });

  it('core_16.AC4 a whole plan gives every node, a group the nodes it holds; a node given twice keeps its earliest due day and highest priority', () => {
    const whole = curriculum([{ plan: 'steps', players: ['p-1'], due: '1998-11-30' }]);
    expect(ids(whole, '1998-11-01')).toEqual(['s1', 's2', 'l1', 't1', 'l2', 'l3']);
    expect(assignedNodes(whole, plans, mia, '1998-11-01').every((n) => n.wholePlan)).toBe(true);
    const group = curriculum([{ plan: 'steps', node: 's2', players: ['p-1'], due: '1998-11-20', priority: 3 }]);
    expect(ids(group, '1998-11-01')).toEqual(['s2', 'l2', 'l3']);
    const twice = curriculum([
      { plan: 'steps', players: ['p-1'], due: '1998-11-30', priority: 2 },
      { plan: 'steps', node: 'l3', players: ['p-1'], due: '1998-11-15', priority: 9, grading: 'teacher' },
    ]);
    const l3 = assignedNodes(twice, plans, mia, '1998-11-01').find((n) => n.node === 'l3');
    expect(l3).toEqual({ plan: 'steps', node: 'l3', kind: 'lesson', ref: 'l3', wholePlan: false, due: '1998-11-15', priority: 9, grading: 'teacher' });
    // ordered by due day, then the higher priority; the named node first
    expect(ids(twice, '1998-11-01')[0]).toBe('l3');
  });

  it('core_16.AC4 an assignment of a plan or node the game does not know is passed over, never an error', () => {
    const c = curriculum([{ plan: 'gone', players: ['p-1'] }, { plan: 'steps', node: 'gone', players: ['p-1'] }, { plan: 'steps', node: 'l1', players: ['p-1'] }]);
    expect(ids(c, '1998-11-01')).toEqual(['l1']);
  });

  it('core_16.AC4 the road marks an assigned node due on its due day and orders the suggestion by it; nothing is locked', () => {
    const c = curriculum([
      { plan: 'steps', node: 'l3', players: ['p-1'], due: '1998-11-05' },
      { plan: 'steps', node: 't1', players: ['p-1'], due: '1998-11-08' },
    ]);
    const at = (today: string, medals: Record<string, string> = {}) =>
      Object.fromEntries(road(steps, { medals, due: dueDays(steps, c, mia, today), today }).nodes.map((n) => [n.id, n.state]));
    expect(at('1998-11-04')).toMatchObject({ l1: 'suggested', t1: 'open', l3: 'open' });
    // l3's due day reached before its needs are done: due, and still openable (a medal shows it ahead, never refused)
    expect(at('1998-11-05')).toMatchObject({ l1: 'suggested', l3: 'due' });
    expect(at('1998-11-05', { l3: 'gold' })).toMatchObject({ l3: 'ahead' });
    // l1 done: t1 is ready, and its due day reached makes it the suggestion
    expect(road(steps, { medals: { l1: 'gold' }, due: dueDays(steps, c, mia, '1998-11-08'), today: '1998-11-08' }).suggested).toBe('t1');
  });

  it('core_16.AC4 the default plan\'s due day is the earlier of the piece\'s deadline and an assignment of its node', () => {
    const c = curriculum([{ plan: DEFAULT_PLAN_ID, node: 'a', players: ['p-1'], due: '1998-11-25' }], [{ piece: 'a', deadline: '1998-12-01', priority: 5 }]);
    expect(dueDays(defaultPlan(c), c, mia, '1998-11-01')).toEqual({ a: '1998-11-25' });
  });

  it('the plans on the player\'s road: the default plan, then the plans the curriculum lists, then those of an opened assignment', () => {
    const c: Curriculum = {
      ...curriculum([{ plan: 'steps', players: ['p-1'], opens: '1998-11-10' }, { plan: 'other', players: ['p-2'] }]),
      plans: [{ plan: 'lesson-book' }],
    };
    expect(roadPlanIds(c, mia, '1998-11-01')).toEqual([DEFAULT_PLAN_ID, 'lesson-book']);
    expect(roadPlanIds(c, mia, '1998-11-10')).toEqual([DEFAULT_PLAN_ID, 'lesson-book', 'steps']);
  });

  it('a plan of the teacher\'s own given with an opening day is on the road from that day, one kept without an assignment at once', () => {
    const own = { plans: [{ plan: 'my-plan', own: { ...steps, id: 'my-plan' } }], assignments: [{ plan: 'my-plan', players: ['p-1'], opens: '1998-11-10' }] };
    expect(roadPlanIds(own, mia, '1998-11-09')).toEqual([DEFAULT_PLAN_ID]);
    expect(roadPlanIds(own, mia, '1998-11-10')).toEqual([DEFAULT_PLAN_ID, 'my-plan']);
    expect(roadPlanIds({ plans: own.plans }, mia, '1998-11-09')).toEqual([DEFAULT_PLAN_ID, 'my-plan']);
  });
});
