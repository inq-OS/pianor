/**
 * `npm run main:take`: merges `origin/main` into the branch you are on, knowing the work of the branch that main already
 * holds (`takeMain.ts`). On a real conflict it stops like `git merge`: solve it, commit, and run it again. Exit status 0
 * when main is in, 1 on a conflict, 2 when it could not start. `--no-fetch` takes main and the pull requests as last fetched.
 */
import { spawnSync } from 'node:child_process';
import { plan, pullOf } from './takeMain.ts';

const MAIN = 'origin/main';
const run = (...args: string[]): { ok: boolean; out: string } => {
  const r = spawnSync('git', args, { encoding: 'utf8', maxBuffer: 1 << 28 });
  return { ok: r.status === 0, out: r.stdout.trim() };
};
const stop = (code: number, why: string): never => {
  console.error(`main:take: ${why}`);
  process.exit(code);
};
const headRef = (pull: number): string => `refs/pull-heads/${pull}`;

if (run('status', '--porcelain', '--untracked-files=no').out !== '') stop(2, 'commit or stash your changes first (or finish the merge in progress).');
const fetching = !process.argv.includes('--no-fetch');
if (fetching && !run('fetch', '-q', 'origin', 'main').ok) stop(2, 'origin/main could not be fetched.');

const commits = run('log', '--first-parent', '--reverse', '--format=%H %s', `HEAD..${MAIN}`)
  .out.split('\n')
  .filter(Boolean)
  .map((line) => ({ sha: line.slice(0, 40), subject: line.slice(41) }));
const pulls = commits.map((c) => pullOf(c.subject)).filter((n): n is number => n !== null);
// Without the heads of the merged pull requests the merge is an ordinary one, so a failed fetch only costs the help.
if (fetching && pulls.length > 0 && !run('fetch', '-q', 'origin', ...pulls.map((n) => `+refs/pull/${n}/head:${headRef(n)}`)).ok) {
  console.error('main:take: the merged pull requests could not be fetched; merging main the ordinary way.');
}
const holds = (pull: number): boolean => run('merge-base', '--is-ancestor', headRef(pull), 'HEAD').ok;

// No hooks between the steps: the post-merge hook writes the docs tables, and a changed file would stop the next merge.
const quiet = ['-c', 'core.hooksPath=/dev/null'];
for (const step of plan(commits, holds, MAIN)) {
  if (run('merge-base', '--is-ancestor', step.merge, 'HEAD').ok) continue;
  console.log(`${step.keepOurs ? 'already in this branch' : 'merging main up to'}: ${run('log', '-1', '--format=%h %s', step.merge).out}`);
  const how = step.keepOurs ? ['-s', 'ours', '-m', 'Merge main: this branch holds that work already'] : ['-m', 'Merge main'];
  if (run(...quiet, 'merge', '--no-ff', ...how, step.merge).ok) continue;
  const files = run('diff', '--name-only', '--diff-filter=U').out;
  stop(1, files === '' ? 'git could not merge; run git merge origin/main to see why.' : `a real conflict in:\n${files}\nSolve it, commit, and run npm run main:take again.`);
}

const tables = spawnSync('npm', ['run', '-s', 'docs:index'], { stdio: 'ignore', shell: process.platform === 'win32' });
if (tables.status !== 0) console.error('main:take: the docs tables could not be written; run npm run docs:index and commit.');
else if (run('status', '--porcelain', '--untracked-files=no').out !== '') run(...quiet, 'commit', '-qam', 'Docs: write the generated tables again after merging main');
console.log('main is in.');
