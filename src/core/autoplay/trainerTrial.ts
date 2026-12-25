/**
 * Simulated learners (`learner.ts`, ft_1_71) living weeks with the trainers that choose their next question by need
 * (`trainer/askByNeed.ts`, ft_0_17.AC15): the note trainer climbing the reading ladder, and the chord and the ear trainer on
 * one step. Each trial runs with the needs and without them, so it says what choosing by need is worth. A question is answered
 * only where the three theories of memory agree. Pure and seeded.
 */
import { readingBranches, riseLevel, type Ladder } from '../concepts';
import { median } from '../median';
import { mulberry32 } from '../random';
import { flatExercisePay, QUICK_MS } from '../progression/exercisePay';
import { AskByNeed } from '../trainer/askByNeed';
import { ChordRound, itemOfChord, parseChord, type ChordContent } from '../trainer/chordTrainer';
import { earAnswer, pickQuestion, rowQuestions, type EarRow } from '../trainer/earTrainer';
import { createRound, pressKey, tellLost } from '../trainer/noteTrainer';
import { emptyRecord, keepAnswers } from '../trainer/practiceRecord';
import type { ItemAnswer } from '../trainer/noteBook';
import { growingRange, readingRange } from '../trainer/readingRound';
import { earItem } from '../trainer/trainerItems';
import { Learner, type LearnerNumbers, type LearnerTheory } from './learner';
import { byTheory, verdict, type ByTheory, type Verdict } from './trial';

export interface TrainerTrialOptions {
  readonly numbers: LearnerNumbers;
  readonly learners: number;
  readonly seed: number;
  readonly days: number;
  /** Questions answered a day. */
  readonly answers: number;
  /** Days away after the last one, for what is still known then. */
  readonly away: number;
}

/** What a trainer did for a crowd of one theory. */
export interface TrainerTrialRow {
  /** Things known on the last day, and after the days away. */
  readonly known: number;
  readonly later: number;
  /** The share of all the things that would come right at the first try, on the last day and after the days away. */
  readonly right: number;
  readonly rightLater: number;
  /** The share of questions missed, and how many a round of three lives lasts. */
  readonly missed: number;
  readonly round: number;
  /** The reading levels reached, all branches together; 0 on a set. */
  readonly level: number;
}

export interface TrainerTrial {
  readonly things: number;
  readonly evenly: ByTheory<TrainerTrialRow>;
  readonly byNeed: ByTheory<TrainerTrialRow>;
  /** More of the things would come right on the last day when the trainer chooses by need. */
  readonly helps: Verdict;
}

const FIRST_DAY = Date.UTC(2000, 0, 1, 12);
const isoOf = (day: number) => new Date(FIRST_DAY + day * 86_400_000).toISOString();
const dayOf = (iso: string) => iso.slice(0, 10);
const mean = (values: readonly number[]) => values.reduce((sum, v) => sum + v, 0) / Math.max(1, values.length);
/** The day runs on by this much an answer, so an answer's memory is older than the next one's. */
const ANSWER_DAYS = 0.0001;
const LIVES = 3;
/** `AX-3 provisional:` invented: a thing just met is answered this slowly at the least, one played steadily this quickly, and any answer strays by up to 40%. */
const ANSWER_MS = { quick: 900, unsure: 2600, stray: 0.4 } as const;
/** `AX-3 provisional:` invented: how much harder some things are than others, in the share right at the start. */
const HARDER = { spread: 0.5, middle: 0.125 } as const;

/** One learner at a trainer: answers an item as they know it, and learns from it. */
class Student {
  private readonly learner: Learner;
  private readonly random: () => number;
  private readonly harder = new Map<string, number>();
  readonly answers: ItemAnswer[] = [];
  private asked = 0;
  private misses = 0;
  private atMs = 0;

  constructor(numbers: LearnerNumbers, theory: LearnerTheory, seed: number, items: readonly string[]) {
    this.random = mulberry32(seed * 977 + 3);
    const own = mulberry32(seed * 31 + 11);
    for (const item of items) this.harder.set(item, HARDER.spread * (own() - 0.5) + HARDER.middle);
    this.learner = new Learner(numbers, { theory, seed, harder: (item) => this.harder.get(item) ?? 0 });
  }

  /** The answer to `item` as question `n` of `day`: right or not, and its time. */
  answer(item: string, day: number, n: number): { right: boolean; ms: number } {
    const at = day + ANSWER_DAYS * n;
    const right = this.random() < this.learner.right(item, at);
    const ms = Math.round((ANSWER_MS.quick + ANSWER_MS.unsure * (1 - this.learner.steadiness(item, at))) * (1 + ANSWER_MS.stray * (2 * this.random() - 1)));
    this.answers.push({ item, firstTry: right, ...(right ? { latencyMs: ms } : {}) });
    this.learner.practise([item], at);
    this.asked += 1;
    if (!right) this.misses += 1;
    this.atMs = ms;
    return { right, ms };
  }

  /** How long the last answer took. */
  readonly waited = (): number => this.atMs;

  row(items: readonly string[], options: TrainerTrialOptions, level: number): TrainerTrialRow {
    const known = (day: number) => items.filter((item) => this.learner.knows(item, day)).length;
    const right = (day: number) => mean(items.map((item) => this.learner.right(item, day)));
    return { right: right(options.days), rightLater: right(options.days + options.away), known: known(options.days), later: known(options.days + options.away), missed: this.misses / this.asked, round: this.asked / Math.max(1, this.misses / LIVES), level };
  }
}

/** A trainer lived with: a visit a day, `ask` giving the visit's next item once the last was answered; the answers go into the record at each round's end. */
type Visit = (needs: AskByNeed | undefined, seed: string, levels: Readonly<Record<string, number>>) => { item(): string; answered(right: boolean, waited: () => number): void; over(): boolean };

interface Trainer {
  readonly items: readonly string[];
  readonly kind: string;
  readonly quickMs: number;
  readonly visit: Visit;
  readonly ladders: readonly Ladder[];
}

function trial(trainer: Trainer, options: TrainerTrialOptions): TrainerTrial {
  const live = (theory: LearnerTheory, seed: number, byNeed: boolean): TrainerTrialRow => {
    const student = new Student(options.numbers, theory, seed, trainer.items);
    const branches = readingBranches(trainer.ladders);
    let record = emptyRecord();
    const levels: Record<string, number> = {};
    for (let day = 0; day < options.days; day++) {
      const needs = byNeed ? new AskByNeed(trainer.kind, trainer.quickMs) : undefined;
      needs?.start(record);
      let round = 0, visit = trainer.visit(needs, `${seed}/${day}/${round}`, levels);
      const keep = () => {
        record = keepAnswers(record, student.answers.splice(0), isoOf(day), dayOf);
        for (const ladder of branches) levels[ladder.id] = riseLevel(ladder, record, levels[ladder.id] ?? 0, trainer.ladders);
      };
      for (let n = 0; n < options.answers; n++) {
        const { right } = student.answer(visit.item(), day, n);
        visit.answered(right, student.waited);
        if (!visit.over()) continue;
        keep();
        visit = trainer.visit(needs, `${seed}/${day}/${++round}`, levels);
      }
      keep();
    }
    return student.row(trainer.items, options, Object.values(levels).reduce((sum, level) => sum + level, 0));
  };
  const crowd = (byNeed: boolean) => byTheory((theory): TrainerTrialRow => {
    const rows = Array.from({ length: options.learners }, (_, i) => live(theory, options.seed + i, byNeed));
    const of = (key: keyof TrainerTrialRow) => mean(rows.map((row) => row[key]));
    return { known: of('known'), later: of('later'), right: of('right'), rightLater: of('rightLater'), missed: of('missed'), round: median(rows.map((row) => row.round)) ?? 0, level: of('level') };
  });
  const evenly = crowd(false), byNeed = crowd(true);
  return { things: trainer.items.length, evenly, byNeed, helps: verdict(byTheory((theory) => byNeed[theory].right > evenly[theory].right)) };
}

/** The note trainer climbing the reading ladder from nothing (ft_0_17.AC14, AC15). */
export function trialNoteTrainer(ladders: readonly Ladder[], options: TrainerTrialOptions): TrainerTrial {
  const branches = readingBranches(ladders);
  const all = readingRange(branches, Object.fromEntries(branches.map((l) => [l.id, l.levels.length]))).keys;
  const visit: Visit = (needs, seed, levels) => {
    let waited: () => number = () => 0;
    let round = createRound(growingRange(branches, levels, needs && ((item) => needs.unsure(item))), seed, needs?.hears(flatExercisePay, () => waited()), needs);
    return {
      item: () => `note:${round.target}`,
      answered: (right, took) => {
        waited = took;
        if (!right) round = pressKey(round, round.target === all[0] ? all[1]! : all[0]!).round;
        if (!round.over) round = pressKey(round, round.target).round;
        else tellLost(round);
      },
      over: () => round.over,
    };
  };
  return trial({ items: all.map((k) => `note:${k}`), kind: 'note', quickMs: QUICK_MS.note, visit, ladders }, options);
}

/** The chord trainer on step `step` (ft_1_29.AC12). */
export function trialChordTrainer(content: ChordContent, step: number, options: TrainerTrialOptions): TrainerTrial {
  // by the record's key: every spelling of one chord is one item
  const items = new Set(content.steps[step]!.chords.map((name) => itemOfChord(content, parseChord(content, name))));
  const visit: Visit = (needs, seed) => {
    let waited: () => number = () => 0;
    const round = new ChordRound(content, step, seed, needs?.hears(flatExercisePay, () => waited()), [], needs);
    const play = (keys: readonly number[]) => {
      for (const midi of keys) round.press({ kind: 'on', midi, velocity: 80, timeMs: 0, source: 'trial' });
      for (const midi of keys) round.press({ kind: 'off', midi, velocity: 0, timeMs: 0, source: 'trial' });
    };
    return {
      item: () => itemOfChord(content, round.target()),
      answered: (right, took) => {
        waited = took;
        let off = 60;
        while (round.target().pitchClasses.includes(off % 12)) off++;
        if (!right) play([off]);
        if (!round.state().over) play(round.awaitedKeys());
      },
      over: () => round.state().over,
    };
  };
  return trial({ items: [...items], kind: 'chord', quickMs: QUICK_MS.chord, visit, ladders: [] }, options);
}

/** The ear trainer on one row (ft_1_10.AC21): it has no lives, so its rounds never end. */
export function trialEarTrainer(row: EarRow, options: TrainerTrialOptions): TrainerTrial {
  const visit: Visit = (needs, seed) => {
    let waited: () => number = () => 0, number = 0, notes = pickQuestion(seed, number, row, null, needs);
    const pay = needs?.hears(flatExercisePay, () => waited()) ?? flatExercisePay;
    return {
      item: () => earItem(notes),
      answered: (right, took) => {
        waited = took;
        pay(earItem(notes), earAnswer(notes, right ? 0 : 1));
        notes = pickQuestion(seed, ++number, row, notes, needs);
      },
      over: () => false,
    };
  };
  return trial({ items: [...new Set(rowQuestions(row).map(earItem))], kind: 'ear', quickMs: QUICK_MS.earTwo, visit, ladders: [] }, options);
}
