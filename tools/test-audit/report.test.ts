import { describe, expect, it } from 'vitest';
import { analyseMutants, type StrykerReport } from './mutants.ts';
import { analyseOverlap } from './overlap.ts';
import { carriedOver, mergeCandidates, renderReport } from './report.ts';

const at = (line: number) => ({ start: { line, column: 1 }, end: { line, column: 2 } });
const report: StrykerReport = {
  files: {
    '/r/src/core/xp.ts': {
      mutants: [
        { id: '1', mutatorName: 'ArithmeticOperator', replacement: 'a - b', location: at(3), status: 'Killed', killedBy: ['a', 'b', 'c'], coveredBy: ['a', 'b', 'c'] },
        { id: '2', mutatorName: 'ConditionalExpression', replacement: 'true', location: at(5), status: 'Killed', killedBy: ['a'], coveredBy: ['a', 'b'] },
        { id: '3', mutatorName: 'StringLiteral', replacement: '""', location: at(7), status: 'Survived', coveredBy: ['a'] },
      ],
    },
  },
  testFiles: { '/r/src/core/xp.test.ts': { tests: [{ id: 'a', name: 'xp > first try' }, { id: 'b', name: 'xp > hints' }, { id: 'c', name: 'xp > ft_0_10.AC2 hints' }] } },
};
const overlap = analyseOverlap([
  { file: 'src/core/xp.test.ts', name: 'xp > first try', assertions: 2, hits: ['x:s1', 'x:s2', 'x:s3'] },
  { file: 'src/core/xp.test.ts', name: 'xp > hints', assertions: 1, hits: ['x:s1', 'x:s2'] },
  { file: 'src/core/xp.test.ts', name: 'xp > ft_0_10.AC2 hints', assertions: 1, hits: ['x:s1'] },
]);
const mutation = analyseMutants([{ area: 'progression-piece', report }], '/r/');

describe('the weekly test audit report (docs/testing.md section 12)', () => {
  it('proposes a test for merging only when another test runs all it runs, its every catch is shared, and it names no criterion', () => {
    expect(mergeCandidates(overlap, mutation)).toEqual(['src/core/xp.test.ts :: xp > hints']);
  });

  it('writes the score per area beside last week, the survivors and the candidates', () => {
    const previous = { date: '2000-01-02', commit: 'abc1234', tests: 3, areas: [{ area: 'progression-piece', score: 0.5, killed: 1, timeout: 0, survived: 1, noCoverage: 0 }] };
    const { markdown, summary } = renderReport({ date: '2000-01-09', commit: 'def5678', overlap, mutation, previous });
    expect(markdown).toContain('| progression-piece | 66.7% | +16.7 | 2 | 1 | 0 |');
    expect(markdown).toContain('| `src/core/xp.ts` | 7 | StringLiteral | `""` | 1 |');
    expect(markdown).toContain('src/core/xp.test.ts :: xp > hints');
    expect(markdown).toContain('tools/test-audit/slowTests.ts'); // a survivor may be caught by a test left out
    expect(summary).toEqual({ date: '2000-01-09', commit: 'def5678', tests: 3, areas: [{ area: 'progression-piece', score: 0.667, killed: 2, timeout: 0, survived: 1, noCoverage: 0 }] });
  });

  it('still reports the coverage when the mutation jobs gave nothing, and says so', () => {
    const { markdown, summary } = renderReport({ date: '2000-01-09', commit: 'def5678', overlap });
    expect(markdown).toContain('No mutation report');
    expect(markdown).toContain('| Tests recorded | 3 |');
    expect(summary.areas).toEqual([]);
  });

  const old = {
    summary: { date: '2000-01-02', commit: 'abc1234', tests: 3, areas: [
      { area: 'io', score: 0.6, killed: 6, timeout: 0, survived: 4, noCoverage: 0 },
      { area: 'xp-old', score: 0.5, killed: 1, timeout: 0, survived: 1, noCoverage: 0 },
    ] },
    files: [{ file: 'src/io/midi.ts', area: 'io' }, { file: 'src/core/xp.ts', area: 'xp-old' }],
    survivors: [{ file: 'src/io/midi.ts', line: 9, mutator: 'BooleanLiteral', replacement: 'false', coveredBy: 2 }, { file: 'src/core/xp.ts', line: 1, mutator: 'BooleanLiteral', replacement: 'false', coveredBy: 2 }],
  };

  it('keeps the last scores and survivors of an area this run did not mutate, with their date, and drops an area whose files another one ran', () => {
    const kept = carriedOver(old, { areas: new Set(['progression-piece']), files: new Set(['src/core/xp.ts']) }, ['io', 'progression-piece']);
    expect(kept.areas).toEqual([{ area: 'io', score: 0.6, killed: 6, timeout: 0, survived: 4, noCoverage: 0, date: '2000-01-02' }]);
    expect(kept.files.map((f) => f.file)).toEqual(['src/io/midi.ts']);
    expect(kept.survivors.map((s) => s.file)).toEqual(['src/io/midi.ts']);
    const again = carriedOver({ ...old, summary: { ...old.summary, date: '2000-01-09', areas: kept.areas } }, { areas: new Set(), files: new Set() }, ['io']);
    expect(again.areas[0]!.date).toBe('2000-01-02'); // the day it was measured, however often it is carried on
    const { markdown, summary } = renderReport({ date: '2000-01-09', commit: 'def5678', overlap, mutation, carried: kept.areas, missing: ['io'] });
    expect(markdown).toContain('| io | 60.0% | from 2000-01-02 | 6 | 4 | 0 |');
    expect(summary.areas.map((a) => a.area)).toEqual(['io', 'progression-piece']);
  });

  it('keeps one part of a file shared by two areas when only the other part ran', () => {
    const row = { score: 0.5, killed: 1, timeout: 0, survived: 1, noCoverage: 0 };
    const survivor = { file: 'src/core/abc.ts', mutator: 'BooleanLiteral', replacement: 'false', coveredBy: 1 };
    const halves = {
      summary: { date: '2000-01-02', commit: 'abc1234', tests: 3, areas: [{ area: 'abc-1', ...row }, { area: 'abc-2', ...row }] },
      files: [{ file: 'src/core/abc.ts', area: 'abc-1' }, { file: 'src/core/abc.ts', area: 'abc-2' }],
      survivors: [{ ...survivor, area: 'abc-1', line: 3 }, { ...survivor, area: 'abc-2', line: 900 }],
    };
    const kept = carriedOver(halves, { areas: new Set(['abc-1']), files: new Set(['src/core/abc.ts']) }, ['abc-1', 'abc-2']);
    expect(kept.areas.map((a) => a.area)).toEqual(['abc-2']);
    expect(kept.files.map((f) => f.area)).toEqual(['abc-2']);
    expect(kept.survivors.map((s) => s.line)).toEqual([900]);
  });

  it('proposes no merge while an area is missing: a test may make its only catch there', () => {
    const { markdown } = renderReport({ date: '2000-01-09', commit: 'def5678', overlap, mutation, missing: ['io', 'world'] });
    expect(markdown).toContain('No result this run: io, world.');
    expect(markdown).not.toContain('- src/core/xp.test.ts :: xp > hints');
    expect(renderReport({ date: '2000-01-09', commit: 'def5678', overlap, mutation, missing: [] }).markdown).toContain('- src/core/xp.test.ts :: xp > hints');
  });
});
