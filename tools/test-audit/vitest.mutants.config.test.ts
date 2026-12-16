import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { NOT_UNDER_MUTATION } from './vitest.mutants.config.ts';

describe('the tests kept out of mutation testing (docs/testing.md section 12)', () => {
  it('names only test files that exist, so a misspelt entry cannot leave a source-reading test in and fail the first run', () => {
    expect(NOT_UNDER_MUTATION.filter((file) => !file.endsWith('.test.ts') || !existsSync(file))).toEqual([]);
  });

  it('keeps out the velocity rule, which reads the sources of src/core as text and so sees the mutated rewrite', () => {
    expect(NOT_UNDER_MUTATION).toContain('tests/contracts/velocityRule.test.ts');
  });
});
