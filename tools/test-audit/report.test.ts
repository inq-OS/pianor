import { describe, expect, it } from 'vitest';
import { analyseMutants, type StrykerReport } from './mutants.ts';
import { analyseOverlap } from './overlap.ts';
import { mergeCandidates, renderReport } from './report.ts';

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
});
