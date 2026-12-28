import { describe, expect, it } from 'vitest';
import { findTurns, issueBody, joinRuns, nextState, redEntry, redKinds, toAsk } from './blame.ts';
import type { MainState, Merge, RedTest } from './redOnMain.ts';
import type { RunRecord, TestRecord } from './runLog.ts';

const merges = (n: number): Merge[] => Array.from({ length: n }, (_, i) => ({ sha: `sha${i}`.padEnd(12, '0'), subject: `Work (#${i})` }));
/** Plays the search against known turns: a test is red from the merge with its number on. */
const search = (n: number, turns: Record<string, number>, { most = 20, broken = [] as number[] } = {}) => {
  const list = merges(n);
  let probes = 0;
  const found = findTurns(list, Object.keys(turns), (commit, tests) => {
    probes += 1;
    const at = list.indexOf(commit);
    return broken.includes(at) ? null : new Set(tests.filter((t) => at >= turns[t]!));
  }, most);
  return { probes, found: Object.fromEntries([...found].map(([t, of]) => [t, of.length === 1 ? list.indexOf(of[0]!) : of.map((m) => list.indexOf(m))])) };
};

describe('the merge that turned a browser test red', () => {
  it('is found wherever it is among the merges, in a few probes', () => {
    for (let n = 1; n <= 20; n++) for (let at = 0; at < n; at++) {
      const { found, probes } = search(n, { a: at });
      expect(found).toEqual({ a: at });
      expect(probes).toBeLessThanOrEqual(Math.ceil(Math.log2(n)));
    }
  });

  it('is found for tests turned by different merges in one search', () => {
    const { found, probes } = search(16, { a: 3, b: 3, c: 12 });
    expect(found).toEqual({ a: 3, b: 3, c: 12 });
    expect(probes).toBeLessThanOrEqual(8);
  });

  it('needs no probe when only one merge came in, and names nothing when none did', () => {
    expect(search(1, { a: 0 })).toEqual({ probes: 0, found: { a: 0 } });
    expect(search(0, { a: 0 })).toEqual({ probes: 0, found: { a: [] } });
  });

  it('steps round a commit that does not build, and names both when that one could be it', () => {
    expect(search(8, { a: 6 }, { broken: [3] }).found).toEqual({ a: 6 });
    expect(search(3, { a: 1 }, { broken: [1] }).found).toEqual({ a: [1, 2] });
  });

  it('stops at the most probes and names those still possible', () => {
    expect(search(16, { a: 5 }, { most: 2 })).toEqual({ probes: 2, found: { a: [4, 5, 6, 7] } });
  });
});

const record = (title: string, status: TestRecord['status']): TestRecord => ({ area: 'menu', file: 'tests/e2e/talk.spec.ts', line: 1, title, status, durationMs: 1 });
const run = (tests: TestRecord[], status = 'passed'): RunRecord => ({ startedAt: '2000-01-01T00:00:00Z', status, durationMs: 1, areas: ['menu'], tests });
const red = (title: string, more: Partial<RedTest> = {}): RedTest => ({ area: 'menu', file: 'tests/e2e/talk.spec.ts', title, error: 'Error: no', kind: 'always', ...more });
const NOW = new Date('2000-01-02T00:00:00Z');

describe('the state of main after a full run', () => {
  const before: MainState = { schemaVersion: 1, checked: 'old', checkedAt: '2000-01-01T00:00:00Z', red: [red('a'), red('b')] };

  it('holds the red tests of a whole run alone, and moves on to its commit', () => {
    const joined = joinRuns([run([record('a', 'passed')]), run([record('b', 'failed')], 'failed')], 2);
    expect(joined.failed.map((t) => t.title)).toEqual(['b']);
    expect(nextState(before, joined, [red('b')], 'new', NOW)).toMatchObject({ checked: 'new', red: [{ title: 'b' }] });
  });

  it('keeps the last tested commit and the red tests it did not play when a shard is missing or was cut short', () => {
    for (const joined of [joinRuns([run([record('a', 'passed')])], 2), joinRuns([run([record('a', 'passed')], 'timedout'), run([])], 2)]) {
      expect(joined.whole).toBe(false);
      expect(nextState(before, joined, [], 'new', NOW)).toMatchObject({ checked: 'old', checkedAt: before.checkedAt, red: [{ title: 'b' }] });
    }
  });
});

describe('the issue of a red main', () => {
  const state = (tests: RedTest[]): MainState => ({ schemaVersion: 1, checked: 'abcdef123456', checkedAt: NOW.toISOString(), red: tests });

  it('names each red test with the merge that turned it, and no other', () => {
    const body = issueBody(state([red('a', { since: merges(1)[0]! })]), 'https://run');
    expect(body).toContain('1 browser test is red');
    expect(body).toContain('since Work (#0) (sha00000)');
    expect(body).not.toContain('one of:');
  });

  it('lists under each test the merges it may be when its own was not found', () => {
    const body = issueBody(state([red('a', { kind: 'sometimes', among: merges(3) }), red('b', { among: merges(2) })]), 'https://run');
    expect(body).toContain('one of: Work (#0); Work (#1); Work (#2)\n');
    expect(body).toContain('one of: Work (#0); Work (#1)\n');
  });
});

describe('a red test from one full run to the next', () => {
  const failed = (title: string): TestRecord => ({ area: 'menu', file: 'f', line: 1, title, status: 'failed', durationMs: 1, error: 'new error' });
  const listed = (title: string, kind: RedTest['kind']): RedTest => ({ area: 'menu', file: 'f', title, error: 'old error', kind, among: [{ sha: 'old', subject: 'Old' }] });
  const before = (red: RedTest[]): MainState => ({ schemaVersion: 1, checked: 'old', checkedAt: '2000-01-01T00:00:00Z', red });
  const [first, second] = merges(2) as [Merge, Merge];

  it('is asked again when it was red only now and then or never asked, after the new ones', () => {
    const list = before([listed('steady', 'always'), listed('race', 'sometimes'), listed('left out', 'not asked')]);
    const titles = (most: number): string[] => toAsk(['steady', 'race', 'left out', 'new'].map(failed), list, most).map((t) => t.title);
    expect(titles(8)).toEqual(['new', 'race', 'left out']);
    expect(titles(2)).toEqual(['new', 'race']);
    expect(toAsk([failed('a')], null, 8)).toHaveLength(1);
  });

  it('is steadily red only when every replay failed, and unknown when none was played', () => {
    const [a, b, c] = ['a', 'b', 'c'].map(failed) as [TestRecord, TestRecord, TestRecord];
    const kindOf = redKinds([a, b], [failed('a'), failed('a'), failed('b'), { ...failed('b'), status: 'passed' }]);
    expect([a, b, c].map(kindOf)).toEqual(['always', 'sometimes', 'not asked']);
    const unplayed = redKinds([a], null);
    expect(unplayed(a)).toBe('not asked');
    expect(redEntry(a, unplayed(a), listed('a', 'sometimes'), undefined, [first])).toEqual(listed('a', 'sometimes'));
    expect(redEntry(a, unplayed(a), undefined, undefined, [first])).toMatchObject({ kind: 'not asked', among: [first] });
  });

  it('names the merge found for a new one, or all it can still be', () => {
    expect(redEntry(failed('a'), 'always', undefined, [first], [first, second])).toEqual({ area: 'menu', file: 'f', title: 'a', error: 'new error', kind: 'always', since: first });
    expect(redEntry(failed('a'), 'always', undefined, [first, second], [first, second])).toMatchObject({ among: [first, second] });
    expect(redEntry(failed('a'), 'sometimes', undefined, undefined, [first])).toMatchObject({ kind: 'sometimes', among: [first] });
  });

  it('is a new fault when it was red now and then and is steadily red now', () => {
    expect(redEntry(failed('a'), 'always', listed('a', 'sometimes'), [second], [first, second])).toMatchObject({ kind: 'always', since: second, error: 'new error' });
  });

  it('keeps its entry otherwise, and one never asked keeps the merges it may come from', () => {
    for (const kind of ['always', 'sometimes'] as const) expect(redEntry(failed('a'), kind === 'always' ? 'not asked' : 'sometimes', listed('a', kind), undefined, [first])).toEqual(listed('a', kind));
    expect(redEntry(failed('a'), 'always', listed('a', 'not asked'), undefined, [first])).toEqual(listed('a', 'always'));
  });
});
