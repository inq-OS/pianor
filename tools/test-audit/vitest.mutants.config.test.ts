import { existsSync, globSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import config, { NOT_UNDER_MUTATION } from './vitest.mutants.config.ts';
import coverageConfig from './vitest.config.ts';
import { SLOW_UNDER_MUTATION } from './slowTests.ts';

describe('the tests kept out of mutation testing (docs/testing.md section 12)', () => {
  it('names only test files that exist, so a misspelt entry cannot leave a source-reading test in and fail the first run', () => {
    expect(NOT_UNDER_MUTATION.filter((file) => !file.endsWith('.test.ts') || !existsSync(file))).toEqual([]);
  });

  it('keeps out the velocity rule, which reads the sources of src/core as text and so sees the mutated rewrite', () => {
    expect(NOT_UNDER_MUTATION).toContain('tests/contracts/velocityRule.test.ts');
  });

  it('keeps out the check of the areas\' size, which counts source lines and so failed on the longer mutated rewrite', () => {
    expect(NOT_UNDER_MUTATION).toContain('tools/test-audit/areas.test.ts');
  });

  it('gives the longest tests more time in the per-test coverage run too, where one was cut off at its own limit', () => {
    const { plugins } = coverageConfig({ command: 'serve', mode: 'test' });
    expect(plugins?.flat().map((p) => (p && 'name' in p ? p.name : null))).toContain('pianor-scale-test-timeouts');
  });

  it('names only slow files and patterns that match a test file', () => {
    expect(SLOW_UNDER_MUTATION.filter((pattern) => !pattern.endsWith('.test.ts') || globSync(pattern).length === 0)).toEqual([]);
  });

  it('leaves out the files that read or play the whole library while they load, which their test times do not show', () => {
    expect(SLOW_UNDER_MUTATION).toEqual(expect.arrayContaining(['src/core/autoplay/autotrain.sweep.test.ts', 'tests/content/corpus.test.ts', 'tests/content/pieceDifficulty.test.ts']));
  });

  it('leaves the slow whole-library tests out of the run itself, so they are not run again for every mutant', () => {
    const { test } = config({ command: 'serve', mode: 'test' });
    expect(test?.exclude).toEqual(expect.arrayContaining([...NOT_UNDER_MUTATION, ...SLOW_UNDER_MUTATION]));
  });
});
