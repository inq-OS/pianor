import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ISOLATED_TESTS } from './isolatedTests.ts';

describe('the test files that run in a fresh module registry (docs/testing.md section 5)', () => {
  it('are exactly the files that replace a module with vi.mock or vi.doMock', () => {
    const files = execFileSync('git', ['ls-files', '-z', '--cached', '--others', '--exclude-standard', '--', 'src', 'tools', 'tests'], { encoding: 'utf8' })
      .split('\0')
      .filter((f) => f.endsWith('.test.ts') && f !== 'tools/test/isolatedTests.test.ts');
    const mocking = files.filter((f) => /\bvi\.(?:do)?[mM]ock\(/.test(readFileSync(f, 'utf8'))).sort();
    expect(mocking).toEqual([...ISOLATED_TESTS].sort());
  });
});
