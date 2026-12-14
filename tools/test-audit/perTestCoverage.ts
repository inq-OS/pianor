/**
 * Setup file of the per-test coverage run (`npm run test:audit:coverage`, docs/testing.md section 12): Vitest's
 * coverage gives one count per line for the whole run, so this zeroes Istanbul's counters before each test and writes
 * what each test ran after it, one JSON line per test. Code run once per file (at import, in a `beforeAll`) is credited
 * to no test.
 */
import { appendFileSync, mkdirSync } from 'node:fs';
import { afterAll, afterEach, beforeEach, expect } from 'vitest';
import { PER_TEST_DIR } from './paths.ts';

interface FileCoverage { path: string; s: Record<string, number>; f: Record<string, number>; b: Record<string, number[]> }
const counters = (): FileCoverage[] => Object.values((globalThis as { __VITEST_COVERAGE__?: Record<string, FileCoverage> }).__VITEST_COVERAGE__ ?? {});
const repo = (path: string): string => path.replaceAll('\\', '/').replace(`${process.cwd().replaceAll('\\', '/')}/`, '');

const lines: string[] = [];
beforeEach(() => {
  for (const c of counters()) {
    for (const k in c.s) c.s[k] = 0;
    for (const k in c.f) c.f[k] = 0;
    for (const k in c.b) c.b[k] = c.b[k]!.map(() => 0);
  }
});
afterEach((context) => {
  const hits: string[] = [];
  for (const c of counters()) {
    const file = repo(c.path);
    for (const k in c.s) if (c.s[k]) hits.push(`${file}:s${k}`);
    for (const k in c.b) c.b[k]!.forEach((n, arm) => { if (n) hits.push(`${file}:b${k}.${arm}`); });
  }
  const names: string[] = [];
  for (let s: { name: string; suite?: unknown } | undefined = context.task; s; s = s.suite as typeof s) names.unshift(s.name);
  lines.push(JSON.stringify({ file: repo(context.task.file.filepath), name: names.join(' > '), assertions: expect.getState().assertionCalls, hits }));
});
afterAll(() => {
  if (lines.length === 0) return;
  mkdirSync(PER_TEST_DIR, { recursive: true });
  appendFileSync(`${PER_TEST_DIR}/${process.pid}.jsonl`, `${lines.join('\n')}\n`);
  lines.length = 0;
});
