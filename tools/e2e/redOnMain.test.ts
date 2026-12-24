import { describe, expect, it } from 'vitest';
import { judgeRun, readState, testKey, type MainState } from './redOnMain.ts';
import type { RunRecord, TestRecord, TestStatus } from './runLog.ts';

const NOW = new Date('2000-01-02T12:00:00Z');
const test = (title: string, status: TestStatus = 'failed', file = 'tests/e2e/talk.spec.ts'): TestRecord => ({ area: 'menu', file, line: 1, title, status, durationMs: 1 });
const run = (tests: TestRecord[], status = 'failed'): RunRecord => ({ startedAt: '2000-01-02T11:00:00Z', status, durationMs: 1, areas: ['menu'], tests });
const state = (titles: string[], checkedAt = '2000-01-02T10:00:00Z'): MainState => ({
  schemaVersion: 1, checked: 'abc', checkedAt, red: titles.map((title) => ({ area: 'menu', file: 'tests/e2e/talk.spec.ts', title, error: '', kind: 'always' })),
});

describe('a pull request\'s failed browser tests against what is red on main', () => {
  it('excuses a run whose every failed test is red on main too', () => {
    const v = judgeRun(run([test('a'), test('b', 'passed')]), state(['a', 'c']), [], NOW);
    expect(v.excused).toBe(true);
    expect(v.known.map((t) => t.title)).toEqual(['a']);
  });

  it('holds a pull request for one failure of its own beside the known ones, and names it', () => {
    const v = judgeRun(run([test('a'), test('b')]), state(['a']), [], NOW);
    expect(v.excused).toBe(false);
    expect(v.own.map((t) => t.title)).toEqual(['b']);
  });

  it('never excuses a test whose spec file the pull request changes: it may be the mending', () => {
    expect(judgeRun(run([test('a')]), state(['a']), ['tests/e2e/talk.spec.ts'], NOW).excused).toBe(false);
  });

  it('never excuses a screenshot test whose kept picture the pull request changes: a wrong new one would pass', () => {
    const red = state(['a']);
    expect(judgeRun(run([test('a')]), red, ['tests/e2e/talk.spec.ts-snapshots/talk-chromium.png'], NOW).excused).toBe(false);
    expect(judgeRun(run([test('a')]), red, ['tests/e2e/tug.spec.ts-snapshots/tug-chromium.png'], NOW).excused).toBe(true);
  });

  it('counts every failure when main has no list, or one more than a day old', () => {
    expect(judgeRun(run([test('a')]), null, [], NOW).excused).toBe(false);
    expect(judgeRun(run([test('a')]), state(['a'], '2000-01-01T11:59:00Z'), [], NOW).excused).toBe(false);
  });

  it('excuses no run that was cut short, left no log or failed without a failed test', () => {
    expect(judgeRun(run([test('a')], 'timedout'), state(['a']), [], NOW).excused).toBe(false);
    expect(judgeRun(run([test('a', 'passed')]), state(['a']), [], NOW).excused).toBe(false);
    expect(judgeRun({ ...run([test('a')]), errors: ['a spec does not load'] }, state(['a']), [], NOW).excused).toBe(false);
    expect(judgeRun(null, state(['a']), [], NOW).excused).toBe(false);
  });

  it('tells apart tests of one title in two files', () => {
    expect(testKey(test('a'))).not.toBe(testKey(test('a', 'failed', 'tests/e2e/tug.spec.ts')));
  });

  it('reads the list it wrote, and nothing from another version or a broken file', () => {
    expect(readState(JSON.stringify(state(['a'])))?.red).toHaveLength(1);
    for (const bad of [null, '', '{', 'null', '{"schemaVersion":2,"red":[],"checked":"a","checkedAt":"b"}', '{"schemaVersion":1}']) expect(readState(bad)).toBeNull();
  });
});
