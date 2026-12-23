/**
 * `npm run main:take`: merges `origin/main` into the branch you are on, knowing the work of the branch that main already
 * holds (`takeMain.ts`). On a real conflict it stops like `git merge`: solve it, commit, and run it again. Exit status 0
 * when main is in, 1 on a conflict, 2 when it could not start. `--no-fetch` takes main and the pull requests as last fetched.
 */
import { spawnSync } from 'node:child_process';
import { plan, pullOf, type MainCommit } from './takeMain.ts';

const MAIN = 'origin/main';
const run = (...args: string[]): { ok: boolean; out: string } => {
  const r = spawnSync('git', args, { encoding: 'utf8', input: '', maxBuffer: 1 << 28 });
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
// Without the head of a merged pull request its merge is an ordinary one, so a failed fetch only costs the help. All at once,
// or one by one when one of the numbers is no pull request.
if (fetching && pulls.length > 0) {
  const specs = pulls.map((n) => `+refs/pull/${n}/head:${headRef(n)}`);
  if (!run('fetch', '-q', 'origin', ...specs).ok) {
    const missed = specs.filter((s) => !run('fetch', '-q', 'origin', s).ok).length;
    if (missed > 0) console.error(`main:take: ${missed} of ${specs.length} merged pull requests could not be fetched; their work is merged the ordinary way.`);
  }
}
const none = run('hash-object', '-t', 'tree', '--stdin').out;
/** Whether a commit of main is the merge of `work` into main as it stood, file by file (attributes off: the merge GitHub made). */
const brings = (sha: string, work: string): boolean => {
  const merged = run(`--attr-source=${none}`, 'merge-tree', '--write-tree', '--no-messages', `${sha}^`, work);
  return merged.ok && merged.out === run('rev-parse', `${sha}^{tree}`).out && merged.out !== run('rev-parse', `${sha}^^{tree}`).out;
};
/**
 * Whether the squash brings just what this branch shares with the pull request. The branch need not hold the pull request's
 * last commit, since main is often merged into it after another branch was built on it. Work that landed before is no longer
 * the branch's own: main took it back in between, so landing it again is news.
 */
const holds = ({ sha }: MainCommit, pull: number): boolean => {
  const common = run('merge-base', 'HEAD', headRef(pull));
  if (!common.ok || !brings(sha, common.out)) return false;
  const before = run('log', '--first-parent', '--format=%H', `${common.out}..${sha}^`).out.split('\n').filter(Boolean);
  return !before.some((earlier) => brings(earlier, common.out));
};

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
if (tables.status !== 0) {
  run('reset', '-q', '--hard'); // the tree was clean at the start, so this takes back only half-written tables
  console.error('main:take: the docs tables could not be written; run npm run docs:index and commit.');
} else if (run('status', '--porcelain', '--untracked-files=no').out !== '') run(...quiet, 'commit', '-qam', 'Docs: write the generated tables again after merging main');
console.log('main is in.');
