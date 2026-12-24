import { describe, expect, it } from 'vitest';
import { changedLines, touchedTests } from './changedTests.ts';

describe('the browser tests a branch wrote or changed', () => {
  it('reads the changed lines of the new files, a place where lines went away included, and leaves a deleted file out', () => {
    const diff = ['--- a/tests/e2e/a.spec.ts', '+++ b/tests/e2e/a.spec.ts', '@@ -3 +3,2 @@ test', '-x', '+y', '+z', '@@ -9,2 +10,0 @@', '--- a/tests/e2e/b.spec.ts', '+++ /dev/null', '@@ -1,5 +0,0 @@', ''].join('\n');
    expect([...changedLines(diff)]).toEqual([['tests/e2e/a.spec.ts', [3, 4, 10]]]);
  });

  it('are those whose own lines changed', () => {
    expect(touchedTests([10, 20, 30], [22, 23])).toEqual([20]);
    expect(touchedTests([30, 10, 20], [19, 300])).toEqual([10, 30]);
    expect(touchedTests([10], [])).toEqual([]);
  });

  it('are all of a file when what they share changed above the first', () => {
    expect(touchedTests([10, 20], [2])).toEqual([10, 20]);
  });
});
