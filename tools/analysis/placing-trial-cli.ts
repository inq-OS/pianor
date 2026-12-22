// Simulated students through the placing round (ft_1_74). Usage:
//   npx tsx tools/analysis/placing-trial-cli.ts [--runs 40] [--rounds 1] [--seed 1] [--jobs N]
// Each kind of student plays the round `runs` times (with --rounds 2 again on another day, from the levels given), on tunes
// the phrase generator makes: the levels given beside the levels read, the minutes, and how often a level was too high.
import { availableParallelism } from 'node:os';
import type { PhraseSource, ServedPhrase } from '../../src/core/autoplay';
import { placedLadders } from '../../src/core/placing';
import { Random } from '../../src/core/random';
import { loadLadders } from '../piece/ladders';
import { runParts } from './parts';
import { placingStudents, placingTrial, renderPlacingTrial } from './placingTrial';
import { pooledSource } from './pooledSource';

const args = process.argv.slice(2);
const arg = (name: string, fallback: string) => {
  const at = args.indexOf(`--${name}`);
  return at >= 0 && args[at + 1] ? args[at + 1]! : fallback;
};
const count = (name: string, fallback: number) => {
  const value = Number(arg(name, String(fallback)));
  if (!Number.isInteger(value) || value < 1) throw new Error(`--${name} takes a whole number from 1, not ${arg(name, '')}`);
  return value;
};
/** Tunes made a level, for the students to meet different ones. */
const POOL = 40;
/** The tunes of a ladder by level, made in a process of their own a ladder. */
type Pools = Record<string, readonly ServedPhrase[]>;

const seed = count('seed', 1);
const ladders = loadLadders('content/ladders');

if (args.includes('--part')) {
  const ladder = ladders.find((l) => l.id === arg('part', ''))!;
  const made = pooledSource(ladders, seed);
  process.stdout.write(JSON.stringify(Object.fromEntries(ladder.levels.map(({ level }) => [`${ladder.id}:${level}`, made({ ladder: ladder.id, level, count: POOL, seed: 'pool' })]))));
} else {
  const parts = await runParts([...process.execArgv, process.argv[1]!, ...args], placedLadders(ladders).map((l) => l.id), count('jobs', availableParallelism()));
  const pools = Object.assign({}, ...parts.values()) as Pools;
  const source: PhraseSource = ({ ladder, level, count: asked, seed: ask }) => {
    const pool = pools[`${ladder}:${level}`] ?? [];
    const from = new Random(ask).int(0, Math.max(0, pool.length - 1));
    return Array.from({ length: Math.min(asked, pool.length) }, (_, i) => pool[(from + i) % pool.length]!);
  };
  process.stdout.write(`${renderPlacingTrial(placingTrial(source, ladders, placingStudents(ladders), { runs: count('runs', 40), rounds: count('rounds', 1), seed }))}\n`);
}
