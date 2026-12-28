/**
 * `npm run autoplay:grades [-- --against origin/main]`: the change report (ft_1_57 testing tool 7, AC19): the auto-player's
 * grades over the bundled pieces where the branch left `origin/main` (or another ref) beside this branch, as Markdown on stdout. Both are swept at once; the
 * other commit in a worktree of its own that is taken away again, so its rules, its pieces and its players are its own.
 */
import { execFileSync, spawn } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, symlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { gradeChange, type SweepSummary } from './gradeChange';

const args = process.argv.slice(2);
const at = args.indexOf('--against');
const ref = at < 0 ? 'origin/main' : (args[at + 1] ?? '');
if (ref === '' || ref.startsWith('--')) throw new Error('--against takes a branch or commit, such as origin/main');
const git = (...a: string[]) => execFileSync('git', a, { encoding: 'utf-8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
// where the branch left it, so what landed there since does not count as the branch's own change
const commit = git('merge-base', 'HEAD', ref);

const home = mkdtempSync(join(tmpdir(), 'grade-change-'));
const tree = join(home, 'base');

/** The grades of the game in `cwd`. The sweep exits 1 when it has findings and still writes them; without a file it broke. */
const sweep = (cwd: string, out: string) =>
  new Promise<SweepSummary>((done, fail) => {
    const child = spawn(process.execPath, [...process.execArgv, 'tools/analysis/autoplay-sweep-cli.ts', '--runs', '10', '--json', out], { cwd, stdio: ['ignore', 'ignore', 'inherit'] });
    child.on('error', fail);
    child.on('close', () => {
      if (existsSync(out)) done(JSON.parse(readFileSync(out, 'utf-8')) as SweepSummary);
      else fail(new Error(`the sweep in ${cwd} wrote no grades`));
    });
  });

try {
  git('worktree', 'add', '--detach', tree, commit);
  symlinkSync(resolve('node_modules'), join(tree, 'node_modules'));
  const swept = await Promise.allSettled([sweep(tree, join(home, 'base.json')), sweep('.', join(home, 'branch.json'))]);
  const [base, branch] = swept.map((s) => {
    if (s.status === 'rejected') throw s.reason;
    return s.value;
  });
  process.stdout.write(gradeChange(base!, branch!));
} finally {
  if (existsSync(tree)) git('worktree', 'remove', '--force', tree);
  rmSync(home, { recursive: true, force: true });
}
