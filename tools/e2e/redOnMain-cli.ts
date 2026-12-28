/**
 * `tsx tools/e2e/redOnMain-cli.ts <base ref>`, after a pull request's browser tests failed on CI: green when every failed
 * test is red on main too (`redOnMain.ts`), red otherwise. It reads the newest run log and main's list from its branch.
 */
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { mainKnows } from './mainKnows.ts';
import { judgeRun, testKey } from './redOnMain.ts';
import type { RunRecord } from './runLog.ts';

const base = process.argv[2] ?? 'origin/main';
const runs = 'test-logs/runs';
const newest = existsSync(runs) ? readdirSync(runs).sort().at(-1) : undefined;
let run: RunRecord | null = null;
try {
  if (newest) run = JSON.parse(readFileSync(join(runs, newest, 'results.json'), 'utf8')) as RunRecord;
} catch {
  // no log: judged as a run that did not come to its end
}
const { state, changed } = mainKnows(base);
const { excused, own, known } = judgeRun(run, state, changed, new Date());

for (const t of known) console.log(`::warning::Red on main too, so it does not count here: ${testKey(t)}`);
for (const t of own) console.log(`::error::Not red on main: ${testKey(t)}`);
if (!excused && own.length === 0) console.log('::error::The run did not come to its end, had an error outside its tests, or left no log.');
process.exit(excused ? 0 : 1);
