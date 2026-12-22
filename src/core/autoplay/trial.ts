/**
 * Trials: simulated learners (`learner.ts`, ft_1_71) living weeks with the game's own rules, to see what a feature does to
 * someone who learns and forgets. `trialLevels` serves them made phrases day after day (the level rule, the XP and a holiday),
 * `trialDrill` holds the note drill's schedule against the same number of questions asked otherwise. Every question is put to
 * a crowd under each of the three theories of memory and answered only where they agree (`verdict`, rule 2). Pure and seeded.
 */
import { recordItemsOf, type Ladder } from '../concepts';
import type { ItemAnswer, PracticeRecord } from '../trainer/noteBook';
import { addItems, createQueue, keepAnswers, nextInDrill } from '../trainer/practiceRecord';
import { mulberry32 } from '../random';
import { abilityGrade, type AbilityGrade } from './grades';
import { Learner, LEARNER_THEORIES, type LearnerNumbers, type LearnerTheory } from './learner';
import { levelRead, serveMind, stepItems, type PhraseSource, type ServedMind, type ServedRun } from './served';

/** One value a theory. */
export type ByTheory<T> = Readonly<Record<LearnerTheory, T>>;
export const byTheory = <T>(of: (theory: LearnerTheory) => T): ByTheory<T> => Object.fromEntries(LEARNER_THEORIES.map((t) => [t, of(t)])) as Record<LearnerTheory, T>;

/** What the three theories say to a yes-or-no question together: `split` is no answer, only real play can settle it. */
export type Verdict = 'yes' | 'no' | 'split';
export function verdict(answers: ByTheory<boolean>): Verdict {
  const all = LEARNER_THEORIES.map((t) => answers[t]);
  return all.every(Boolean) ? 'yes' : all.some(Boolean) ? 'split' : 'no';
}

/** AX-3 provisional: the lines a trial's questions are answered by. */
export const TRIAL_RULES = {
  /** The game's level this far above what the crowd reads, on average, is too high. */
  heldOver: 1,
  /** XP a minute for easy phrases at least this share of what is served pays: easy pays as well. */
  easyPays: 1,
  /** The first day back this far below the last day before (share right) is a holiday that hurts. */
  holidayHurts: 0.05,
  /** Two ways of asking differ when the shares right differ by more than this. */
  drillDiffers: 0.02,
} as const;

const mean = (values: readonly number[]) => values.reduce((sum, v) => sum + v, 0) / Math.max(1, values.length);

/** How a learner plays a step of a phrase: right as often as they know what it asks, and stopping to think where they do not. */
class LearnerMind implements ServedMind {
  private readonly draw: () => number;
  constructor(readonly learner: Learner, private readonly ladder: Ladder, private readonly slips: number, seed: number, private readonly asked: ReadonlySet<string>) {
    this.draw = mulberry32(seed);
  }

  player(items: readonly string[], day: number): AbilityGrade {
    if (items.length === 0) return { ...abilityGrade(4), rightShare: 1 - this.slips, slipShare: 0, earlyReleaseShare: 0, hesitateShare: 0 };
    const as = this.learner.player(items, day);
    // slips are the fingers', drawn by the player at the key; what is not known is drawn here
    const known = this.draw() < as.rightShare / (1 - this.slips);
    // a length not known is held wrong (the next key comes late), its key is not; where it is known, thinking would make it late
    if (this.ladder.kind === 'values') return { ...as, rightShare: 1 - this.slips, hesitateShare: known ? 0 : 1, hesitateMs: [1500, 3000] };
    return known ? { ...as, rightShare: 1 - this.slips } : { ...as, rightShare: 0, hesitateShare: 1 };
  }

  meet(items: readonly string[], day: number): void {
    this.learner.practise(items, day);
  }

  level(day: number): number {
    return levelRead(this.ladder, (item) => !this.asked.has(item) || this.learner.knows(item, day));
  }
}

export interface LevelTrialOptions {
  readonly numbers: LearnerNumbers;
  /** Learners a theory. */
  readonly learners: number;
  readonly seed: number;
  /** Days played, then days away, then days played again. */
  readonly days: number;
  readonly away: number;
  readonly back: number;
  readonly atLevel: number;
  readonly above: number;
}

/** What one ladder did to a crowd of one theory. */
export interface LevelTrialRow {
  /** The level the game held on the last day before the holiday, and the level truly read then. */
  readonly held: number;
  readonly truth: number;
  /** The share of learners held two or more levels above what they read. */
  readonly farOver: number;
  /** The level truly read on the last day of the holiday. */
  readonly truthAfterAway: number;
  /** The ladder's answers right at the first try on the last day before the holiday and the first after it. */
  readonly rightBefore: number;
  readonly rightBack: number;
  /** XP a minute for what is served, and for new phrases of the easiest level only. */
  readonly servedXp: number;
  readonly easyXp: number;
  /** The level truly read by those who only took the easiest phrases, after the same days. */
  readonly easyTruth: number;
  /** Per day: the mean level held and the mean level read. */
  readonly curve: readonly (readonly [held: number, truth: number])[];
}

export interface LevelTrial {
  readonly ladder: string;
  readonly rows: ByTheory<LevelTrialRow>;
  /** A key, length or interval a level adds that no phrase of that level or the next asks: no learner's doing. */
  readonly neverAsked: readonly { readonly level: number; readonly items: readonly string[] }[];
  /** The game holds the crowd too high. */
  readonly tooHigh: Verdict;
  /** Easy phrases pay as well as what is served. */
  readonly easyPays: Verdict;
  /** The holiday hurts. */
  readonly holidayHurts: Verdict;
}

/** Phrases a level that tell what it asks. */
const ASKED_SAMPLE = 40;

/** What the phrases of each level ask, by level (index 0 is level 1). */
function askedByLevel(source: PhraseSource, ladder: Ladder): Set<string>[] {
  return ladder.levels.map(({ level }) => new Set(source({ ladder: ladder.id, level, count: ASKED_SAMPLE, seed: 'asked' }).flatMap(({ chart }) => stepItems(chart, ladder).flat())));
}

/** The items each level adds that neither its phrases nor the next level's ask; a level with no phrase at all is left out. */
export function neverAskedItems(source: PhraseSource, ladder: Ladder): { level: number; items: string[] }[] {
  const asked = askedByLevel(source, ladder);
  const before = new Set<string>();
  return ladder.levels.flatMap(({ level, rule }, i) => {
    const added = [...new Set(recordItemsOf(rule))].filter((item) => !before.has(item));
    for (const item of added) before.add(item);
    const here = new Set([...asked[i]!, ...(asked[i + 1] ?? [])]);
    const items = here.size === 0 ? [] : added.filter((item) => !here.has(item));
    return items.length === 0 ? [] : [{ level, items }];
  });
}

/** One ladder's trial: a crowd of each theory plays, goes away and comes back; the same crowd then takes only easy phrases. */
export function trialLevels(source: PhraseSource, ladder: Ladder, ladders: readonly Ladder[], options: LevelTrialOptions): LevelTrial {
  const { numbers, days, away, back } = options;
  const asked = new Set(askedByLevel(source, ladder).flatMap((items) => [...items]));
  const live = (theory: LearnerTheory, seed: number, choose: 'served' | 'easiest', length: number): ServedRun =>
    serveMind(source, ladder, ladders, {
      mind: new LearnerMind(new Learner(numbers, { theory, seed }), ladder, numbers.numbers.slipShare.value, seed * 104_729 + 7, asked),
      press: seed * 15_485_863 + 11, seed, days: length, atLevel: options.atLevel, above: options.above, choose, plays: (day) => day < days || day >= days + away,
    });
  const perMinute = (run: ServedRun) => {
    const played = run.days.slice(0, days);
    return mean(played.map((d) => d.xp)) / Math.max(1e-9, mean(played.map((d) => d.ms)) / 60_000);
  };
  const seeds = Array.from({ length: options.learners }, (_, i) => options.seed + i);
  const last = days - 1;
  const rows = byTheory((theory): LevelTrialRow => {
    const runs = seeds.map((seed) => live(theory, seed, 'served', days + away + back));
    const easy = seeds.map((seed) => live(theory, seed, 'easiest', days));
    const at = (day: number, of: (run: ServedRun) => readonly number[]) => mean(runs.map((run) => of(run)[day]!));
    const right = (day: number) => mean(runs.flatMap((run) => run.days[day]?.right ?? []));
    return {
      held: at(last, (r) => r.levels), truth: at(last, (r) => r.reads),
      farOver: mean(runs.map((run) => (run.levels[last]! - run.reads[last]! >= 2 ? 1 : 0))),
      truthAfterAway: at(last + away, (r) => r.reads), rightBefore: right(last), rightBack: right(days + away),
      servedXp: mean(runs.map(perMinute)), easyXp: mean(easy.map(perMinute)), easyTruth: mean(easy.map((run) => run.reads[last]!)),
      curve: Array.from({ length: days + away + back }, (_, day) => [at(day, (r) => r.levels), at(day, (r) => r.reads)] as const),
    };
  });
  return { ladder: ladder.id, rows, neverAsked: neverAskedItems(source, ladder), ...levelAnswers(rows, back > 0) };
}

/** What the three theories' rows say together; without days after the holiday (`cameBack`) it cannot hurt. */
export function levelAnswers(rows: ByTheory<LevelTrialRow>, cameBack: boolean): Pick<LevelTrial, 'tooHigh' | 'easyPays' | 'holidayHurts'> {
  const say = (question: (row: LevelTrialRow) => boolean) => verdict(byTheory((theory) => question(rows[theory])));
  return {
    tooHigh: say((r) => r.held - r.truth >= TRIAL_RULES.heldOver),
    easyPays: say((r) => r.easyXp >= TRIAL_RULES.easyPays * r.servedXp),
    holidayHurts: say((r) => cameBack && r.rightBefore - r.rightBack > TRIAL_RULES.holidayHurts),
  };
}

export interface DrillTrialOptions {
  readonly numbers: LearnerNumbers;
  readonly learners: number;
  readonly seed: number;
  /** The notes learned, `addEvery` days apart four at a time, over `days` days. */
  readonly notes: number;
  readonly days: number;
  readonly addEvery: number;
  /** Days without practice before the second look. */
  readonly away: number;
}

/** The share right of all the notes at the end, and after the days away. */
export interface DrillOutcome {
  readonly end: number;
  readonly later: number;
}

export interface DrillTrial {
  /** Questions a learner was asked by the drill, on average; the other two ways ask each learner as many. */
  readonly rows: ByTheory<{ readonly questions: number; readonly drill: DrillOutcome; readonly inTurn: DrillOutcome; readonly crammed: DrillOutcome }>;
  /** The drill leaves more than the same questions asked note after note, and more than all of them in the first days. */
  readonly beatsInTurn: Verdict;
  readonly beatsCrammed: Verdict;
}

const ADD_AT_ONCE = 4;
/** A drill's question takes about a minute and a half with its answer and the next one's reading. */
const QUESTION_DAYS = 0.001;
const CRAM_DAYS = 8;
const FIRST_DAY = Date.UTC(2000, 0, 1, 12);
const isoOf = (day: number) => new Date(FIRST_DAY + day * 86_400_000).toISOString();
const dayOf = (iso: string) => iso.slice(0, 10);

/** The note drill's own rules (ft_1_51) against the same number of questions asked otherwise. */
export function trialDrill(options: DrillTrialOptions): DrillTrial {
  const { numbers, days } = options;
  const notes = Array.from({ length: options.notes }, (_, i) => `note:${40 + i}`);
  const addedBy = (day: number) => Math.min(notes.length, ADD_AT_ONCE * (Math.floor(day / options.addEvery) + 1));
  const outcome = (learner: Learner): DrillOutcome => ({ end: mean(notes.map((n) => learner.right(n, days))), later: mean(notes.map((n) => learner.right(n, days + options.away))) });
  const learnersOf = (theory: LearnerTheory) => Array.from({ length: options.learners }, (_, i) => () => new Learner(numbers, { theory, seed: options.seed + i }));

  /** A learner through the drill; how many questions each day took. */
  const throughDrill = (learner: Learner, seed: number): number[] => {
    const draw = mulberry32(seed * 31 + 5);
    let record: PracticeRecord = { items: {}, drill: [] };
    return Array.from({ length: days }, (_, day) => {
      const now = isoOf(day);
      const [had, has] = [day === 0 ? 0 : addedBy(day - 1), addedBy(day)];
      if (has > had) record = addItems(record, notes.slice(had, has), now);
      const answers: ItemAnswer[] = [];
      let queue = createQueue(record, 'note', now, dayOf);
      while (queue.queue.length > 0) {
        const item = queue.queue[0]!, at = day + QUESTION_DAYS * answers.length;
        const right = draw() < learner.right(item, at);
        answers.push({ item, firstTry: right, ...(right ? { latencyMs: 1500 } : {}) });
        learner.practise([item], at);
        queue = nextInDrill(queue, right);
      }
      record = keepAnswers(record, answers, now, dayOf, { drill: true });
      return answers.length;
    });
  };

  const rows = byTheory((theory) => {
    const each = learnersOf(theory).map((born, i) => {
      const drilled = born(), turned = born(), crammed = born();
      const perDay = throughDrill(drilled, options.seed + i);
      const questions = perDay.reduce((a, b) => a + b, 0);
      let turn = 0;
      perDay.forEach((n, day) => { for (let q = 0; q < n; q++) turned.practise([notes[turn++ % addedBy(day)]!], day + QUESTION_DAYS * q); });
      const aDay = Math.ceil(questions / CRAM_DAYS);
      for (let q = 0; q < questions; q++) crammed.practise([notes[Math.floor((q / questions) * notes.length)]!], Math.floor(q / aDay) + QUESTION_DAYS * (q % aDay));
      return { questions, drill: outcome(drilled), inTurn: outcome(turned), crammed: outcome(crammed) };
    });
    const both = (of: (e: (typeof each)[number]) => DrillOutcome): DrillOutcome => ({ end: mean(each.map((e) => of(e).end)), later: mean(each.map((e) => of(e).later)) });
    return { questions: mean(each.map((e) => e.questions)), drill: both((e) => e.drill), inTurn: both((e) => e.inTurn), crammed: both((e) => e.crammed) };
  });
  return { rows, ...drillAnswers(rows) };
}

/** Whether the drill leaves more after the days away than each other way, by the three theories together. */
export function drillAnswers(rows: DrillTrial['rows']): Pick<DrillTrial, 'beatsInTurn' | 'beatsCrammed'> {
  const beats = (other: 'inTurn' | 'crammed') => verdict(byTheory((t) => rows[t].drill.later - rows[t][other].later > TRIAL_RULES.drillDiffers));
  return { beatsInTurn: beats('inTurn'), beatsCrammed: beats('crammed') };
}
