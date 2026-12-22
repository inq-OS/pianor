import { describe, expect, it } from 'vitest';
import { analyseMutants, mutantProcesses, type StrykerReport } from './mutants.ts';

const at = (line: number) => ({ start: { line, column: 1 }, end: { line, column: 9 } });
const report: StrykerReport = {
  files: {
    '/repo/src/core/xp.ts': {
      mutants: [
        { id: '1', mutatorName: 'ArithmeticOperator', replacement: 'a - b', location: at(3), status: 'Killed', killedBy: ['t1', 't2'], coveredBy: ['t1', 't2', 't3'] },
        { id: '2', mutatorName: 'ConditionalExpression', replacement: 'true', location: at(5), status: 'Killed', killedBy: ['t1'], coveredBy: ['t1', 't3'] },
        { id: '3', mutatorName: 'StringLiteral', replacement: '""', location: at(7), status: 'Survived', coveredBy: ['t1', 't2', 't3'] },
        { id: '4', mutatorName: 'BlockStatement', replacement: '{}', location: at(9), status: 'NoCoverage' },
        { id: '5', mutatorName: 'EqualityOperator', replacement: 'a <= b', location: at(11), status: 'Timeout', coveredBy: ['t2'] },
        { id: '6', mutatorName: 'BooleanLiteral', replacement: 'false', location: at(13), status: 'Ignored' },
      ],
    },
  },
  testFiles: {
    '/repo/src/core/xp.test.ts': { tests: [{ id: 't1', name: 'xp > pays the first try' }, { id: 't2', name: 'xp > pays hints less' }, { id: 't3', name: 'xp > loads its table' }] },
  },
};

describe('the mutation report read for the weekly audit (docs/testing.md section 12)', () => {
  const result = analyseMutants([{ area: 'progression-piece', report }], '/repo/');

  it('scores each area and file: mutants caught (killed or timed out) over every mutant that ran or had no test', () => {
    expect(result.areas).toEqual([{ area: 'progression-piece', killed: 2, timeout: 1, survived: 1, noCoverage: 1, score: 0.6 }]);
    expect(result.files).toEqual([{ file: 'src/core/xp.ts', area: 'progression-piece', killed: 2, timeout: 1, survived: 1, noCoverage: 1, score: 0.6 }]);
  });

  it('lists the survivors with their line, the change made and how many tests ran it', () => {
    expect(result.survivors).toEqual([
      { file: 'src/core/xp.ts', area: 'progression-piece', line: 7, mutator: 'StringLiteral', replacement: '""', coveredBy: 3 },
      { file: 'src/core/xp.ts', area: 'progression-piece', line: 9, mutator: 'BlockStatement', replacement: '{}', coveredBy: 0 },
    ]);
  });

  it('names a test by its file and title, the same way the per-test coverage does', () => {
    expect(result.killsByTest.get('src/core/xp.test.ts :: xp > pays the first try')).toBe(2);
  });

  it('finds the tests that ran mutated code and caught nothing, and those whose every catch another test also makes', () => {
    expect(result.catchNothing).toEqual(['src/core/xp.test.ts :: xp > loads its table']);
    expect(result.everyCatchShared).toEqual(['src/core/xp.test.ts :: xp > pays hints less']);
  });

  it('finds how few tests still catch every caught mutant', () => {
    expect(result.minimalKillers).toEqual(['src/core/xp.test.ts :: xp > pays the first try']);
  });

  it('reads tests of several areas as one suite: a test caught in one area is not counted as catching nothing in another', () => {
    const other: StrykerReport = {
      files: { '/repo/src/io/midi.ts': { mutants: [{ id: '1', mutatorName: 'BooleanLiteral', replacement: 'false', location: at(1), status: 'Killed', killedBy: ['x'], coveredBy: ['x'] }] } },
      testFiles: { '/repo/src/core/xp.test.ts': { tests: [{ id: 'x', name: 'xp > loads its table' }] } },
    };
    const both = analyseMutants([{ area: 'progression-piece', report }, { area: 'io', report: other }], '/repo/');
    expect(both.catchNothing).toEqual([]);
    expect(both.areas.map((a) => a.area)).toEqual(['progression-piece', 'io']);
  });
});

describe('how many test processes StrykerJS runs at once', () => {
  const GB = 1024 ** 3;
  it('leaves a core for StrykerJS itself', () => {
    expect(mutantProcesses(4, 64 * GB)).toBe(3);
    expect(mutantProcesses(1, 64 * GB)).toBe(1);
  });
  it('never lets the processes at full size outgrow the memory, which ends the runner and loses the report', () => {
    expect(mutantProcesses(4, 15.6 * GB)).toBe(3); // GitHub's runner
    expect(mutantProcesses(4, 8 * GB)).toBe(2);
    expect(mutantProcesses(4, 2 * GB)).toBe(1);
  });
});
