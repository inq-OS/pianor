/**
 * `npm run todo`: the work tags of the docs (d116). With no option the counts and the change over a week; `--list`
 * prints the tags, narrowed by `--kind`, `--release`, `--painter`, `--in <text of the path>`, `--oldest <n>` (by the
 * commit that last wrote their line); `--waiting` those that name a feature they wait on, with how far it is built;
 * `--since <commit or date>` sets what the change is counted from.
 */
import { execFileSync } from 'node:child_process';
import { readItems } from './generate.ts';
import { loadRepo } from './repo.ts';
import { itemsIn, label, netChange, oddTags, tally, waitsOn, type TagItem } from './todo.ts';

const args = process.argv.slice(2);
const has = (name: string) => args.includes(`--${name}`);
const value = (name: string) => (has(name) ? args[args.indexOf(`--${name}`) + 1] : undefined);
const git = (...a: string[]) => execFileSync('git', a, { encoding: 'utf8', maxBuffer: 256 * 1024 * 1024, stdio: ['ignore', 'pipe', 'ignore'] });
const isDoc = (path: string) => /^(docs|projects)\/.*\.md$/.test(path);

const repo = loadRepo(process.cwd());
const all = [...repo.paths].filter(isDoc).sort().flatMap((path) => itemsIn(path, repo.read(path) ?? ''));

const age = new Map(git('rev-list', '--reverse', 'HEAD').split('\n').map((commit, n) => [commit, n] as const));

/** The commit that last wrote each line of a file, by line number; one not committed yet counts as the newest. */
function writtenBy(file: string): Map<number, string> {
  return new Map(git('blame', '--line-porcelain', '--', file).split('\n').flatMap((row) => {
    const head = /^([0-9a-f]{40}) \d+ (\d+)/.exec(row);
    return head ? [[Number(head[2]), head[1]!] as const] : [];
  }));
}

const print = (i: TagItem, before = '') => console.log(`${before}${i.file}:${i.line}: ${label(i)}: ${i.text}`);

if (has('list') || has('oldest') || has('waiting')) {
  const kept = all.filter(
    (i) =>
      (!has('kind') || i.kind === value('kind')) &&
      (!has('release') || i.release === value('release')) &&
      (!has('painter') || i.who === 'painter') &&
      (!has('in') || i.file.includes(value('in') ?? '')),
  );
  if (has('waiting')) {
    const built = new Map(readItems(repo).flatMap((f) => (typeof f.meta?.['completeness'] === 'number' ? [[f.fileId, f.meta['completeness']] as const] : [])));
    for (const i of kept) {
      const on = waitsOn(i);
      if (on.length > 0) print(i, `[${on.map((id) => `${id} ${built.get(id) ?? '?'}%`).join(', ')}] `);
    }
  } else if (has('oldest')) {
    const byFile = new Map([...new Set(kept.map((i) => i.file))].map((f) => [f, writtenBy(f)]));
    const aged = kept.map((i) => {
      const commit = byFile.get(i.file)?.get(i.line) ?? '';
      return { i, commit, n: age.get(commit) ?? Infinity };
    });
    aged.sort((a, b) => a.n - b.n);
    for (const { i, commit } of aged.slice(0, Number(value('oldest')) || 20)) print(i, `${commit.slice(0, 7)} `);
  } else for (const i of kept) print(i);
  process.exit(0);
}

for (const [name, n] of tally(all)) console.log(`${String(n).padStart(4)}  ${name}`);
console.log(`${String(all.length).padStart(4)}  in all`);
const odd = [...repo.paths].filter(isDoc).sort().flatMap((path) => oddTags(path, repo.read(path) ?? ''));
if (odd.length > 0) console.log(`${String(odd.length).padStart(4)}  not counted, a tag in a code span or with no colon: ${odd.join(' ')}`);

const since = value('since') ?? '7 days ago';
try {
  let commit: string;
  try {
    commit = git('rev-parse', '--verify', `${since}^{commit}`).trim();
  } catch {
    commit = git('rev-list', '-1', `--before=${since}`, 'HEAD').trim();
  }
  const then = git('ls-tree', '-r', '--name-only', commit, '--', 'docs', 'projects').split('\n').filter(isDoc).flatMap((path) => itemsIn(path, git('show', `${commit}:${path}`)));
  const { added, gone } = netChange(then, all);
  console.log(`since ${since} (${commit.slice(0, 7)}): ${then.length} then, ${added.length} new or reworded, ${gone.length} gone or reworded`);
} catch {
  console.log(`since ${since}: not in this checkout (a shallow clone: git fetch --unshallow)`);
}
