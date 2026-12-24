import { execFileSync, spawnSync } from 'node:child_process';
import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname } from 'node:path';
import { playwrightArgs, selectAreas, type Selection } from './affected.ts';
import { inWords, listLine, listedKey, movedFiles, notPlayed, partOf, patches, readList, readSeen, remember, stillPassed, type Patch } from './part.ts';
import type { TestRecord } from './runLog.ts';

// One part of a pull request's browser tests on CI (browser-tests.yml; docs/testing.md section 10):
//   `tsx tools/e2e/part-cli.ts play <base> <part>/<parts>` plays it, without the tests that passed before and are untouched since
//   `tsx tools/e2e/part-cli.ts remember` writes down what passed, also after a failed or a stopped run
// HEAD_SHA: the pull request's own newest commit (the checkout is its merge with main).
const SEEN = 'build/browser-seen/seen.json', PLAYED = 'build/browser-seen/played.jsonl', LIST = 'build/browser-seen/list.txt';
const head = process.env.HEAD_SHA ?? 'HEAD';
const git = (...a: string[]): string => execFileSync('git', a, { encoding: 'utf8', maxBuffer: 1 << 29 });
const read = (path: string): string | null => (existsSync(path) ? readFileSync(path, 'utf8') : null);
const [command, base = 'origin/main', which = '1/1'] = process.argv.slice(2);
mkdirSync(dirname(SEEN), { recursive: true });

/** The change of the pull request as it stood at a commit, against the main it held then. */
const own = (commit: string): Map<string, Patch> => patches(git('-c', 'core.quotePath=false', 'diff', '--no-renames', '--no-ext-diff', '--full-index', git('merge-base', base, commit).trim(), commit));

/** The areas the pull request itself changed from `commit` to now; null when the commit is gone (a rewritten branch). */
function since(commit: string): Selection | null {
  try {
    const files = commit === head ? [] : movedFiles(own(commit), own(head));
    console.log(`Changed by this pull request since ${commit.slice(0, 7)}: ${files.length ? files.join(', ') : 'nothing'}`);
    return selectAreas(files);
  } catch {
    console.log(`${commit.slice(0, 7)} cannot be compared: what passed there plays again`);
    return null;
  }
}

function play(): number {
  const [part = 1, parts = 1] = which.split('/').map(Number);
  const selection = selectAreas(git('-c', 'core.quotePath=false', 'diff', '--name-only', '--no-renames', `${base}...HEAD`).split('\n').filter(Boolean));
  for (const r of selection.reasons) console.log(`  ${r}`);
  const extra = playwrightArgs(selection);
  if (extra === null) return console.log('No end-to-end area is affected: nothing to run.'), 0;
  const cli = createRequire(import.meta.url).resolve('@playwright/test/cli');
  const list = execFileSync(process.execPath, [cli, 'test', 'zz-trial', '--list', '--reporter=json'], { encoding: 'utf8', maxBuffer: 1 << 29, env: { ...process.env, PLAYWRIGHT_JSON_OUTPUT_NAME: '', PLAYWRIGHT_JSON_OUTPUT_FILE: '' } });
  const all = readList(JSON.parse(list.slice(list.indexOf('{'))) as Parameters<typeof readList>[0]);
  if (all.length === 0) throw new Error('Playwright lists no test');
  const mine = all.filter((t) => partOf(listedKey(t), parts) === part);
  const skip = stillPassed(mine, readSeen(read(SEEN)), since, new Date());
  const words = inWords(all.length, mine.length, skip.size);
  console.log(words);
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${words}\n\n`);
  const left = mine.filter((t) => !skip.has(listedKey(t)));
  if (left.length === 0) return 0;
  writeFileSync(LIST, `${left.map(listLine).join('\n')}\n`);
  const status = spawnSync(process.execPath, [cli, 'test', '--test-list', LIST], {
    stdio: 'inherit', env: { ...process.env, E2E_SELECTION: JSON.stringify(selection.reasons), E2E_PLAYED: PLAYED },
  }).status ?? 1;
  const missing = notPlayed(left, playedLog());
  if (missing.length === 0 || status > 1) return status;
  console.error(`::error::${missing.length} tests of this part never ended, so nobody knows whether they pass:\n${missing.join('\n')}`);
  return 3; // not 1: main's list of red tests excuses no test that did not play (browser-tests.yml)
}

const playedLog = (): TestRecord[] => (read(PLAYED) ?? '').split('\n').filter((l) => l.endsWith('}')).map((l) => JSON.parse(l) as TestRecord);

if (command === 'play') process.exit(play());
else if (command === 'remember') {
  const played = playedLog();
  const seen = remember(readSeen(read(SEEN)), played, head, new Date());
  writeFileSync(SEEN, JSON.stringify(seen));
  console.log(`${played.length} played, ${Object.keys(seen.passed).length} remembered as passed`);
} else throw new Error('play or remember');
