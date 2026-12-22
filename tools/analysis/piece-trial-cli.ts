// Simulated learners taken through whole pieces by Learn's Notes stage (ft_1_71): days and runs until a piece is learned, how
// it goes the day after, and the steps that hold a learner, for the gate as built and for the accuracy lines. Usage:
//   npx tsx tools/analysis/piece-trial-cli.ts <piece id>... [--learners 8] [--days 60] [--first-sight 80] [--seed 1] [--jobs N] [--json file] [--exports folder]
// --first-sight is the percent of a piece the middle learner reads right when it is new. --exports writes what each learner of
// the gate as built played as a player's export, which play-difficulty-cli --simulated and the other reports of real play read.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { join } from 'node:path';
import { LEARN_GATES, learnPiece, LEARNER_THEORIES, loadLearnerNumbers, pieceTrialOf, PIECE_TRIAL_RULES, trialGate, type GateTrial, type LearnGate, type PieceTrial } from '../../src/core/autoplay';
import { pieceChart } from './labelledSet';
import { runParts } from './parts';
import { renderPieces } from './pieceTrialPage';

const args = process.argv.slice(2);
const FLAGS = ['learners', 'days', 'first-sight', 'seed', 'jobs', 'json', 'exports', 'part'];
const arg = (name: string, fallback: string) => {
  const at = args.indexOf(`--${name}`);
  return at >= 0 && args[at + 1] ? args[at + 1]! : fallback;
};
const count = (name: string, fallback: number) => {
  const value = Number(arg(name, String(fallback)));
  if (!Number.isInteger(value) || value < 1) throw new Error(`--${name} takes a whole number from 1, not ${arg(name, '')}`);
  return value;
};
const unknown = args.find((a) => a.startsWith('--') && !FLAGS.includes(a.slice(2)));
if (unknown) throw new Error(`no option ${unknown}`);
const pieces = args.filter((a, i) => !a.startsWith('--') && !args[i - 1]?.startsWith('--'));
if (pieces.length === 0) throw new Error('name at least one piece, such as burgmuller-op100-02-arabesque');
const setup = { learners: count('learners', 8), seed: count('seed', 1), days: count('days', 60), firstSight: count('first-sight', 100 * PIECE_TRIAL_RULES.firstSight) / 100 };
const numbers = loadLearnerNumbers(JSON.parse(readFileSync('content/dev/learners.json', 'utf-8')));
const chartOf = (id: string) => {
  const chart = pieceChart(id);
  if (!chart) throw new Error(`no piece ${id} in content/pieces or private/pieces`);
  return chart;
};

/** What a learner played, in the shape of a player's export. */
function writeExports(folder: string, piece: string): void {
  mkdirSync(folder, { recursive: true });
  for (const theory of LEARNER_THEORIES) {
    for (let seed = setup.seed; seed < setup.seed + setup.learners; seed++) {
      const { log } = learnPiece(chartOf(piece), { ...setup, pieceId: piece, numbers, theory, seed, gate: 'perfect' });
      writeFileSync(join(folder, `simulated-${piece}-${theory}-${seed}.json`), JSON.stringify({ format: 'pianor-profile', exportVersion: 2, documents: { practiceLog: { bars: log } } }));
    }
  }
}

if (args.includes('--part')) {
  const [piece, gate] = arg('part', '').split(' ') as [string, LearnGate | 'exports'];
  if (gate === 'exports') writeExports(arg('exports', ''), piece);
  process.stdout.write(JSON.stringify(gate === 'exports' ? null : trialGate(chartOf(piece), gate, { ...setup, pieceId: piece, numbers })));
} else {
  const started = Date.now();
  pieces.forEach(chartOf);
  // the gate as built takes the most runs: first, so no core waits for it at the end
  const ids = [...(args.includes('--exports') ? ['exports'] : []), ...LEARN_GATES].flatMap((gate) => pieces.map((piece) => `${piece} ${gate}`));
  const done = await runParts([...process.execArgv, process.argv[1]!, ...args], ids, count('jobs', availableParallelism()));
  const trials = pieces.map((piece): PieceTrial => pieceTrialOf(chartOf(piece), piece, Object.fromEntries(LEARN_GATES.map((gate) => [gate, done.get(`${piece} ${gate}`) as GateTrial])) as PieceTrial['gates']));
  if (args.includes('--json')) writeFileSync(arg('json', 'test-logs/piece-trial.json'), JSON.stringify({ setup, trials }));
  process.stdout.write(`${renderPieces(setup, trials)}\n${((Date.now() - started) / 1000).toFixed(0)} s.\n`);
}
