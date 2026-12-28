// Simulated learners taken through whole pieces by one of Learn's stages (ft_1_71): days and runs until it is won, how the
// piece goes the day after, and the steps that hold a learner, for the game's gate and for harder and gentler ones (Tempo as
// built only), or by Notes and Pulse one after the other or in turn (--stage orders, the game's gate). Usage:
//   npx tsx tools/analysis/piece-trial-cli.ts <piece id>... [--stage notes|pulse|tempo|orders] [--set name=value]... [--habit skipper|tired|quitter|name=value[,...]] [--numbers file] [--learners 8] [--days 60] [--first-sight 80] [--no-loop] [--seed 1] [--jobs N] [--json file] [--exports folder]
// --set gives one of the learner's numbers (content/dev/learners.json) another value, to see whether an answer hangs on it.
// --numbers takes them all from another file, such as those learner-fit-cli fits to a player.
// --habit takes learners who skip days, tire or give up (src/core/autoplay/habits.ts); learner-fit-cli tells a player's own.
// --no-loop leaves out the loops of what will not come (ft_1_32 rules 24 and 26, in --stage orders ft_1_64 rule 19 too), to hold the game against itself.
// --first-sight is the percent of a piece the middle learner reads right when it is new. --exports writes what each learner of
// the game's gate played as a player's export, which play-difficulty-cli --simulated and the other reports of real play read.
import { mkdirSync, writeFileSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { join } from 'node:path';
import { byTheory, GAME_GATE, habitsNamed, LEARN_GATES, learnPiece, LEARNER_THEORIES, pieceTrialOf, PIECE_TRIAL_RULES, STAGE_ORDERS, trialGate, trialOrder, trialPulse, trialTempo, withLearnerNumbers, type GateTrial, type LearnerTheory, type LearnGate, type PieceTrial, type StageOrder, type TempoTrialRow } from '../../src/core/autoplay';
import { pieceChart } from './labelledSet';
import { numbersFile, readNumbers } from './learnerFiles';
import { runParts } from './parts';
import { renderOrders, renderPieces, renderTempo, type OrderTrial } from './pieceTrialPage';

const args = process.argv.slice(2);
const FLAGS = ['stage', 'set', 'numbers', 'learners', 'days', 'first-sight', 'seed', 'jobs', 'json', 'exports', 'part', 'no-loop', 'habit'];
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
const pieces = args.filter((a, i) => !a.startsWith('--') && (!args[i - 1]?.startsWith('--') || args[i - 1] === '--no-loop'));
if (pieces.length === 0) throw new Error('name at least one piece, such as burgmuller-op100-02-arabesque');
const stage = arg('stage', 'notes');
if (!['notes', 'pulse', 'tempo', 'orders'].includes(stage)) throw new Error(`--stage takes notes, pulse, tempo or orders, not ${stage}`);
if (args.includes('--exports') && stage !== 'notes') throw new Error('--exports goes with the Notes stage');
if (args.includes('--habit') && stage === 'tempo') throw new Error('--habit goes with every stage but Tempo');
const habit = arg('habit', '');
const set = args.filter((_, i) => args[i - 1] === '--set');
const setup = { set, habit, habits: habit ? habitsNamed(habit) : {}, noteLoop: !args.includes('--no-loop'), learners: count('learners', 8), seed: count('seed', 1), days: count('days', 60), firstSight: count('first-sight', 100 * PIECE_TRIAL_RULES.firstSight) / 100 };
const numbers = withLearnerNumbers(readNumbers(numbersFile(args)), set);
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
      const { log } = learnPiece(chartOf(piece), { ...setup, pieceId: piece, numbers, theory, seed, gate: GAME_GATE });
      writeFileSync(join(folder, `simulated-${piece}-${theory}-${seed}.json`), JSON.stringify({ format: 'pianor-profile', exportVersion: 2, documents: { practiceLog: { bars: log } } }));
    }
  }
}

/** One part of the work: a piece by one gate, by one order of the stages, or by one theory for Tempo, whose gate is not in question. */
function part(piece: string, what: string): unknown {
  const options = { ...setup, pieceId: piece, numbers };
  if (what === 'exports') return writeExports(arg('exports', ''), piece) ?? null;
  if (stage === 'tempo') return trialTempo(chartOf(piece), what as LearnerTheory, options);
  if (stage === 'orders') return trialOrder(chartOf(piece), what as StageOrder, options);
  return (stage === 'pulse' ? trialPulse : trialGate)(chartOf(piece), what as LearnGate, options);
}

if (args.includes('--part')) {
  const [piece, what] = arg('part', '').split(' ') as [string, string];
  process.stdout.write(JSON.stringify(part(piece, what)));
} else {
  const started = Date.now();
  pieces.forEach(chartOf);
  // perfect runs take the most: first, so no core waits for it at the end
  const whats = stage === 'tempo' ? LEARNER_THEORIES : stage === 'orders' ? STAGE_ORDERS : [...(args.includes('--exports') ? ['exports'] : []), ...LEARN_GATES];
  const done = await runParts([...process.execArgv, process.argv[1]!, ...args], whats.flatMap((what) => pieces.map((piece) => `${piece} ${what}`)), count('jobs', availableParallelism()));
  const tempo = () => pieces.map((piece) => ({ piece, rows: byTheory((theory) => done.get(`${piece} ${theory}`) as TempoTrialRow) }));
  const gated = () => pieces.map((piece): PieceTrial => pieceTrialOf(chartOf(piece), piece, Object.fromEntries(LEARN_GATES.map((gate) => [gate, done.get(`${piece} ${gate}`) as GateTrial])) as PieceTrial['gates']));
  const ordered = () => pieces.map((piece) => ({ piece, orders: Object.fromEntries(STAGE_ORDERS.map((order) => [order, done.get(`${piece} ${order}`)])) as OrderTrial['orders'] }));
  const trials = stage === 'tempo' ? tempo() : stage === 'orders' ? ordered() : gated();
  if (args.includes('--json')) writeFileSync(arg('json', 'test-logs/piece-trial.json'), JSON.stringify({ setup, stage, trials }));
  const page = stage === 'tempo' ? renderTempo(setup, trials as ReturnType<typeof tempo>) : stage === 'orders' ? renderOrders(setup, trials as OrderTrial[]) : renderPieces(setup, trials as PieceTrial[], stage as 'notes' | 'pulse');
  process.stdout.write(`${page}\n${((Date.now() - started) / 1000).toFixed(0)} s.\n`);
}
