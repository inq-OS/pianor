// Simulated students through the placing round (ft_1_74). Usage:
//   npx tsx tools/analysis/placing-trial-cli.ts [--runs 40] [--rounds 1] [--seed 1] [--jobs N] [--offers]
// Each kind of student plays the round `runs` times (with --rounds 2 again on another day, from the levels given), on tunes
// the phrase generator makes: the levels given beside the levels read, the minutes, and how often a level was too high.
// --offers: instead, on which day Kiur would offer the round to each kind of student playing the approved pieces of
// the first two weeks, easiest first.
import { readdirSync, readFileSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import type { PhraseSource, ServedPhrase } from '../../src/core/autoplay';
import { placedLadders } from '../../src/core/placing';
import { Random } from '../../src/core/random';
import { loadLadders } from '../piece/ladders';
import { pieceChart } from './labelledSet';
import { runParts } from './parts';
import { offerTrial, placingStudents, placingTrial, renderOfferTrial, renderPlacingTrial } from './placingTrial';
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

/** The approved pieces of the first two weeks, three a day: later ones are concert pieces a new student does not play. */
const OFFER_PIECES = 42;

const seed = count('seed', 1);
const ladders = loadLadders('content/ladders');

if (args.includes('--offers') && args.includes('--part')) {
  const pieces = readdirSync('content/pieces', { withFileTypes: true }).filter((d) => d.isDirectory()).sort((a, b) => (a.name < b.name ? -1 : 1)).flatMap(({ name }) => {
    const meta = JSON.parse(readFileSync(`content/pieces/${name}/piece.meta.json`, 'utf8')) as { level: number; status: string };
    const chart = meta.status === 'approved' ? pieceChart(name) : null;
    return chart ? [{ level: meta.level, chart }] : [];
  }).sort((a, b) => a.level - b.level).map((p) => p.chart);
  const student = placingStudents(ladders).filter((s) => s.name === arg('part', ''));
  process.stdout.write(JSON.stringify(offerTrial(pieces.slice(0, OFFER_PIECES), ladders, student, count('runs', 40), seed)));
} else if (args.includes('--offers')) {
  const parts = await runParts([...process.execArgv, process.argv[1]!, ...args], placingStudents(ladders).map((s) => s.name), count('jobs', availableParallelism()));
  process.stdout.write(`${renderOfferTrial([...parts.values()].flat() as ReturnType<typeof offerTrial>)}\n`);
} else if (args.includes('--part')) {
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
