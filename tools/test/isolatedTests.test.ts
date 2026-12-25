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

describe('the unit test projects (vite.config.ts)', () => {
  const list = (args: string[]): string[] =>
    execFileSync(process.execPath, ['node_modules/vitest/vitest.mjs', 'list', '--filesOnly', ...args], { encoding: 'utf8' }).split('\n').filter(Boolean);

  it('run every test file once, the mocking ones in the isolated project', () => {
    const files = list([]);
    expect(new Set(files.map((f) => f.replace(/^\[\w+\] /, ''))).size).toBe(files.length);
    expect(files.filter((f) => f.startsWith('[isolated] ')).map((f) => f.slice('[isolated] '.length)).sort()).toEqual([...ISOLATED_TESTS].sort());
  });

  it('leave out the files the unit test run excludes on its command line', () => {
    const { scripts } = JSON.parse(readFileSync('package.json', 'utf8')) as { scripts: Record<string, string> };
    const script = `${scripts['test:most']} ${scripts['test:unit']}`;
    const excluded = [...script.matchAll(/--exclude \\?"?([^\s"\\]+)/g)].map((m) => m[1]!);
    expect(excluded.length).toBeGreaterThan(0);
    const files = list(excluded.flatMap((e) => ['--exclude', e]));
    for (const pattern of excluded) {
      const re = new RegExp(`^${pattern.replaceAll('.', '\\.').replaceAll('*', '[^/]*')}$`);
      expect(files.map((f) => f.replace(/^\[\w+\] /, '')).filter((f) => re.test(f))).toEqual([]);
    }
  });
});
