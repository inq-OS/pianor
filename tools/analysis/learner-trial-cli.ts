// Simulated learners who learn and forget, living weeks with the game's own rules (ft_1_71). Usage:
//   npx tsx tools/analysis/learner-trial-cli.ts [--ladder id[,id]] [--learners 8] [--days 40] [--away 21] [--back 14] [--seed 1] [--jobs N] [--json file] [--against origin/main]
// Every reading, values and intervals ladder is served to a crowd under each of three theories of memory, then the note drill
// is held against other ways of asking. --against <ref> runs the same learners on that ref too and says what moved.
// An answer is given only where the three agree; `split` needs real play.
import { execFileSync, spawn } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { availableParallelism, tmpdir } from 'node:os';
import { join, resolve as pathOf } from 'node:path';
import { loadLearnerNumbers, trialDrill, trialLevels, type DrillTrial, type LevelTrial } from '../../src/core/autoplay';
import { loadLadders } from '../piece/ladders';
import { renderComparison, renderTrial, type TrialReport } from './learnerTrial';
import { pooledSource } from './pooledSource';

const args = process.argv.slice(2);
const arg = (name: string, fallback: string) => {
  const at = args.indexOf(`--${name}`);
  return at >= 0 && args[at + 1] ? args[at + 1]! : fallback;
};
const count = (name: string, fallback: number) => {
  const value = Number(arg(name, String(fallback)));
  if (!Number.isInteger(value) || value < 0) throw new Error(`--${name} takes a whole number, not ${arg(name, '')}`);
  return value;
};
const numbers = loadLearnerNumbers(JSON.parse(readFileSync(arg('numbers', 'content/dev/learners.json'), 'utf-8')));
const ladders = loadLadders('content/ladders');
const setup = { learners: count('learners', 8), seed: count('seed', 1), days: count('days', 40), away: count('away', 21), back: count('back', 14) };
/** Learners a theory in the drill's trial: it plays no phrase, so more cost little. */
const DRILL_LEARNERS = 60;

/** One part of the trial: a ladder's id, or `drill`. */
function part(id: string): LevelTrial | DrillTrial {
  if (id === 'drill') return trialDrill({ numbers, learners: DRILL_LEARNERS, seed: setup.seed, notes: 30, days: 60, addEvery: 3, away: 30 });
  const ladder = ladders.find((l) => l.id === id);
  if (!ladder) throw new Error(`no ladder ${id}: ${ladders.map((l) => l.id).join(', ')}`);
  return trialLevels(pooledSource(ladders, setup.seed), ladder, ladders, { ...setup, numbers, atLevel: 4, above: 2 });
}

/** This program again on one part, in its own process, so the parts run at once on every core. */
function worker(id: string): Promise<LevelTrial | DrillTrial> {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [...process.execArgv, process.argv[1]!, ...args, '--part', id], { stdio: ['ignore', 'pipe', 'inherit'] });
    const out: Buffer[] = [];
    child.stdout.on('data', (chunk: Buffer) => out.push(chunk));
    child.on('error', reject);
    child.on('close', (code) => (code === 0 ? resolve(JSON.parse(Buffer.concat(out).toString('utf-8')) as LevelTrial | DrillTrial) : reject(new Error(`the trial of ${id} stopped with code ${code}`))));
  });
}

/**
 * The same trial on another ref, in a worktree of its own that is taken away again: the ref's game, and this branch's learners
 * (`--numbers`), so only the game differs.
 */
function trialAt(ref: string): TrialReport {
  const git = (...a: string[]) => execFileSync('git', a, { encoding: 'utf-8', stdio: ['ignore', 'pipe', 'pipe'] });
  const home = mkdtempSync(join(tmpdir(), 'learner-trial-'));
  const tree = join(home, 'base');
  git('worktree', 'add', '--detach', tree, ref);
  try {
    if (!existsSync(join(tree, 'tools/analysis/learner-trial-cli.ts'))) throw new Error(`${ref} has no learner trial to compare with`);
    symlinkSync(pathOf('node_modules'), join(tree, 'node_modules'));
    const out = join(home, 'trial.json');
    const own = ['--against', '--json', '--numbers'];
    const kept = args.filter((a, i) => !own.includes(a) && !own.includes(args[i - 1] ?? ''));
    execFileSync(process.execPath, [...process.execArgv, 'tools/analysis/learner-trial-cli.ts', ...kept, '--numbers', pathOf(arg('numbers', 'content/dev/learners.json')), '--json', out], { cwd: tree, stdio: ['ignore', 'ignore', 'inherit'] });
    return JSON.parse(readFileSync(out, 'utf-8')) as TrialReport;
  } finally {
    git('worktree', 'remove', '--force', tree);
    rmSync(home, { recursive: true, force: true });
  }
}

if (args.includes('--part')) {
  process.stdout.write(JSON.stringify(part(arg('part', ''))));
} else {
  const started = Date.now();
  const asked = arg('ladder', '');
  const ids = asked ? asked.split(',') : ladders.filter((l) => l.kind === 'reading' || l.kind === 'values' || l.kind === 'intervals').map((l) => l.id);
  const parts = [...ids, ...(asked ? [] : ['drill'])];
  const done = new Map<string, LevelTrial | DrillTrial>();
  const waiting = [...parts];
  await Promise.all(Array.from({ length: Math.min(parts.length, Math.max(1, count('jobs', availableParallelism()))) }, async () => {
    for (let id = waiting.shift(); id !== undefined; id = waiting.shift()) done.set(id, await worker(id));
  }));
  const drill = done.get('drill') as DrillTrial | undefined;
  const report: TrialReport = { setup, levels: ids.map((id) => done.get(id) as LevelTrial), ...(drill ? { drill } : {}) };
  if (args.includes('--json')) writeFileSync(arg('json', 'test-logs/learner-trial.json'), JSON.stringify(report));
  const against = arg('against', '');
  if (against) process.stdout.write(`${renderComparison(trialAt(against), report, against)}\n`);
  process.stdout.write(`${renderTrial(report)}\n${((Date.now() - started) / 1000).toFixed(0)} s.\n`);
}
