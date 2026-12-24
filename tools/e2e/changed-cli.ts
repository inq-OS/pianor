/**
 * `npm run test:e2e:changed [-- <base>]`: plays the browser tests this branch wrote or changed (against `origin/main` or the
 * base given, uncommitted and new files included) three times each without a second try. A test that fails now and then
 * passes one run in two and is red for everyone after the merge (docs/testing.md section 10).
 */
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { changedLines, touchedTests } from './changedTests.ts';

/** With more tests than this (a helper they share changed), each is played once. */
const MOST_THRICE = 20;
const SPECS = 'tests/e2e/*.spec.ts';
const base = process.argv.slice(2).find((a) => !a.startsWith('-')) ?? 'origin/main';
const git = (...a: string[]): string => execFileSync('git', a, { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });

const changed = changedLines(git('diff', '-U0', '--no-renames', git('merge-base', base, 'HEAD').trim(), '--', SPECS));
for (const file of git('ls-files', '--others', '--exclude-standard', '--', SPECS).split('\n').filter(Boolean)) changed.set(file, readFileSync(file, 'utf8').split('\n').map((_, i) => i + 1));
if (changed.size === 0) {
  console.log('No browser test was written or changed: nothing to play.');
  process.exit(0);
}

interface Suite { file: string; suites?: Suite[]; specs: { file: string; line: number }[] }
const cli = createRequire(import.meta.url).resolve('@playwright/test/cli');
const listed = JSON.parse(execFileSync(process.execPath, [cli, 'test', '--list', '--reporter=json', ...changed.keys()], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 })) as { suites: Suite[] };
const starts = new Map<string, number[]>();
const read = (suite: Suite): void => {
  for (const spec of suite.specs) starts.set(`tests/e2e/${spec.file}`, [...(starts.get(`tests/e2e/${spec.file}`) ?? []), spec.line]);
  for (const inner of suite.suites ?? []) read(inner);
};
for (const suite of listed.suites) read(suite);

const picked = [...changed].flatMap(([file, lines]) => touchedTests(existsSync(file) ? readFileSync(file, 'utf8') : '', starts.get(file) ?? [], lines).map((line) => `${file}:${line}`));
const times = picked.length > MOST_THRICE ? 1 : 3;
console.log(picked.length === 0 ? 'No test is left in the changed files.' : `${picked.length} browser tests written or changed, played ${times === 1 ? 'once' : 'three times'} each:\n  ${picked.join('\n  ')}`);
if (picked.length === 0) process.exit(0);
process.exit(spawnSync(process.execPath, [cli, 'test', ...picked, `--repeat-each=${times}`, '--retries=0'], { stdio: 'inherit' }).status ?? 1);
