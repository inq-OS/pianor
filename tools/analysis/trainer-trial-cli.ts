// The trainers that choose their next question by need (ft_0_17.AC15), as simulated learners meet them. Usage:
//   npx tsx tools/analysis/trainer-trial-cli.ts [--learners 24] [--days 40] [--answers 40] [--away 21] [--seed 1] [--numbers file]
// The note trainer climbs the reading ladder from nothing; the chord and the ear trainer stay on one step each. Every line is
// lived twice, chosen evenly and chosen by need. Read it only where the three theories of memory agree; the learners are invented.
import { LEARNER_THEORIES, trialChordTrainer, trialEarTrainer, trialNoteTrainer, type TrainerTrial } from '../../src/core/autoplay';
import { loadChordContent } from '../../src/core/trainer/chordTrainer';
import { loadEarLevels } from '../../src/core/trainer/earLevels';
import chordsJson from '../../content/trainer/chords.json';
import earJson from '../../content/trainer/ear-levels.json';
import { loadLadders } from '../piece/ladders';
import { numbersFile, readNumbers } from './learnerFiles';
import { percent, table, THEORY_NAME } from './learnerTrial';

const args = process.argv.slice(2);
const count = (name: string, fallback: number) => {
  const at = args.indexOf(`--${name}`), value = at < 0 ? fallback : Number(args[at + 1]);
  if (!Number.isInteger(value) || value < 1) throw new Error(`--${name} takes a whole number from 1`);
  return value;
};
/** A step's days: a set is lived for fewer days than the whole ladder, or everything in it is known either way. */
const SET_DAYS_SHARE = 0.25;

const options = { numbers: readNumbers(numbersFile(args)), learners: count('learners', 24), days: count('days', 40), answers: count('answers', 40), away: count('away', 21), seed: count('seed', 1) };
const onSet = { ...options, days: Math.max(1, Math.round(options.days * SET_DAYS_SHARE)) };
const chords = loadChordContent(chordsJson), ears = loadEarLevels(earJson).levels;
const started = Date.now();
const trials: [string, TrainerTrial][] = [
  [`The note trainer from nothing, ${options.days} days`, trialNoteTrainer(loadLadders('content/ladders'), options)],
  ...chords.steps.map((step, i): [string, TrainerTrial] => [`Chords, step ${step.id}, ${onSet.days} days`, trialChordTrainer(chords, i, onSet)]),
  ...ears.map((row, i): [string, TrainerTrial] => [`Ear, step ${i + 1}, ${onSet.days} days`, trialEarTrainer(row, onSet)]),
];
const cell = (t: TrainerTrial, show: (row: TrainerTrial['byNeed']['fading']) => string) => LEARNER_THEORIES.map((theory) => `${show(t.evenly[theory])} → ${show(t.byNeed[theory])}`);

process.stdout.write([
  '# The trainers, chosen evenly → by need', '', `${options.learners} learners a theory of memory, ${options.answers} answers a day.`, '',
  ...trials.flatMap(([name, t]) => [`## ${name} (${t.things} things): by need helps: ${t.helps}`, '', ...table(['', ...LEARNER_THEORIES.map((theory) => THEORY_NAME[theory])], [
    ['right at the first try, all things', ...cell(t, (r) => percent(r.right))],
    [`the same ${options.away} days later`, ...cell(t, (r) => percent(r.rightLater))],
    ['known at the end', ...cell(t, (r) => r.known.toFixed(1))],
    [`known ${options.away} days later`, ...cell(t, (r) => r.later.toFixed(1))],
    ['missed', ...cell(t, (r) => percent(r.missed))],
    ...(t.byNeed.fading.level > 0 ? [['reading levels reached', ...cell(t, (r) => r.level.toFixed(1))]] : []),
    ['answers a round', ...cell(t, (r) => r.round.toFixed(0))],
  ])]),
  `${((Date.now() - started) / 1000).toFixed(0)} s.`, '',
].join('\n'));
