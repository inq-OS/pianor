// How well the game tells what a student knows (core_12, core_14), on simulated learners. Usage:
//   npx tsx tools/analysis/known-trial-cli.ts [--learners 300] [--seed 1] [--numbers file] [--set name=value]...
//     [--retain atLeast/below/by] [--practised firstTry/share/last] [--recent items/records]
// The last three try other numbers than the game's. Choose on one seed and one set of numbers, then judge on another seed with
// the learners' numbers set otherwise (--seed 50001 --set slipShare=0.04 --set startRight=0.5). The learners are invented, or
// fitted to a player with --numbers.
import evaluationJson from '../../content/curriculum/evaluation.json';
import knowledgeJson from '../../content/curriculum/knowledge.json';
import skillsJson from '../../content/curriculum/skills.json';
import { LEARNER_THEORIES, trialPractised, trialRetained, withLearnerNumbers, type ByTheory } from '../../src/core/autoplay';
import { parseEvaluationRules } from '../../src/core/curriculum/evaluate';
import { loadLadderRules } from '../../src/core/knowledge/ladder';
import { numbersFile, readNumbers } from './learnerFiles';
import { percent, table, THEORY_NAME } from './learnerTrial';

const args = process.argv.slice(2);
const values = (name: string) => args.flatMap((a, i) => (a === `--${name}` ? [args[i + 1] ?? ''] : []));
const numbers = (name: string, count: number): number[] | null => {
  const text = values(name)[0];
  if (text === undefined) return null;
  const all = text.split('/').map(Number);
  if (all.length !== count || all.some((n) => !Number.isFinite(n))) throw new Error(`--${name} takes ${count} number${count > 1 ? 's with / between' : ''}, not ${text}`);
  return all;
};

const options = { numbers: withLearnerNumbers(readNumbers(numbersFile(args)), values('set')), learners: numbers('learners', 1)?.[0] ?? 300, seed: numbers('seed', 1)?.[0] ?? 1 };
const evaluation = parseEvaluationRules(evaluationJson), ladder = loadLadderRules(knowledgeJson);
const retain = numbers('retain', 3), practised = numbers('practised', 3), recent = numbers('recent', 2);
const pieceRules = retain ? { ...evaluation, retain: { atLeast: retain[0]!, belowAtMost: retain[1]!, byAtMost: retain[2]! } } : evaluation;
const ladderRules = practised ? { ...ladder, practised: { ...ladder.practised, answers: { ...ladder.practised.answers, firstTry: practised[0]!, share: practised[1]!, last: practised[2]! } } } : ladder;
const window = recent ? { items: recent[0]!, records: recent[1]! } : skillsJson.recent;

const row = <T>(name: string, all: ByTheory<T>, show: (r: T) => string) => [name, ...LEARNER_THEORIES.map((theory) => show(all[theory]))];
const head = ['', ...LEARNER_THEORIES.map((theory) => THEORY_NAME[theory])];
const pieces = [85, 90].map((expected) => ({ expected, rows: trialRetained(expected, pieceRules, options) }));
const topic = trialPractised(80, ladderRules, window, options);

process.stdout.write([
  '# What the game says a student knows, against the truth', '', `${options.learners} learners a theory of memory. Read it only where the three agree.`, '',
  ...pieces.flatMap(({ expected, rows }) => [`## A piece called retained, expected level ${expected}`, '', ...table(head, [
    row('called wrongly', rows, (r) => percent(r.wrong)),
    row('plays late (middle, nine in ten)', rows, (r) => `${r.late}, ${r.lateMost}`),
    row('known, but not said', rows, (r) => percent(r.missed)),
  ])]),
  '## A topic called practised by its answers, true share 80%', '', ...table(head, [
    row('called wrongly', topic, (r) => percent(r.wrong)),
    row('answers late (middle, nine in ten)', topic, (r) => `${r.late}, ${r.lateMost}`),
    row("a skill axis's share: points off, to which side", topic, (r) => `${r.axisOff.toFixed(1)}, ${r.axisBias.toFixed(1)}`),
  ]), '',
].join('\n'));
