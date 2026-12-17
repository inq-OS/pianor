import { describe, expect, it } from 'vitest';
import { analyseOverlap, type TestHits } from './overlap.ts';

const t = (name: string, hits: string[], assertions = 1, file = 'a.test.ts'): TestHits => ({ file, name, assertions, hits });

describe('what each test runs, held against the others (docs/testing.md section 12)', () => {
  const tests = [
    t('adds', ['m.ts:s1', 'm.ts:s2']),
    t('adds again', ['m.ts:s2', 'm.ts:s1']),
    t('adds and carries', ['m.ts:s1', 'm.ts:s2', 'm.ts:b0.1']),
    t('subtracts', ['m.ts:s3']),
    t('reads a file', [], 2, 'content.test.ts'),
    t('runs without a check', ['m.ts:s4'], 0),
  ];
  const result = analyseOverlap(tests);

  it('counts the tests and the different lines and branches they run', () => {
    expect(result.tests).toBe(6);
    expect(result.distinctHits).toBe(5);
  });

  it('finds the twins: tests that run exactly the same lines and branches, in any order', () => {
    expect(result.twinGroups.map((g) => g.map((x) => x.name))).toEqual([['adds', 'adds again']]);
  });

  it('finds a test whose lines and branches are a strict part of one other test', () => {
    expect(result.subsumed.map((s) => [s.test.name, s.by.name])).toEqual([['adds', 'adds and carries'], ['adds again', 'adds and carries']]);
  });

  it('counts the tests that run something no other test runs', () => {
    expect(result.unique.map((x) => x.name).sort()).toEqual(['adds and carries', 'runs without a check', 'subtracts']);
  });

  it('finds the smallest set it can that runs everything the whole suite runs', () => {
    expect(result.minimalSet.map((x) => x.name).sort()).toEqual(['adds and carries', 'runs without a check', 'subtracts']);
  });

  it('lists the tests that run no measured code and those that check nothing', () => {
    expect(result.noCode.map((x) => x.name)).toEqual(['reads a file']);
    expect(result.noExpect.map((x) => x.name)).toEqual(['runs without a check']);
  });

  it('handles an empty run', () => {
    expect(analyseOverlap([])).toMatchObject({ tests: 0, distinctHits: 0, twinGroups: [], minimalSet: [] });
  });
});
