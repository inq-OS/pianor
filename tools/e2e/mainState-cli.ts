/**
 * The last job of a full browser run on main (`.github/workflows/main-browser.yml`):
 * `tsx tools/e2e/mainState-cli.ts <folder with the shards' run logs> <folder for the answer> [last state.json]`
 * (without the file the last state is read from its branch).
 * Plays each newly red test three times more on this commit, searches the merges since the last run for the one that turned
 * it red, and writes `state.json` and `issue.md`. The rules are in `blame.ts` and `redOnMain.ts`.
 */
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { findTurns, issueBody, joinRuns, nextState } from './blame.ts';
import { STATE_BRANCH, readState, testKey, type MainState, type Merge, type RedTest } from './redOnMain.ts';
import type { RunRecord, TestRecord } from './runLog.ts';

/** Ten shards and the screenshot tests (browser-tests.yml). */
const SHARDS = 11;
/** More red tests than this have one cause as a rule (the game does not start): a few of them find it. */
const MOST_TESTS = 8;
const MOST_PROBES = 12;
/** No probe starts later than this. The last can take half an hour when every test runs into its time limit twice. */
const SEARCH_UNTIL = Date.now() + 45 * 60_000;

const [logs, answer, stateFile] = process.argv.slice(2);
if (!logs || !answer) throw new Error('usage: mainState-cli.ts <run logs> <answer folder>');
const git = (...a: string[]): string => execFileSync('git', a, { encoding: 'utf8' }).trim();

/** Every `results.json` under a folder. */
function readRuns(dir: string): RunRecord[] {
  if (!existsSync(dir)) return [];
  return readdirSync(dir, { recursive: true, encoding: 'utf8' }).filter((f) => f.endsWith('results.json')).map((f) => JSON.parse(readFileSync(join(dir, f), 'utf8')) as RunRecord);
}

function lastState(): MainState | null {
  if (stateFile) return readState(readFileSync(stateFile, 'utf8'));
  try {
    git('fetch', '-q', '--depth=1', 'origin', STATE_BRANCH);
    return readState(git('show', 'FETCH_HEAD:state.json'));
  } catch {
    return null; // the first run
  }
}

const head = git('rev-parse', 'HEAD');
const probeDir = join(tmpdir(), 'pianor-probe');

/** Plays tests on a commit in a folder of its own; null when the game did not build or the run did not end. */
function play(commit: string, tests: TestRecord[], options: string[]): TestRecord[] | null {
  if (!existsSync(probeDir)) git('worktree', 'add', '-q', '--detach', probeDir, commit);
  const own = join(probeDir, 'node_modules');
  rmSync(own, { recursive: true, force: true });
  git('-C', probeDir, 'checkout', '-q', '--force', '--detach', commit);
  rmSync(join(probeDir, 'test-logs'), { recursive: true, force: true });
  const samePackages = spawnSync('git', ['diff', '--quiet', head, commit, '--', 'package-lock.json']).status === 0;
  if (samePackages) symlinkSync(resolve('node_modules'), own, 'dir');
  else if (spawnSync('npm', ['ci', '--ignore-scripts'], { cwd: probeDir, stdio: 'inherit' }).status !== 0) return null;
  const grep = tests.map((t) => `${t.area} .*${t.title.replaceAll(' › ', ' ').replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`).join('|');
  const { status } = spawnSync(process.execPath, [join(own, '@playwright/test/cli.js'), 'test', `--grep=${grep}`, '--pass-with-no-tests', ...options], { cwd: probeDir, stdio: 'inherit' });
  const runs = readRuns(join(probeDir, 'test-logs/runs'));
  // no log: the tests are not there yet on this commit (it ends well then), or the game did not build
  if (runs.length === 0) return status === 0 ? [] : null;
  return runs.every((r) => r.status === 'passed' || r.status === 'failed') ? runs.flatMap((r) => r.tests) : null;
}

const before = lastState();
const joined = joinRuns(readRuns(logs), SHARDS);
const knownRed = new Map((before?.red ?? []).map((t) => [testKey(t), t]));
const news = joined.failed.filter((t) => !knownRed.has(testKey(t))).slice(0, MOST_TESTS);

const runUrl = `${process.env.GITHUB_SERVER_URL ?? 'https://github.com'}/${process.env.GITHUB_REPOSITORY ?? ''}/actions/runs/${process.env.GITHUB_RUN_ID ?? ''}`;
const again = news.length > 0 ? play(head, news, ['--repeat-each=3', '--retries=0']) : [];
const passedOnce = new Set((again ?? []).filter((t) => t.status === 'passed').map(testKey));

const merges: Merge[] = [];
if (before && spawnSync('git', ['merge-base', '--is-ancestor', before.checked, head]).status === 0) {
  for (const l of git('log', '--first-parent', '--reverse', '--format=%H %s', `${before.checked}..${head}`).split('\n').filter(Boolean)) merges.push({ sha: l.slice(0, 40), subject: l.slice(41) });
}
const steady = news.filter((t) => !passedOnce.has(testKey(t)));
const turns = findTurns(merges, steady, (commit, tests) => {
  if (Date.now() > SEARCH_UNTIL) return null;
  const played = play(commit.sha, tests, []);
  if (played === null) return null;
  const red = new Set(played.filter((t) => t.status === 'failed').map(testKey));
  return new Set(tests.filter((t) => red.has(testKey(t))));
}, MOST_PROBES);

const red = joined.failed.map((t): RedTest => {
  const known = knownRed.get(testKey(t));
  if (known) return known;
  const among = turns.get(t) ?? merges;
  return {
    area: t.area, file: t.file, title: t.title, error: t.error ?? '', kind: !news.includes(t) ? 'not asked' : passedOnce.has(testKey(t)) ? 'sometimes' : 'always',
    ...(among.length === 1 && turns.has(t) ? { since: among[0]! } : { among }),
  };
});
const state = nextState(before, joined, red, head, new Date());
mkdirSync(answer, { recursive: true });
writeFileSync(join(answer, 'state.json'), `${JSON.stringify(state, null, 2)}\n`);
writeFileSync(join(answer, 'issue.md'), issueBody(state, runUrl));
if (!joined.whole) console.log('::warning::Not every shard came to its end: the red tests it did not play stay listed, and the next search starts from the same commit.');
