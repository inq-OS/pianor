import { existsSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import config from './vitest.mutants.config.ts';
import { KEPT_THOUGH_SLOW, SLOW_FILE_MS, measuredSlow, slowFiles } from './fileTimes.ts';

describe('the slow test files a mutation run measures and leaves out (docs/testing.md section 12)', () => {
  it('names the files over the limit in order, and never one that is the only test of its code', () => {
    const over = SLOW_FILE_MS + 1;
    expect(slowFiles(new Map([['b.test.ts', over], ['quick.test.ts', SLOW_FILE_MS], ['a.test.ts', over], [KEPT_THOUGH_SLOW[0]!, over]]))).toEqual(['a.test.ts', 'b.test.ts']);
    expect(KEPT_THOUGH_SLOW.filter((file) => !existsSync(file))).toEqual([]);
  });

  it('are left out of the run that gets their names, and none are outside the workflow', () => {
    expect(measuredSlow('')).toEqual([]);
    vi.stubEnv('PIANOR_SLOW_TESTS', '["tests/content/slow.test.ts"]');
    try {
      expect(config({ command: 'serve', mode: 'test' }).test?.exclude).toContain('tests/content/slow.test.ts');
    } finally {
      vi.unstubAllEnvs();
    }
  });
});
