// How much of what lessons taught is still known after months, and how many cards a day that asks (core_15), on simulated
// learners. Usage:
//   npx tsx tools/analysis/recall-trial-cli.ts [--learners 25] [--seed 1] [--days 90] [--pace 3] [--visit 3] [--retention 0.9]
//     [--numbers file] [--set name=value]...
// Two ways of learning bound the truth: each question of a lesson learned for itself, or all of them as one idea. The last
// table has a student who plays the same piece every day, with every play counted as a review of its topics or only the first
// ones, while it is read. The learners are invented, or fitted to a player with --numbers: read it only where the three agree.
import { LEARNER_THEORIES, trialRecall, withLearnerNumbers, type ByTheory, type RecallTrialOptions, type RecallTrialRow } from '../../src/core/autoplay';
import { lessonCards } from '../../src/core/recall/cards';
import { recallCredit } from '../../src/core/recall/credit';
import { LESSONS, RECALL_CONFIG, TOPIC_GRAPH } from '../../src/game/lessonContent';
import { numbersFile, readNumbers } from './learnerFiles';
import { percent, table, THEORY_NAME } from './learnerTrial';

const args = process.argv.slice(2);
const values = (name: string) => args.flatMap((a, i) => (a === `--${name}` ? [args[i + 1] ?? ''] : []));
const number = (name: string, usual: number): number => {
  const text = values(name)[0];
  if (text !== undefined && (text === '' || !Number.isFinite(Number(text)))) throw new Error(`--${name} takes a number, not ${text}`);
  return text === undefined ? usual : Number(text);
};

const cards = LESSONS.flatMap((lesson) => lessonCards(lesson, new Date(0).toISOString(), 0));
/** What a plain piece in a sharp and a flat key for both hands asks: its reading, and the figures its hands play. */
const PIECE = ['B1', 'B2', 'B3', 'B4', 'B7', 'B8', 'D3', 'E3', 'E4', 'A6', 'P3', 'G5', 'G14', 'H13', 'C20'];
const inPiece = cards.filter((card) => PIECE.includes(card.topic));
const config = { ...RECALL_CONFIG, retention: number('retention', RECALL_CONFIG.retention) }, credit = recallCredit(TOPIC_GRAPH.encompasses, config);
const options: RecallTrialOptions = {
  numbers: withLearnerNumbers(readNumbers(numbersFile(args)), values('set')), learners: number('learners', 25), seed: number('seed', 1), days: number('days', 90),
  pace: number('pace', 3), visit: number('visit', 3), config, apart: true, ...(credit ? { credit } : {}),
};

const row = (name: string, all: ByTheory<RecallTrialRow>) => [name, ...LEARNER_THEORIES.map((theory) => `${percent(all[theory].right)}, ${all[theory].cards.toFixed(1)} / ${all[theory].cardsLate.toFixed(1)}, ${all[theory].waiting.toFixed(0)}`)];
const head = ['', ...LEARNER_THEORIES.map((theory) => THEORY_NAME[theory])];
const both = (name: string, from: typeof cards, more: Partial<RecallTrialOptions>) => [true, false].map((apart) => row(`${name}, ${apart ? 'each question for itself' : 'one idea a lesson'}`, trialRecall(from, { ...options, ...more, apart })));

process.stdout.write([
  `# What is kept of the lessons after ${options.days} days`, '',
  `${options.learners} learners a theory, ${options.pace} lessons a week. In a cell: right at the first try over all that the lessons taught, cards a day over all days / the last third, cards left waiting.`, '',
  ...table(head, [...both('never asked', cards, { visit: 0 }), ...both('as the game asks', cards, {})]),
  '## The lessons whose topics are in a piece played every day', '',
  ...table(head, [...both('every play is a review', inPiece, { piece: { topics: PIECE, credits: 'all' } }), ...both('only plays that read are', inPiece, { piece: { topics: PIECE, credits: 'read' } })]),
].join('\n'));
