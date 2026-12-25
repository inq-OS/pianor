// Whether the levels tell reading from playing by heart (ft_1_51 rule 1). Usage:
//   npx tsx tools/analysis/by-heart-cli.ts [--days 60] [--learners 6] [--times 1,2,3,5]
// Simulated learners (ft_1_71) learn the pieces the suggestion leads a new student through, three days and ten plays a piece.
// One kind reads the staff at every play; the other plays by the hand's memory as soon as it carries them and reads only where
// it does not. Per kind and theory of memory: the level the game holds / the level truly read, when every play of a bar counts
// as reading and when only its first plays do. Invented learners: read a direction, not a number.
import { Learner, LEARNER_THEORIES } from '../../src/core/autoplay';
import { stepItems } from '../../src/core/autoplay/served';
import { readingBranches, recordItemsOf, riseLevel, type Ladder } from '../../src/core/concepts';
import { mulberry32 } from '../../src/core/random';
import { suggestToday } from '../../src/core/suggest';
import { emptyRecord, keepAnswers } from '../../src/core/trainer/practiceRecord';
import type { ItemAnswer } from '../../src/core/trainer/noteBook';
import { loadLadders } from '../piece/ladders';
import { NUMBERS_HOME, readNumbers } from './learnerFiles';
import { table } from './learnerTrial';
import { offeredPieces } from './suggestTrial';

const args = process.argv.slice(2);
const arg = (name: string, fallback: string) => (args.includes(`--${name}`) ? args[args.indexOf(`--${name}`) + 1] ?? fallback : fallback);
const days = Number(arg('days', '60')), learners = Number(arg('learners', '6'));
const times = [Infinity, ...arg('times', '1,2,3,5').split(',').map(Number)];

/** Plays of the piece in hand on each of its days, and how the hand learns it. `AX-3 provisional`: invented. */
const PLAYS = [4, 3, 3], HAND = { forgets: 0.6, most: 0.98, right: 0.98 } as const;
const iso = (day: number) => new Date(Date.UTC(2000, 0, 1, 12) + day * 86_400_000).toISOString();
const mean = (values: readonly number[]) => values.reduce((a, b) => a + b, 0) / values.length;

const ladders = loadLadders('content/ladders'), numbers = readNumbers(NUMBERS_HOME), offered = offeredPieces(ladders);
const branches = readingBranches(ladders.filter((l) => l.kind === 'reading'));
const values = ladders.find((l) => l.id === 'values')!, intervals = ladders.find((l) => l.id === 'intervals')!;
const levelled = new Set(ladders.filter((l) => l.kind !== 'hands').map((l) => l.id));

/** What each step of the pieces asks, in the order a new student is led through them. */
const known = new Set<string>();
const pieces = Array.from({ length: Math.ceil(days / PLAYS.length) }, () => {
  const { piece } = suggestToday({ offered, levels: {}, levelled, known, won: known, log: [], today: '1999-01-01' })!.shown;
  known.add(piece);
  const { chart } = offered.find((p) => p.id === piece)!;
  return [branches[0]!, values, intervals].flatMap((ladder) => stepItems(chart, ladder)).flat();
});

/** One learner's levels held and read: the notes over all branches, the note values, the steps. */
function live(seed: number, theory: (typeof LEARNER_THEORIES)[number], alwaysReads: boolean, counted: number): number[] {
  const learner = new Learner(numbers, { theory, seed }), random = mulberry32(seed * 7919 + 5);
  const levels: Record<string, number> = {}, asked = new Set<string>();
  let record = emptyRecord();
  for (let day = 0; day < days; day++) {
    const items = pieces[Math.floor(day / PLAYS.length)]!, nth = day % PLAYS.length;
    const before = PLAYS.slice(0, nth).reduce((a, b) => a + b, 0);
    for (let play = 0; play < PLAYS[nth]!; play++) {
      const byHand = before + play === 0 ? 0 : Math.min(HAND.most, 1 - HAND.forgets ** (before + play)), at = day + 0.003 * play;
      const answers: ItemAnswer[] = [];
      for (const item of items) {
        asked.add(item);
        const hand = random() < byHand;
        answers.push({ item, firstTry: random() < (hand ? HAND.right : learner.right(item, at)) });
        if (alwaysReads || !hand) learner.practise([item], at);
      }
      if (before + play < counted) record = keepAnswers(record, answers, iso(day), (at) => at.slice(0, 10));
    }
    for (const ladder of [...branches, values, intervals]) levels[ladder.id] = riseLevel(ladder, record, levels[ladder.id] ?? 0, ladders);
  }
  const read = (ladder: Ladder) => {
    const stop = ladder.levels.find((at) => !recordItemsOf(at.rule).every((item) => asked.has(item) && learner.knows(item, days)));
    return (stop?.level ?? ladder.levels.length + 1) - 1;
  };
  const all = (of: (ladder: Ladder) => number) => branches.reduce((sum, ladder) => sum + of(ladder), 0);
  return [all((l) => levels[l.id]!), all(read), levels[values.id]!, read(values), levels[intervals.id]!, read(intervals)];
}

const rows = [false, true].flatMap((alwaysReads) => times.map((counted) => [
  alwaysReads ? 'reads at every play' : 'by the hand\'s memory', counted === Infinity ? 'every play' : `the first ${counted}`,
  ...LEARNER_THEORIES.map((theory) => {
    const lives = Array.from({ length: learners }, (_, i) => live(i + 1, theory, alwaysReads, counted));
    const of = (k: number) => mean(lives.map((l) => l[k]!)).toFixed(1);
    return `notes ${of(0)}/${of(1)}, values ${of(2)}/${of(3)}, steps ${of(4)}/${of(5)}`;
  }),
]));
process.stdout.write(`${[`# The level held / the level read after ${days} days and ${pieces.length} pieces, ${learners} learners a cell`, '', ...table(['plays', 'counted as reading', 'fades gradually', 'quick and slow store', 'known or not'], rows)].join('\n')}\n`);
