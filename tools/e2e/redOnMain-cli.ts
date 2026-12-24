/**
 * `tsx tools/e2e/redOnMain-cli.ts <base ref>`, after a pull request's browser tests failed on CI: green when every failed
 * test is red on main too (`redOnMain.ts`), red otherwise. It reads the newest run log and main's list from its branch.
 */
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { STATE_BRANCH, judgeRun, readState, testKey } from './redOnMain.ts';
import type { RunRecord } from './runLog.ts';

const base = process.argv[2] ?? 'origin/main';
const git = (...a: string[]): string => execFileSync('git', a, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
const orNull = <T>(read: () => T): T | null => {
  try {
    return read();
  } catch {
    return null;
  }
};

const runs = 'test-logs/runs';
const newest = existsSync(runs) ? readdirSync(runs).sort().at(-1) : undefined;
const run = newest ? orNull(() => JSON.parse(readFileSync(join(runs, newest, 'results.json'), 'utf8')) as RunRecord) : null;
const state = readState(orNull(() => (git('fetch', '-q', '--depth=1', 'origin', STATE_BRANCH), git('show', 'FETCH_HEAD:state.json'))));
// not knowing what changed, no failure is excused
const changed = orNull(() => git('diff', '--name-only', '--no-renames', `${base}...HEAD`).split('\n').filter(Boolean));
const { excused, own, known } = judgeRun(run, changed === null ? null : state, changed ?? [], new Date());

for (const t of known) console.log(`::warning::Red on main too, so it does not count here: ${testKey(t)}`);
for (const t of own) console.log(`::error::Not red on main: ${testKey(t)}`);
if (!excused && own.length === 0) console.log('::error::The run did not come to its end, had an error outside its tests, or left no log.');
process.exit(excused ? 0 : 1);
