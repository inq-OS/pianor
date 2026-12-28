// The rhythm trainer (ft_1_78) as simulated players and learners meet it. Usage:
//   npx tsx tools/analysis/rhythm-trial-cli.ts [--learners 24] [--days 40] [--rounds 3] [--seed 1] [--numbers file] [--set spreadMsKnown=140] [--away 21] [--learners-only]
// Every bar it asks, rounds of longer rhythms made of them and rounds for both hands, and rounds of every shipped piece, are tapped in each likely way, right and wrong, in every step at three tempi: a right one not counted or a
// mistake that counted is a finding (exit code 1). Then learners who learn and forget (ft_1_71) live weeks with it, and the
// report says whether the level it asks keeps to what they know; read it only where the three theories agree.
import { LEARNER_THEORIES, RIGHT_WAYS, rhythmWays, trialRhythm, withLearnerNumbers, WRONG_WAYS } from '../../src/core/autoplay';
import { Random } from '../../src/core/random';
import { askBar, askedLevels, HANDS_WAYS, metersAt, hasRhythms, placesFor, RHYTHM_HANDS, RHYTHM_LENGTHS, RHYTHM_STEPS, RhythmRound, roundBars } from '../../src/core/rhythm';
import { loadLadders } from '../piece/ladders';
import { loadPieceCharts, loadRhythmBars } from '../piece/rhythm';
import { numbersFile, readNumbers } from './learnerFiles';
import { percent, table, THEORY_NAME } from './learnerTrial';

const args = process.argv.slice(2);
const count = (name: string, fallback: number) => {
  const at = args.indexOf(`--${name}`), value = at < 0 ? fallback : Number(args[at + 1]);
  if (!Number.isInteger(value) || value < 1) throw new Error(`--${name} takes a whole number from 1`);
  return value;
};
const TEMPI = [60, 90, 120];
/** Rounds of longer rhythms for each level, meter and length. */
const LONG_ROUNDS = 5;
/** Rounds of both hands for each level, meter, length and way. */
const BOTH_ROUNDS = 2;

const started = Date.now(), seed = count('seed', 1), bars = loadRhythmBars(), top = askedLevels(bars).at(-1)!;
const questions = bars.filter((bar) => bar.level <= top).flatMap((bar) => RHYTHM_STEPS.map((step) => askBar(step, bar, 'RH', TEMPI[0]!, placesFor('RH', () => true)[0]!, new Random(bar.id))));
// and the longer rhythms made of them: rounds of two and of four bars at every level, in each of its meters
const places = { RH: placesFor('RH', () => true), LH: placesFor('LH', () => true) };
const longer = askedLevels(bars).flatMap((level) => metersAt(bars, level).flatMap((meter) => ([2, 4] as const).flatMap((length) => Array.from({ length: LONG_ROUNDS }, (_, i) =>
  roundBars(bars, { level, meter, bars: length, hands: 'RH', bpm: TEMPI[0]!, seed: `${seed}/${i}`, places })).flat())));
// and both hands at once, in each way they go together
const both = askedLevels(bars).flatMap((level) => metersAt(bars, level).flatMap((meter) => HANDS_WAYS.flatMap((way) => ([1, 2, 4] as const).flatMap((length) => Array.from({ length: BOTH_ROUNDS }, (_, i) =>
  roundBars(bars, { level, meter, bars: length, hands: 'both', ways: [way, way], bpm: TEMPI[0]!, seed: `${seed}/${i}`, places })).flat()))));
// and what the pieces hold, each once
const pieces = loadPieceCharts().filter(hasRhythms), ofPieces = [...new Map(pieces.flatMap((piece) => RHYTHM_HANDS.flatMap((hands) => RHYTHM_LENGTHS.flatMap((length) =>
  new RhythmRound(bars, { level: 1, piece, bars: length, hands, bpm: TEMPI[0]!, seed: `${seed}`, places }).questions))).map((q) => [`${q.step} ${q.hands ? `${q.hands.RH.bar.id}/${q.hands.LH.bar.id}` : q.bar.id}`, q])).values()];
const findings = args.includes('--learners-only') ? [] : rhythmWays([...questions, ...longer, ...both, ...ofPieces], TEMPI, seed);

const options = { numbers: withLearnerNumbers(readNumbers(numbersFile(args)), args.filter((_, i) => args[i - 1] === '--set')), learners: count('learners', 24), days: count('days', 40), rounds: count('rounds', 3), seed, ...(args.includes('--away') ? { away: count('away', 21) } : {}) };
const trial = trialRhythm(bars, loadLadders('content/ladders').find((l) => l.id === 'values')!, options);
const each = (cell: (row: (typeof trial.rows)['fading']) => string) => LEARNER_THEORIES.map((theory) => cell(trial.rows[theory]));

process.stdout.write([
  '# The rhythm trainer, played by simulated players', '',
  `${questions.length} bars and ${longer.length} rhythms of two and four, ${both.length} for both hands and ${ofPieces.length} of ${pieces.length} pieces, each tapped in ${Object.keys(RIGHT_WAYS).length} likely right ways and ${Object.keys(WRONG_WAYS).length} likely wrong ones at ${TEMPI.join(', ')}.`, '',
  args.includes('--learners-only') ? 'The ways of tapping were not run.' : findings.length === 0 ? 'No findings: every right way counted, no mistake did.' : `## ${findings.length} findings`, '',
  ...findings.slice(0, 200).map((f) => `- ${f.piece}: ${f.detail}`),
  `## ${options.learners} learners a theory of memory, ${options.rounds} rounds a day for ${options.days} days${options.away ? `, ${options.away} days away before the last two weeks` : ''}`, '',
  ...table(['', ...LEARNER_THEORIES.map((t) => THEORY_NAME[t])], [
    [`level asked / first one not known, of ${trial.levels}`, ...each((r) => `${r.asked.toFixed(1)} / ${r.due.toFixed(1)}`)],
    ['two or more too high / too low', ...each((r) => `${percent(r.farOver)} / ${percent(r.farUnder)}`)],
    ['levels known a week later', ...each((r) => r.known.toFixed(1))],
    ['times sent back a level', ...each((r) => r.backs.toFixed(1))],
    ['sounds right, first week / last', ...each((r) => `${percent(r.rightFirst)} / ${percent(r.rightLast)}`)],
    ['rounds counted, last week', ...each((r) => percent(r.counted))],
  ]),
  `Rises with practice: ${trial.rises}. Asks too high: ${trial.tooHigh}. Holds back: ${trial.heldBack}.`,
  `${((Date.now() - started) / 1000).toFixed(0)} s.`, '',
].join('\n'));
process.exitCode = findings.length > 0 ? 1 : 0;
