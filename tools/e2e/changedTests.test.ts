import { describe, expect, it } from 'vitest';
import { changedLines, touchedTests } from './changedTests.ts';

describe('the browser tests a branch wrote or changed', () => {
  it('reads the changed lines of the new files, a place where lines went away included, and leaves a deleted file out', () => {
    const diff = ['--- a/tests/e2e/a.spec.ts', '+++ b/tests/e2e/a.spec.ts', '@@ -3 +3,2 @@ test', '-x', '+y', '+z', '@@ -9,2 +10,0 @@', '--- a/tests/e2e/b.spec.ts', '+++ /dev/null', '@@ -1,5 +0,0 @@', ''].join('\n');
    expect([...changedLines(diff)]).toEqual([['tests/e2e/a.spec.ts', [3, 4, 10]]]);
  });

  const source = [
    "import { test } from './fixtures';", // 1
    '', // 2
    "test.describe('a talk', () => {", // 3
    "  test('one', async ({ page }) => {", // 4
    '    if (page) {', // 5
    '    }', // 6
    '  });', // 7
    '', // 8
    '  const readTalk = () => 1;', // 9
    "  test('two', async () => {", // 10
    '    readTalk();', // 11
    '  });', // 12
    "  for (const n of [1, 2]) test(`three ${n}`, () => {});", // 13
    '});', // 14
  ].join('\n');
  const starts = [10, 4, 13, 13];

  it('are those whose own lines changed, to their closing line', () => {
    expect(touchedTests(source, starts, [6])).toEqual([4]);
    expect(touchedTests(source, starts, [7, 11])).toEqual([4, 10]);
    expect(touchedTests(source, starts, [13])).toEqual([13]);
    expect(touchedTests(source, starts, [])).toEqual([]);
    expect(touchedTests(source, starts, [8])).toEqual([]);
  });

  it('are all of a file when something outside the tests changed, above the first or between two', () => {
    expect(touchedTests(source, starts, [1])).toEqual([4, 10, 13]);
    expect(touchedTests(source, starts, [9])).toEqual([4, 10, 13]);
  });
});
