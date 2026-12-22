/**
 * Simulated students on the made phrases' loop (ft_1_57 rule 11, program-difficulty 4.1): each day a student is served made
 * pairs at their level on one concept ladder and one at the next (as a concept character asks, ft_1_52 rule 2), plays them,
 * and the level rises by the record of what was played (`riseLevel`, core_22 rule 14). The student truly reads the ladder up
 * to a level that is set, so the level the game finds can be held against it, and each play is paid as the game pays it, so
 * replaying the easiest phrase can be held against moving on. Pure and seeded.
 *
 * AX-3 provisional: how much worse a student plays what they do not read yet (`UNREAD`), and how fast they learn it
 * (`learnsAfter`); no measured student is behind them (TODO(R2) in ft_1_57).
 */
import type { Chart } from '../chart';
import { demandOf, gapFactor, itemDemand, itemOfThing, recordItemsOf, riseLevel, thingsByPlace, type Ladder } from '../concepts';
import { buildSteps } from '../judge';
import { familiarity, recordTrainerItem, type TrainerItems } from '../progression/trainerReward';
import { PieceLadderTally } from '../trainer/ladderTally';
import type { ItemAnswer, PracticeRecord } from '../trainer/noteBook';
import { noteAnswerItem, PieceNoteTally } from '../trainer/noteDrill';
import { keepAnswers } from '../trainer/practiceRecord';
import { PieceReachTally } from '../trainer/reachRecord';
import { mulberry32 } from '../random';
import { abilityGrade, type AbilityGrade } from './grades';
import { playPiece, type PieceRun } from './run';
import { runSeeds, runXp, type SweepFinding } from './sweep';

/** A phrase served: its id and its chart. */
export interface ServedPhrase {
  readonly id: string;
  readonly chart: Chart;
}

/** `count` phrases of one ladder at one level (the phrase generator's `MadeSource`, narrowed); the same for the same seed. */
export type PhraseSource = (request: { ladder: string; level: number; count: number; seed: string }) => readonly ServedPhrase[];

/** How a student plays the steps that hold what they read, and those that hold something they do not read yet. */
export const UNREAD: { readonly read: Partial<AbilityGrade>; readonly unread: Partial<AbilityGrade> } = {
  read: { rightShare: 0.985, slipShare: 0, hesitateShare: 0.03, hesitateMs: [200, 500] },
  unread: { rightShare: 0.7, slipShare: 0, hesitateShare: 0.6, hesitateMs: [1200, 3000] },
};

export interface ServedStudent {
  /** The ladder level the student truly reads up to. */
  readonly reads: number;
  /** Answers on a thing above that until it is read; none: the student never learns, so the level must settle. */
  readonly learnsAfter?: number;
}

export interface ServedOptions {
  readonly student: ServedStudent;
  readonly seed: number;
  readonly days: number;
  /** Phrases a day at the student's level, and at the next one. */
  readonly atLevel: number;
  readonly above: number;
  /** The level the student starts at (default 0: a new player). */
  readonly from?: number;
}

export interface ServedRun {
  /** The level the game held at the end of each day. */
  readonly levels: readonly number[];
  /** The level the student truly read up to at the end of each day (the student learns, or it stays). */
  readonly reads: readonly number[];
  /** Notes right at the first try, over all notes asked at the level served and above it. */
  readonly firstTry: { readonly atLevel: number; readonly above: number };
  readonly plays: number;
  /** The practice record at the end. */
  readonly record: PracticeRecord;
  /** Each day's playing. */
  readonly days: readonly ServedDay[];
}

/** One day's playing: the ladder's answers right at the first try (null on a day away), the time played and the XP it paid. */
export interface ServedDay {
  readonly right: number | null;
  readonly ms: number;
  readonly xp: number;
}

/** The part of a day between two phrases: a few minutes, so a day's phrases are practice of the same sitting. */
const PHRASE_DAYS = 0.002;

const FIRST_DAY = Date.UTC(2000, 0, 1);
const DAY_MS = 86_400_000;
const dayOf = (iso: string) => iso.slice(0, 10);
const noonOf = (day: number) => new Date(FIRST_DAY + day * DAY_MS + DAY_MS / 2).toISOString();

/**
 * Per step of the chart: the ladder's items it asks, where they are answered. A note is read and a step or leap found where
 * it lands; a length or a rest shows at the step after it, when the gap ends.
 */
export function stepItems(chart: Chart, ladder: Ladder): string[][] {
  const steps = buildSteps(chart);
  const { kind } = ladder;
  if (kind === 'reading') return steps.map((step) => step.noteIndices.map((i) => `note:${chart.notes[i]!.midi}`));
  if (kind !== 'values' && kind !== 'intervals') throw new Error(`no played answers on the ${kind} ladder yet`);
  const places = thingsByPlace(chart, kind);
  const itemsOf = (things: readonly string[] | undefined) => (things ?? []).flatMap((thing) => itemOfThing(thing) ?? []);
  if (kind === 'intervals') return steps.map((step) => step.noteIndices.flatMap((i) => itemsOf(places.notes.get(i))));
  return steps.map((step, k) => [
    ...(steps[k - 1]?.noteIndices ?? []).flatMap((i) => itemsOf(places.notes.get(i))),
    ...chart.rests.flatMap((rest, i) => (rest.tick + rest.dur === step.tick ? itemsOf(places.rests.get(i)) : [])),
  ]);
}

/** Whoever plays the phrases served: how they play a step that asks these items, what playing it leaves, and what they truly read. */
export interface ServedMind {
  /** The player of a step that asks `items` on `day` (a fraction inside the day tells the phrases of a day apart). */
  player(items: readonly string[], day: number): AbilityGrade;
  /** The step that asked `items` was played. */
  meet(items: readonly string[], day: number): void;
  /** The highest level with everything up to it read. */
  level(day: number): number;
}

/** A student of a set true level (rule 11): everything up to it is read, and above it what was answered often enough. */
class Reader implements ServedMind {
  private readonly met = new Map<string, number>();
  private readonly read: AbilityGrade = { ...abilityGrade(4), ...UNREAD.read };
  /** A length not read yet is held wrong, its key is not. */
  private readonly unread: AbilityGrade;
  constructor(private readonly ladder: Ladder, private readonly student: ServedStudent) {
    this.unread = { ...this.read, ...UNREAD.unread, ...(ladder.kind === 'values' ? { rightShare: this.read.rightShare } : {}) };
  }

  player(items: readonly string[]): AbilityGrade {
    return items.every((item) => this.reads(item)) ? this.read : this.unread;
  }

  reads(item: string): boolean {
    const demand = itemDemand(this.ladder, item);
    return demand === null || demand <= this.student.reads || (this.met.get(item) ?? 0) >= (this.student.learnsAfter ?? Infinity);
  }

  meet(items: readonly string[]): void {
    for (const item of items) this.met.set(item, (this.met.get(item) ?? 0) + 1);
  }

  level(): number {
    return levelRead(this.ladder, (item) => this.reads(item));
  }
}

/** The highest level of `ladder` with everything up to it read. */
export function levelRead(ladder: Ladder, reads: (item: string) => boolean): number {
  const stop = ladder.levels.find((at) => !recordItemsOf(at.rule).every(reads));
  return (stop?.level ?? ladder.levels.length + 1) - 1;
}

/** One phrase played at sight: each step by the player `mind` is on what the step asks. */
function playServed(chart: Chart, ladder: Ladder, mind: ServedMind, seed: number, day = 0): PieceRun {
  const items = stepItems(chart, ladder);
  const players = items.map((asked) => mind.player(asked, day));
  const run = playPiece(chart, abilityGrade(4), { seed, mode: 'wait', playerAt: (step) => players[step] });
  for (const step of items) mind.meet(step, day);
  return run;
}

/** The run's answers as the practice screen keeps them: the notes, the values and steps, the time to each key. */
function answersOf(chart: Chart, run: PieceRun): ItemAnswer[] {
  const notes = new PieceNoteTally();
  const values = new PieceLadderTally(chart);
  const reach = new PieceReachTally();
  const steps = buildSteps(chart);
  const awaits = (k: number, atMs: number) => reach.awaited(k, (steps[k]?.noteIndices ?? []).map((i) => chart.notes[i]!.midi), atMs);
  const left = steps.map((step) => step.noteIndices.length);
  awaits(0, 0);
  for (const event of run.events) {
    notes.judged(event);
    values.judged(event);
    if (event.type !== 'NoteJudged') continue;
    reach.judged(event, event.timeMs);
    if (event.verdict === 'correct' && --left[event.stepIndex]! === 0) awaits(event.stepIndex + 1, event.timeMs);
  }
  return [...notes.take().map(noteAnswerItem), ...values.take(), ...reach.take()];
}

/** Whether an answer is to something `ladder` holds. */
const asksLadder = (ladder: Ladder, item: string) => (ladder.kind === 'reading' ? item.startsWith('note:') : itemDemand(ladder, item) !== null);

/**
 * What a finished phrase pays (ft_0_10.AC9, AC12): its difficulty at the tempo played, by the grade, the gap rule's bonus and
 * how often the same phrase came back that day.
 */
function phrasePay(chart: Chart, run: PieceRun, ladder: Ladder, level: number, seen: TrainerItems[string] | undefined, today: string): number {
  const bonus = Math.max(1, gapFactor(level, demandOf(chart, [ladder]).demand[ladder.id] ?? 0));
  return (runXp(chart, run.events)?.xp ?? 0) * bonus * familiarity(seen, today);
}

/** A student of a set true level served day after day on one ladder. */
export function serveStudent(source: PhraseSource, ladder: Ladder, ladders: readonly Ladder[], options: ServedOptions): ServedRun {
  const { student, ...rest } = options;
  return serveMind(source, ladder, ladders, { ...rest, mind: new Reader(ladder, student), press: runSeeds('served', 'wait', student.reads, 0, options.seed).play });
}

export interface ServeMindOptions extends Omit<ServedOptions, 'student'> {
  readonly mind: ServedMind;
  /** The seed of the key presses. */
  readonly press: number;
  /** Whether the student plays on this day (default: every day). */
  readonly plays?: (day: number) => boolean;
  /** `easiest`: the student only ever takes new phrases of the ladder's easiest level, as many as would be served. */
  readonly choose?: 'served' | 'easiest';
}

/** Anyone served day after day on one ladder: the phrases, the judge, the practice record, the level and the pay are the game's own. */
export function serveMind(source: PhraseSource, ladder: Ladder, ladders: readonly Ladder[], options: ServeMindOptions): ServedRun {
  const top = ladder.levels.length;
  const { mind } = options;
  const press = mulberry32(options.press);
  let record: PracticeRecord = { items: {}, drill: [] };
  let level = options.from ?? 0;
  const levels: number[] = [], reads: number[] = [], days: ServedDay[] = [];
  let seen: TrainerItems = {};
  let easiest = 1;
  const share = { atLevel: [0, 0], above: [0, 0] } satisfies Record<string, [number, number]>;
  let plays = 0;
  for (let day = 0; day < options.days; day++) {
    if (options.plays?.(day) === false) {
      levels.push(level);
      reads.push(mind.level(day + 0.5));
      days.push({ right: null, ms: 0, xp: 0 });
      continue;
    }
    const asked = Math.max(1, level);
    const ask = (at: number, count: number) => (at > top || count === 0 ? [] : source({ ladder: ladder.id, level: at, count, seed: `${options.seed}:${day}` }));
    const onlyEasy = () => {
      let found = ask(easiest, options.atLevel + options.above);
      while (found.length === 0 && easiest < top) found = ask(++easiest, options.atLevel + options.above);
      return found;
    };
    const serve = options.choose === 'easiest' ? [['atLevel', onlyEasy()]] as const : [['atLevel', ask(asked, options.atLevel)], ['above', ask(asked + 1, options.above)]] as const;
    const today = { right: 0, asked: 0, ms: 0, xp: 0 };
    let nth = 0;
    for (const [where, phrases] of serve) {
      for (const { id, chart } of phrases) {
        const run = playServed(chart, ladder, mind, Math.floor(press() * 2 ** 31), day + PHRASE_DAYS * ++nth);
        const answers = answersOf(chart, run);
        record = keepAnswers(record, answers, noonOf(day), dayOf);
        plays++;
        today.ms += run.keys.at(-1)?.timeMs ?? 0;
        today.xp += phrasePay(chart, run, ladder, level, seen[id], dayOf(noonOf(day)));
        seen = recordTrainerItem(seen, id, dayOf(noonOf(day)));
        for (const a of answers) {
          if (!asksLadder(ladder, a.item)) continue;
          today.asked++;
          if (a.firstTry) today.right++;
        }
        for (const a of answers) {
          if (!a.item.startsWith('note:')) continue;
          share[where][0] += a.firstTry ? 1 : 0;
          share[where][1] += 1;
        }
      }
    }
    level = riseLevel(ladder, record, level, ladders);
    levels.push(level);
    reads.push(mind.level(day + 0.5));
    days.push({ right: today.asked === 0 ? null : today.right / today.asked, ms: today.ms, xp: today.xp });
  }
  const of = ([right, n]: readonly [number, number]) => (n === 0 ? 0 : right / n);
  return { levels, reads, firstTry: { atLevel: of(share.atLevel), above: of(share.above) }, plays, record, days };
}

/** What a student at a level earns a minute by what they choose to play. */
export interface PayRow {
  readonly level: number;
  /** The easiest phrase, over and over. */
  readonly same: number;
  /** A new phrase of the easiest level each time. */
  readonly easy: number;
  /** New phrases at the student's level and the next, as served. */
  readonly served: number;
}

/** Phrases drawn a level for the pay check: enough that few come back often enough to pay less. */
const PAY_POOL = 12;

/**
 * XP a minute over a day's playing (`minutes`) for a student who reads up to `level` and is held at it, paid as a finished
 * pass pays the player (ft_0_10.AC9, AC12): the phrase's difficulty at the tempo played, by the grade, the gap rule's bonus
 * and how often the same phrase came back that day.
 */
export function payPerMinute(source: PhraseSource, ladder: Ladder, level: number, options: { readonly seed: number; readonly minutes: number }): PayRow {
  const top = ladder.levels.length;
  const today = dayOf(noonOf(0));
  const earn = (phrases: readonly ServedPhrase[]): number => {
    if (phrases.length === 0) return 0;
    const reader = new Reader(ladder, { reads: level });
    const press = mulberry32(runSeeds('pay', 'wait', level, 0, options.seed).play);
    let seen: TrainerItems = {};
    let ms = 0, xp = 0;
    for (let n = 0; ms < options.minutes * 60_000; n++) {
      const { id, chart } = phrases[n % phrases.length]!;
      const run = playServed(chart, ladder, reader, Math.floor(press() * 2 ** 31));
      xp += phrasePay(chart, run, ladder, level, seen[id], today);
      seen = recordTrainerItem(seen, id, today);
      ms += Math.max(1, run.keys.at(-1)?.timeMs ?? 0);
    }
    return xp / (ms / 60_000);
  };
  const pool = (at: number) => (at > top ? [] : source({ ladder: ladder.id, level: at, count: PAY_POOL, seed: `pay:${options.seed}` }));
  let easiest: readonly ServedPhrase[] = [];
  for (let at = 1; at <= top && easiest.length === 0; at++) easiest = pool(at);
  // a phrase in three from the next level, as a concept character asks
  const here = pool(Math.max(1, level)), next = pool(level + 1);
  const served = here.flatMap((phrase, i) => (i % 2 === 1 && next[i] ? [phrase, next[i]] : [phrase]));
  return { level, same: earn(easiest.slice(0, 1)), easy: earn(easiest), served: earn(served.length > 0 ? served : next) };
}

/** One set of students on one ladder: how far the level the game held ended from what they truly read. */
export interface SettleRow {
  readonly ladder: string;
  readonly reads: number;
  /** The mean level held on the last day, and the mean true level then. */
  readonly held: number;
  readonly truth: number;
  /** The furthest one student was held above their true level. */
  readonly over: number;
}

export interface ServedReport {
  readonly settle: readonly SettleRow[];
  readonly pay: readonly (PayRow & { readonly ladder: string })[];
  readonly findings: readonly SweepFinding[];
}

/**
 * Every ladder's students, one set per level truly read (`runs` in each, none of them learning), and what each level earns:
 * a set held more than one level above what it reads, or replaying the easiest phrase paying more than what is served, is a
 * finding.
 */
export function sweepServed(source: PhraseSource, ladders: readonly Ladder[], options: Omit<ServedOptions, 'student'> & { readonly runs: number; readonly minutes: number }): ServedReport {
  const settle: SettleRow[] = [], pay: (PayRow & { ladder: string })[] = [], findings: SweepFinding[] = [];
  const add = (ladder: Ladder, kind: SweepFinding['kind'], detail: string) => findings.push({ piece: `ladder ${ladder.id}`, mode: 'wait', kind, step: -1, bar: null, grades: [], detail });
  const mean = (values: readonly number[]) => values.reduce((sum, v) => sum + v, 0) / Math.max(1, values.length);
  for (const ladder of ladders) {
    for (let reads = 1; reads <= ladder.levels.length; reads++) {
      const runs = Array.from({ length: options.runs }, (_, r) => serveStudent(source, ladder, ladders, { ...options, student: { reads }, seed: options.seed + r }));
      const ends = runs.map((run) => ({ held: run.levels.at(-1) ?? 0, truth: run.reads.at(-1) ?? 0 }));
      const row = { ladder: ladder.id, reads, held: mean(ends.map((e) => e.held)), truth: mean(ends.map((e) => e.truth)), over: Math.max(...ends.map((e) => e.held - e.truth)) };
      settle.push(row);
      if (row.held - row.truth > 1) add(ladder, 'level', `students who read level ${row.truth.toFixed(1)} were held at ${row.held.toFixed(1)}`);
      const earned = payPerMinute(source, ladder, reads, options);
      pay.push({ ladder: ladder.id, ...earned });
      if (earned.same >= earned.served) add(ladder, 'xp', `at level ${reads} the easiest phrase again and again pays ${earned.same.toFixed(1)} XP a minute, the phrases served ${earned.served.toFixed(1)}`);
    }
  }
  return { settle, pay, findings };
}
