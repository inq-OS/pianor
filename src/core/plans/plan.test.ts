// Covers core_16.AC1.
import { describe, expect, it } from 'vitest';
import { checkPlan, loadPlan, loadTestSpec, loadTestSpecs, TEST_PASS_SHARE, type Plan } from './plan.ts';

const lesson = (id: string, group?: string) => ({ id, kind: 'lesson' as const, ref: id, ...(group ? { group } : {}) });
const needs = (from: string, to: string) => ({ from, to, kind: 'needs' as const });
const suggests = (from: string, to: string) => ({ from, to, kind: 'suggests' as const });
const plan = (nodes: Plan['nodes'], links: Plan['links']): Plan => ({ schemaVersion: 1, id: 'fixture', nodes, links });

describe('the plan format (core_16 rules 1 and 2)', () => {
  it('core_16.AC1 reads a plan of every node kind, with links and a test on a link', () => {
    const json = {
      schemaVersion: 1,
      id: 'year-one',
      template: 'base-course',
      nodes: [
        { id: 'year-1', kind: 'group', title: 'Year 1' },
        { id: 'steps', kind: 'lesson', ref: 'half-step', variant: 'child', group: 'year-1', x: 1, y: 2 },
        { id: 'tune', kind: 'piece', ref: 'fern-path', group: 'year-1' },
        { id: 'quiz', kind: 'test', ref: 'steps-test', group: 'year-1' },
        { id: 'again', kind: 'review', group: 'year-1' },
        { id: 'flag', kind: 'milestone', prize: 'lantern', group: 'year-1' },
      ],
      links: [
        { from: 'steps', to: 'tune', kind: 'needs', test: 'steps-test' },
        { from: 'tune', to: 'quiz', kind: 'needs' },
        { from: 'quiz', to: 'flag', kind: 'needs' },
        { from: 'again', to: 'flag', kind: 'suggests' },
      ],
    };
    const loaded = loadPlan(json, { lessons: new Set(['half-step']), pieces: new Set(['fern-path']), tests: new Set(['steps-test']) });
    expect(loaded.nodes.map((n) => n.kind)).toEqual(['group', 'lesson', 'piece', 'test', 'review', 'milestone']);
    expect(loaded.links[0]).toEqual({ from: 'steps', to: 'tune', kind: 'needs', test: 'steps-test' });
  });

  it('core_16.AC1 a plan has schemaVersion 1 and no field it does not know', () => {
    expect(() => loadPlan({ schemaVersion: 2, id: 'p', nodes: [], links: [] })).toThrow();
    expect(() => loadPlan({ schemaVersion: 1, id: 'p', nodes: [{ id: 'a', kind: 'lesson', ref: 'a', locked: true }], links: [] })).toThrow();
    expect(() => loadPlan({ schemaVersion: 1, id: 'p', nodes: [{ id: 'a', kind: 'chapter' }], links: [] })).toThrow();
    expect(() => loadPlan({ schemaVersion: 1, id: 'p', nodes: [{ id: 'a', kind: 'lesson', ref: 'a' }], links: [{ from: 'a', to: 'a', kind: 'before' }] })).toThrow();
  });

  it('core_16.AC1 a loop of needs links fails with the nodes of the loop named', () => {
    const looped = plan([lesson('a'), lesson('b'), lesson('c'), lesson('d')], [needs('a', 'b'), needs('b', 'c'), needs('c', 'a'), needs('c', 'd')]);
    expect(() => checkPlan(looped)).toThrow(/a loop of needs: (a → c → b → a|b → a → c → b|c → b → a → c)/);
    expect(() => checkPlan(plan([lesson('a')], [needs('a', 'a')]))).toThrow('a loop of needs: a → a');
  });

  it('core_16.AC1 a loop of suggests links is allowed', () => {
    const p = plan([lesson('a'), lesson('b'), lesson('c')], [suggests('a', 'b'), suggests('b', 'c'), suggests('c', 'a'), needs('a', 'c')]);
    expect(checkPlan(p)).toBe(p);
  });

  it('core_16.AC1 a link, a group or a node id that is unknown or twice fails with the ids named', () => {
    expect(() => checkPlan(plan([lesson('a')], [needs('a', 'ghost'), suggests('phantom', 'a')]))).toThrow('unknown nodes: ghost, phantom');
    expect(() => checkPlan(plan([lesson('a', 'stage-9')], []))).toThrow('unknown nodes: stage-9');
    expect(() => checkPlan(plan([lesson('a'), lesson('b', 'a')], []))).toThrow('the node a holds b but is not a group');
    expect(() => checkPlan(plan([lesson('a'), lesson('a')], []))).toThrow('nodes named twice: a');
  });

  it('core_16.AC1 every lesson, piece and test ref must be known when the caller knows them', () => {
    const p = plan(
      [lesson('half-step'), { id: 'n2', kind: 'lesson', ref: 'gone' }, { id: 'p', kind: 'piece', ref: 'lost-tune' }, { id: 't', kind: 'test', ref: 'no-test' }],
      [{ from: 'half-step', to: 'p', kind: 'needs', test: 'no-link-test' }],
    );
    expect(() => checkPlan(p, { lessons: new Set(['half-step']) })).toThrow('unknown lessons: gone');
    expect(() => checkPlan(p, { pieces: new Set() })).toThrow('unknown pieces: lost-tune');
    expect(() => checkPlan(p, { tests: new Set() })).toThrow('unknown tests: no-test, no-link-test');
    // a lesson, a piece and a test name what they are
    expect(() => checkPlan(plan([{ id: 'x', kind: 'lesson' }], []))).toThrow('nodes with no ref: x');
  });

  it('core_16.AC1 groups hold no loop, and a group that needs what it holds is a loop of needs', () => {
    const nested = plan([{ id: 'g1', kind: 'group', group: 'g2' }, { id: 'g2', kind: 'group', group: 'g1' }], []);
    expect(() => checkPlan(nested)).toThrow(/a loop of groups: g1 → g2 → g1/);
    const selfNeed = plan([{ id: 'g', kind: 'group' }, lesson('a', 'g')], [needs('a', 'g')]);
    expect(() => checkPlan(selfNeed)).toThrow(/a loop of needs/);
    // a group that needs another is fine; its nodes inherit the need
    const years = plan([{ id: 'y1', kind: 'group' }, { id: 'y2', kind: 'group' }, lesson('a', 'y1'), lesson('b', 'y2')], [needs('y1', 'y2')]);
    expect(checkPlan(years)).toBe(years);
    // a node of the first year that needs one of the second, which inherits the first year's need: a loop
    const crossed = plan([{ id: 'y1', kind: 'group' }, { id: 'y2', kind: 'group' }, lesson('a', 'y1'), lesson('b', 'y2')], [needs('y1', 'y2'), needs('b', 'a')]);
    expect(() => checkPlan(crossed)).toThrow(/a loop of needs/);
  });
});

describe('milestones and prizes (core_16 rules 1 and 4, slice 3)', () => {
  it('core_16.AC1 only a milestone holds a prize, and a prize names an item the caller knows', () => {
    const flag = { id: 'flag', kind: 'milestone' as const, prize: 'lantern' };
    const p = plan([lesson('a'), flag], [needs('a', 'flag')]);
    expect(checkPlan(p, { prizes: new Set(['lantern']) })).toBe(p);
    expect(() => checkPlan(p, { prizes: new Set(['acorn']) })).toThrow('unknown prizes: lantern');
    expect(() => checkPlan(plan([{ ...lesson('a'), prize: 'lantern' }], []))).toThrow('a prize on a node that is not a milestone: a');
  });

  it('core_16.AC1 a milestone that needs nothing fails, since its prize would come with nothing played; a group\'s needs count', () => {
    expect(() => checkPlan(plan([lesson('a'), { id: 'flag', kind: 'milestone', prize: 'lantern' }], []))).toThrow('milestones that need nothing: flag');
    const inherited = plan([{ id: 'y1', kind: 'group' }, { id: 'y2', kind: 'group' }, lesson('a', 'y1'), { id: 'flag', kind: 'milestone', group: 'y2' }], [needs('y1', 'y2')]);
    expect(checkPlan(inherited)).toBe(inherited);
  });
});

describe('the test spec (core_16 rule 1)', () => {
  it('core_16.AC1 a test draws items from topics, or is written, and passes at a share of 90 percent unless it says', () => {
    expect(loadTestSpec({ id: 'steps-test', topics: ['D1', 'D2'], items: 8, generated: true })).toEqual({ id: 'steps-test', topics: ['D1', 'D2'], items: 8, generated: true });
    expect(TEST_PASS_SHARE).toBe(0.9);
    expect(() => loadTestSpec({ id: 't', topics: ['D1'], items: 0 })).toThrow();
    expect(() => loadTestSpec({ id: 't', topics: ['D1'], items: 4, pass: 1.5 })).toThrow();
    expect(() => loadTestSpec({ id: 't', topics: ['ZZ'], items: 4 }, new Set(['D1']))).toThrow('test t: unknown topics: ZZ');
  });
});

describe('the shipped test specs (content/curricula/tests.json)', () => {
  it('core_16.AC5 a file of specs loads each, checked against the topics, each id once', () => {
    const file = { schemaVersion: 1, tests: [{ id: 'a', topics: ['D1'], items: 4 }, { id: 'b', topics: ['D2'], items: 2, pass: 0.5 }] };
    expect(loadTestSpecs(file, new Set(['D1', 'D2'])).map((t) => t.id)).toEqual(['a', 'b']);
    expect(() => loadTestSpecs(file, new Set(['D1']))).toThrow(/b: unknown topics: D2/);
    expect(() => loadTestSpecs({ schemaVersion: 1, tests: [file.tests[0], file.tests[0]] })).toThrow(/a.*twice/);
    expect(() => loadTestSpecs({ schemaVersion: 2, tests: [] })).toThrow();
  });
});
