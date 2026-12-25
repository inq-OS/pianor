// Which hand positions a character that asks reading should ask (ft_1_52 rule 11), on simulated learners who learn and forget
// (ft_1_71). Usage:
//   npx tsx tools/analysis/reading-ask-cli.ts [--ways lag,first,none] [--learners 24] [--days 40] [--away 21] [--trainer 20] [--seed 1] [--jobs N]
// Each day a learner answers --trainer questions of the note trainer, then plays two phrases made on the branches the way picks:
// `lag` is the game's own rule (`conceptClimbs`), the others its rivals. A way is better only where all three theories of memory agree.
import { availableParallelism } from 'node:os';
import { abilityGrade, answersOf, Learner, LEARNER_THEORIES, levelRead, playPiece, type LearnerTheory } from '../../src/core/autoplay';
import type { Chart } from '../../src/core/chart';
import { branchOpen, readingBranches, riseLevel } from '../../src/core/concepts';
import { EXCHANGE_RULES } from '../../src/core/exchange/answer';
import { conceptClimbs, madeRequests, READING, type Climb, type ConceptDef } from '../../src/core/exchange/concept';
import { buildSteps } from '../../src/core/judge';
import { flatExercisePay, QUICK_MS } from '../../src/core/progression/exercisePay';
import { mulberry32 } from '../../src/core/random';
import { AskByNeed } from '../../src/core/trainer/askByNeed';
import type { ItemAnswer } from '../../src/core/trainer/noteBook';
import { createRound, pressKey } from '../../src/core/trainer/noteTrainer';
import { emptyRecord, keepAnswers } from '../../src/core/trainer/practiceRecord';
import { growingRange } from '../../src/core/trainer/readingRound';
import { loadLadders } from '../piece/ladders';
import { NUMBERS_HOME, readNumbers } from './learnerFiles';
import { runParts } from './parts';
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
const setup = { learners: count('learners', 24), days: count('days', 40), away: count('away', 21), trainer: count('trainer', 20), seed: count('seed', 1) };
const ladders = loadLadders('content/ladders'), branches = readingBranches(ladders), numbers = readNumbers(NUMBERS_HOME);
const concept: ConceptDef = { schemaVersion: 1, id: 'reading', ladder: READING, change: { kind: 'shift', arg: 4 }, carrier: 'scholar', madeQuestions: 2, aheadQuestions: 2 };

type Levels = Readonly<Record<string, number>>;
/** The branches a way climbs on a day, and how many of its two questions are one level ahead. */
interface Way { readonly says: string; readonly ahead: number; climbs(levels: Levels, day: number): readonly Climb[] }
const openNow = (levels: Levels): Climb[] => branches.filter((l) => branchOpen(l, levels) && (levels[l.id] ?? 0) < l.levels.length).map((l) => ({ ladder: l.id, level: levels[l.id] ?? 0, top: l.levels.length }));
const WAYS: Readonly<Record<string, Way>> = {
  none: { says: 'the note trainer alone', ahead: 0, climbs: () => [] },
  lag: { says: 'the two that lag most, the game\'s way', ahead: 2, climbs: (levels) => conceptClimbs(concept, ladders, levels)!.climbs },
  first: { says: 'the first open one, both ahead', ahead: 2, climbs: (levels) => openNow(levels).slice(0, 1) },
  level: { says: 'the first open one, one at the level', ahead: 1, climbs: (levels) => openNow(levels).slice(0, 1) },
  two: { says: 'the first two open ones', ahead: 2, climbs: (levels) => openNow(levels).slice(0, 2) },
  turns: { says: 'the open ones in turn, a day each', ahead: 2, climbs: (levels, day) => { const open = openNow(levels); return open.length === 0 ? [] : [open[day % open.length]!]; } },
};

const isoOf = (day: number) => new Date(Date.UTC(2000, 0, 1, 12) + day * 86_400_000).toISOString();
const dayOf = (iso: string) => iso.slice(0, 10);
const mean = (values: readonly number[]) => values.reduce((sum, v) => sum + v, 0) / Math.max(1, values.length);
const source = pooledSource(ladders, setup.seed);

/** Levels read and held over all branches on the last day, read after the days away, and the share of the phrases' notes right first try. */
interface Row { readonly read: number; readonly held: number; readonly later: number; readonly right: number }

function live(way: Way, theory: LearnerTheory, seed: number): Row {
  const learner = new Learner(numbers, { theory, seed }), draw = mulberry32(seed * 7 + 1), press = mulberry32(seed * 13 + 5);
  let record = emptyRecord(), levels: Levels = {}, right = 0, asked = 0;
  const keep = (answers: readonly ItemAnswer[], day: number) => {
    record = keepAnswers(record, answers, isoOf(day), dayOf);
    levels = Object.fromEntries(branches.map((l) => [l.id, riseLevel(l, record, levels[l.id] ?? 0, ladders)]));
  };
  /** The note trainer's questions of a day, chosen by need (ft_0_17.AC15). */
  const train = (day: number) => {
    const needs = new AskByNeed('note', QUICK_MS.note);
    needs.start(record);
    let rounds = 0, ms = 0, answers: ItemAnswer[] = [];
    const begin = () => createRound(growingRange(branches, levels, (item) => needs.unsure(item)), `${seed}/${day}/${rounds++}`, needs.hears(flatExercisePay, () => ms), needs);
    let round = begin();
    for (let n = 0; n < setup.trainer; n++) {
      const item = `note:${round.target}`, at = day + 0.0001 * n, known = draw() < learner.right(item, at);
      ms = Math.round((900 + 2600 * (1 - learner.steadiness(item, at))) * (0.6 + 0.8 * draw()));
      answers.push({ item, firstTry: known, ...(known ? { latencyMs: ms } : {}) });
      learner.practise([item], at);
      if (!known) round = pressKey(round, round.target + (round.target > 60 ? -1 : 1)).round;
      if (!round.over) round = pressKey(round, round.target).round;
      if (!round.over) continue;
      keep(answers, day);
      answers = [];
      round = begin();
    }
    keep(answers, day);
  };
  const play = (chart: Chart, day: number) => {
    const steps = buildSteps(chart).map((s) => s.noteIndices.map((i) => `note:${chart.notes[i]!.midi}`));
    const players = steps.map((items) => {
      const as = learner.player(items, day);
      // slips are the fingers'; what is not known is drawn here, and thought over
      return press() < as.rightShare / (1 - learner.slips) ? { ...as, rightShare: 1 - learner.slips } : { ...as, rightShare: 0, hesitateShare: 1 };
    });
    const answers = answersOf(chart, playPiece(chart, abilityGrade(4), { seed: Math.floor(press() * 2 ** 31), mode: 'wait', playerAt: (step) => players[step] }));
    for (const items of steps) learner.practise(items, day);
    const notes = answers.filter((a) => a.item.startsWith('note:'));
    asked += notes.length;
    right += notes.filter((a) => a.firstTry).length;
    keep(answers, Math.floor(day));
  };
  for (let day = 0; day < setup.days; day++) {
    if (setup.trainer > 0) train(day);
    const climbs = way.climbs(levels, day);
    if (climbs.length === 0) continue;
    const requests = madeRequests({ concept: { ...concept, aheadQuestions: way.ahead }, level: 0, top: 1, climbs, rules: EXCHANGE_RULES, seed: `${seed}:${day}` });
    requests.flatMap((r) => [...source(r)]).forEach(({ chart }, i) => play(chart, day + 0.1 + 0.002 * i));
  }
  const read = (day: number) => branches.reduce((sum, l) => sum + levelRead(l, (item) => learner.knows(item, day)), 0);
  return { read: read(setup.days), held: Object.values(levels).reduce((sum, level) => sum + level, 0), later: read(setup.days + setup.away), right: right / Math.max(1, asked) };
}

const crowd = (way: Way): Row[] => LEARNER_THEORIES.map((theory) => {
  const rows = Array.from({ length: setup.learners }, (_, i) => live(way, theory, setup.seed * 100 + i));
  const of = (key: keyof Row) => mean(rows.map((row) => row[key]));
  return { read: of('read'), held: of('held'), later: of('later'), right: of('right') };
});

const wayOf = (name: string): Way => {
  const way = WAYS[name];
  if (!way) throw new Error(`no way ${name}: ${Object.keys(WAYS).join(', ')}`);
  return way;
};

if (args.includes('--part')) {
  process.stdout.write(JSON.stringify(crowd(wayOf(arg('part', '')))));
} else {
  const started = Date.now(), names = arg('ways', Object.keys(WAYS).join(',')).split(',');
  names.forEach(wayOf);
  const done = await runParts([...process.execArgv, process.argv[1]!, ...args], names, count('jobs', availableParallelism()));
  const cells = (rows: readonly Row[], key: keyof Row, times = 1) => rows.map((r) => (r[key] * times).toFixed(times === 1 ? 1 : 0)).join(' | ');
  process.stdout.write(`${setup.learners} learners a theory (${LEARNER_THEORIES.join(' | ')}), ${setup.days} days, ${setup.trainer} answers a day in the note trainer\n`);
  for (const name of names) {
    const rows = done.get(name) as Row[];
    process.stdout.write(`${name.padEnd(6)} read ${cells(rows, 'read')}; held ${cells(rows, 'held')}; read ${setup.away} days later ${cells(rows, 'later')}; right first try ${cells(rows, 'right', 100)}%  (${wayOf(name).says})\n`);
  }
  process.stdout.write(`${((Date.now() - started) / 1000).toFixed(0)} s.\n`);
}
