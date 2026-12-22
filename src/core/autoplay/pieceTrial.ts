/**
 * A simulated learner (`learner.ts`, ft_1_71) taken through a whole piece by Learn's own plan and rules (ft_1_32): the steps,
 * the recall check of a new day, the run that ends at its first wrong key, the plays of the whole piece. It tells how many
 * days and runs a gate takes, which step holds a learner, and how the piece goes the day after, for the gate as built and for
 * gates by the accuracy lines (ft_1_67 rule 6). The learner keeps a memory of each step of the piece, and its plays are
 * written as the game's own practice record, marked `auto`. Pure and seeded.
 */
import { sliceChart, type Chart } from '../chart';
import { unrollRepeats } from '../chart/repeats';
import { buildSteps, type JudgeEvent } from '../judge';
import { slipLines } from '../learn/accuracy';
import { handChart, learnPlan, type LearnStep } from '../learn/plan';
import { afterRun, currentRun, isLearned, isMeasured, measuredOutcome, playsOn, sitDown, START_PROGRESS, withTest, type LearnProgress, type LearnRun, type RunOutcome } from '../learn/progress';
import { LearnRunJudge, stoppedBarPlay, type LearnRunVerdict } from '../learn/run';
import { baselineBpm, runTempo, TEMPO_RULES } from '../learn/tempo';
import type { BarPlay } from '../progression/practiceLog';
import { barPlaysFromEvents } from '../progression/recordBars';
import { mulberry32 } from '../random';
import { abilityGrade } from './grades';
import { Learner, LEARNER_THEORIES, type LearnerNumbers, type LearnerTheory } from './learner';
import { playPiece } from './run';
import { byTheory, verdict, type ByTheory, type Verdict } from './trial';

/**
 * What a run must be to count: `perfect` as built (a wrong key ends it); `whole`, the last play of the whole piece within the
 * silver accuracy line (the change ft_1_32 plans); `long`, also the joins of chunks; `every`, each run of the plan. A run read
 * by the line is played to its end.
 */
export const LEARN_GATES = ['perfect', 'whole', 'long', 'every'] as const;
export type LearnGate = (typeof LEARN_GATES)[number];

/** AX-3 provisional: a day's practice and the lines the answers are read by. */
export const PIECE_TRIAL_RULES = {
  /** Steps of music a learner plays in a day: about a quarter of an hour. */
  stepsADay: 600,
  /** A run that ends at once still takes the time of this many steps. */
  leastRun: 4,
  /** The share of a piece at the learner's level that comes right at first sight, the middle learner's. */
  firstSight: 0.8,
  /** A learner is held at a step after this many runs of it that did not finish it. */
  heldRuns: 30,
  /** A step holds the crowd when at least this share of it is held there. */
  heldShare: 0.25,
  /** A gate costs days when it takes at least this many times the other's. */
  costsDays: 1.25,
  /** The piece goes better the day after when at least this much more of it comes right. */
  keptBetter: 0.02,
} as const;

export interface PieceJourneyOptions {
  readonly pieceId: string;
  readonly numbers: LearnerNumbers;
  readonly theory: LearnerTheory;
  readonly seed: number;
  readonly gate: LearnGate;
  /** The learner gives up after this many days. */
  readonly days: number;
  /** The share of the piece that comes right at first sight, the middle learner's (default `firstSight`): low is a piece above their level. */
  readonly firstSight?: number;
  /** Per written bar, how much less often it comes right when new (`LearnerOptions.harder`): planted, never read off the game's own difficulty score. */
  readonly harder?: readonly number[];
}

export interface PieceJourney {
  /** The day the piece was learned, from 1; null when it was not. */
  readonly learnedOn: number | null;
  readonly runs: number;
  /** Steps of music played. */
  readonly played: number;
  /** Runs of each step of the plan, recall checks left out. */
  readonly runsAt: readonly number[];
  /** The share of the piece that comes right at the first try the day after the last day, and a week after it with no play between. */
  readonly nextDay: number;
  readonly weekLater: number;
  /** Every bar played, uncut, as the game records it; the day after the last holds one play of the whole piece. */
  readonly log: readonly BarPlay[];
}

/** The part of a day a quarter of an hour of practice spans, breaks included. */
const SITTING_DAYS = 0.05;
const FIRST_DAY = Date.UTC(2000, 0, 1, 12);
const isoOf = (day: number) => new Date(FIRST_DAY + day * 86_400_000).toISOString();
const dayOf = (day: number) => isoOf(Math.floor(day)).slice(0, 10);
const mean = (values: readonly number[]) => values.reduce((sum, v) => sum + v, 0) / Math.max(1, values.length);

/** The bars of one run as played, repeats played out, and what the learner remembers of them: one item per written step, the same each time round. */
interface Section {
  readonly chart: Chart;
  readonly items: readonly string[];
  /** The written bar of the piece behind each bar played. */
  readonly written: readonly number[];
}

/** Whether this run is read by the accuracy line rather than ended at its first wrong key. */
function byLine(gate: LearnGate, { kind, step }: LearnRun): boolean {
  if (gate === 'every') return true;
  const whole = step.runs > 1;
  return kind === 'step' && ((gate === 'whole' && whole) || (gate === 'long' && (whole || step.kind === 'join')));
}

/** A play that counts with its mistakes whatever the gate: one before the last of a step asked several times (d300). */
const isEarlyPlay = (run: LearnRun, progress: LearnProgress): boolean => run.kind === 'step' && playsOn(run.step, progress);

/** Whether a run was good enough for the gate: no wrong key, or by the line few enough of its `steps` slipped. */
export function withinGate(gate: LearnGate, run: LearnRun, progress: LearnProgress, played: { state: LearnRunVerdict['state']; slips: number; steps: number }): boolean {
  if (played.state !== 'flawed') return played.state === 'perfect';
  return byLine(gate, run) && !isEarlyPlay(run, progress) && played.slips <= slipLines(played.steps).silver;
}

/** One learner through one piece. */
export function learnPiece(piece: Chart, options: PieceJourneyOptions): PieceJourney {
  const { gate, pieceId } = options;
  const { stepsADay, leastRun } = PIECE_TRIAL_RULES;
  const plan = learnPlan(piece);
  const steps = buildSteps(piece);
  const itemOf = (tick: number) => `step:${tick}`;
  const barOfItem = new Map(steps.map((s) => [itemOf(s.tick), s.bar]));
  // the crowd differs about its middle learner as the numbers say; a piece's middle is its own
  const atSight = options.numbers.numbers.startRight.value - (options.firstSight ?? PIECE_TRIAL_RULES.firstSight);
  const learner = new Learner(options.numbers, { theory: options.theory, seed: options.seed, skill: 'fingers', harder: (item) => atSight + (options.harder?.[barOfItem.get(item) ?? -1] ?? 0) });
  const press = mulberry32(options.seed * 131 + 7);
  const sections = new Map<string, Section>();
  const sectionOf = ({ firstBar, lastBar, hand }: Pick<LearnStep, 'firstBar' | 'lastBar' | 'hand'>): Section => {
    const key = `${firstBar}-${lastBar}-${hand ?? ''}`;
    const known = sections.get(key);
    if (known) return known;
    const { chart, writtenBar } = unrollRepeats(handChart(sliceChart(piece, firstBar, lastBar), hand));
    const written = writtenBar.map((bar) => bar + firstBar);
    const made = { chart, written, items: buildSteps(chart).map((s) => itemOf(s.tick - chart.bars[s.bar]!.startTick + piece.bars[written[s.bar]!]!.startTick)) };
    sections.set(key, made);
    return made;
  };
  const log: BarPlay[] = [];

  /** A run played and written down: the judge's events, the steps reached, and how the screen's judge read it. */
  const play = (section: Section, bars: { first: number; last: number }, at: number, judge: LearnRunJudge) => {
    const run = playPiece(section.chart, abilityGrade(4), {
      seed: Math.floor(press() * 2 ** 31), mode: 'wait',
      playerAt: (k) => learner.player([section.items[k]!], at),
      endsAt: (judged) => ['stopped', 'rushed'].includes(judge.push(judged).state),
    });
    const wrong = new Set<number>();
    let reached = 0;
    for (const e of run.events) {
      if (e.type !== 'NoteJudged') continue;
      reached = Math.max(reached, e.stepIndex + 1);
      if (e.verdict === 'wrong') wrong.add(e.stepIndex);
    }
    learner.practise(section.items.slice(0, reached), at);
    const whole = bars.first === 0 && bars.last === piece.bars.length - 1;
    const info = { at: isoOf(at), pieceId, mode: 'wait' as const, tempoPercent: 100, section: whole ? null : bars };
    const ended = judge.verdict;
    const cut = ended.state === 'stopped' ? stoppedBarPlay(section.chart, sinceLastBar(run.events), ended.wrong, info) : null;
    log.push(...[...barPlaysFromEvents(run.events, section.chart, info), ...(cut ? [cut] : [])].map((p) => ({ ...p, bar: section.written[p.bar - bars.first]!, auto: true as const })));
    return { events: run.events, reached, slips: wrong.size };
  };

  let progress: LearnProgress = START_PROGRESS;
  const runsAt = plan.map(() => 0);
  let runs = 0, played = 0, learnedOn: number | null = null, last = 0;
  for (let day = 0; day < options.days && learnedOn === null; day++) {
    last = day;
    progress = sitDown(plan, progress, dayOf(day));
    for (let today = 0; today < stepsADay && learnedOn === null; ) {
      const now = currentRun(plan, progress)!;
      const section = sectionOf(now.step);
      const baseline = baselineBpm(progress.bpm ?? []);
      // as LearnSession: a step's run is stopped for speed while it may still be asked again
      const rush = now.kind === 'step' && baseline !== null && (progress.unsteady ?? 0) < TEMPO_RULES.asks ? { chart: section.chart, baselineBpm: baseline } : undefined;
      const judge = new LearnRunJudge(rush, { playOn: byLine(gate, now) || isEarlyPlay(now, progress) });
      const run = play(section, { first: now.firstBar, last: now.lastBar }, day + (SITTING_DAYS * today) / stepsADay, judge);
      if (now.kind === 'step') runsAt[progress.step]!++;
      const within = withinGate(gate, now, progress, { state: judge.verdict.state, slips: run.slips, steps: section.items.length });
      progress = moveOn(plan, progress, now, within, judge, section.chart, run.events, dayOf(day));
      runs++;
      played += run.reached;
      today += Math.max(leastRun, run.reached);
      if (isLearned(plan, progress)) learnedOn = day + 1;
    }
  }
  const rightOn = (day: number) => mean(steps.map((s) => learner.right(itemOf(s.tick), day)));
  const nextDay = rightOn(last + 1), weekLater = rightOn(last + 7);
  play(sectionOf({ firstBar: 0, lastBar: piece.bars.length - 1 }), { first: 0, last: piece.bars.length - 1 }, last + 1, new LearnRunJudge(undefined, { playOn: true }));
  return { learnedOn, runs, played, runsAt, nextDay, weekLater, log };
}

/** The judge's events since the last finished bar, which `stoppedBarPlay` reads. */
function sinceLastBar(events: readonly JudgeEvent[]): JudgeEvent[] {
  return events.slice(events.map((e) => e.type).lastIndexOf('BarCompleted') + 1);
}

/** The progress after a run, as LearnSession keeps it: `within` the run was good enough for the gate. */
function moveOn(plan: readonly LearnStep[], progress: LearnProgress, now: LearnRun, within: boolean, judge: LearnRunJudge, chart: Chart, events: readonly JudgeEvent[], today: string): LearnProgress {
  if (!within) {
    const ended: Partial<Record<typeof judge.verdict.state, RunOutcome>> = { rushed: 'unsteady', flawed: 'flawed' };
    return afterRun(plan, progress, ended[judge.verdict.state] ?? 'stopped', today);
  }
  const tempo = isMeasured(now) ? runTempo(chart, events) : null;
  const { outcome, bpm } = measuredOutcome(progress, tempo);
  const kept = tempo ? withTest(progress, tempo, today, { kind: now.step.kind, firstBar: now.firstBar }) : progress;
  return afterRun(plan, kept, outcome, today, bpm);
}

export type PieceTrialOptions = Omit<PieceJourneyOptions, 'theory' | 'gate'> & { readonly learners: number };

/** A crowd through the piece by one gate. */
export interface PieceTrialRow {
  /** Days until learned: the middle learner and the slowest tenth; who gave up counts all the days. */
  readonly days: number;
  readonly slowDays: number;
  /** The share of the crowd that did not learn the piece. */
  readonly gaveUp: number;
  readonly runs: number;
  readonly nextDay: number;
  readonly weekLater: number;
}

/** A step of the plan where learners are held (`heldRuns`), by the gate. */
export interface HeldStep {
  readonly step: number;
  readonly kind: LearnStep['kind'];
  readonly firstBar: number;
  readonly lastBar: number;
  /** The share of the crowd held there, and the runs the middle learner needed. */
  readonly share: ByTheory<number>;
  readonly runs: ByTheory<number>;
  /** Whether the step holds the crowd, by the three theories together. */
  readonly holds: Verdict;
}

export interface GateTrial {
  readonly rows: ByTheory<PieceTrialRow>;
  readonly held: readonly HeldStep[];
}

export interface PieceTrial {
  readonly piece: string;
  readonly bars: number;
  readonly steps: number;
  readonly gates: Readonly<Record<LearnGate, GateTrial>>;
  /** The gate as built takes `costsDays` times the days of the other and the piece goes no better the day after. */
  readonly costsForNothing: Readonly<Record<Exclude<LearnGate, 'perfect'>, Verdict | null>>;
}

/** The value a share `q` of the crowd stays at or under. */
const quantile = (values: readonly number[], q: number): number => [...values].sort((a, b) => a - b)[Math.max(0, Math.ceil(q * values.length) - 1)]!;

/** A crowd through `piece` by one gate, under each theory: the same learners for every gate. */
export function trialGate(piece: Chart, gate: LearnGate, options: PieceTrialOptions): GateTrial {
  const { heldRuns, heldShare } = PIECE_TRIAL_RULES;
  const seeds = Array.from({ length: options.learners }, (_, i) => options.seed + i);
  const crowd = byTheory((theory) => seeds.map((seed) => {
    // the log is left behind: a crowd's would fill the memory
    const { learnedOn, runs, runsAt, nextDay, weekLater } = learnPiece(piece, { ...options, theory, seed, gate });
    return { learnedOn, runs, runsAt, nextDay, weekLater };
  }));
  const rows = byTheory((theory): PieceTrialRow => {
    const all = crowd[theory], days = all.map((j) => j.learnedOn ?? options.days);
    return {
      days: quantile(days, 0.5), slowDays: quantile(days, 0.9), gaveUp: mean(all.map((j) => (j.learnedOn === null ? 1 : 0))),
      runs: quantile(all.map((j) => j.runs), 0.5), nextDay: mean(all.map((j) => j.nextDay)), weekLater: mean(all.map((j) => j.weekLater)),
    };
  });
  const held = learnPlan(piece).flatMap(({ kind, firstBar, lastBar }, step): HeldStep[] => {
    const share = byTheory((t) => mean(crowd[t].map((j) => (j.runsAt[step]! >= heldRuns ? 1 : 0))));
    const holds = verdict(byTheory((t) => share[t] >= heldShare));
    return holds === 'no' ? [] : [{ step, kind, firstBar, lastBar, share, runs: byTheory((t) => quantile(crowd[t].map((j) => j.runsAt[step]!), 0.5)), holds }];
  });
  return { rows, held };
}

/** The gates' trials of one piece, held against each other. */
export function pieceTrialOf(piece: Chart, pieceId: string, gates: PieceTrial['gates']): PieceTrial {
  const against = (gate: LearnGate) => costsForNothing(gates.perfect.rows, gates[gate].rows);
  return { piece: pieceId, bars: piece.bars.length, steps: buildSteps(piece).length, gates, costsForNothing: { whole: against('whole'), long: against('long'), every: against('every') } };
}

/**
 * Whether the gate as built takes days more than `other` and leaves nothing for them, by the three theories together; null
 * where most of a crowd learned the piece by neither gate, as the days then say nothing.
 */
export function costsForNothing(built: ByTheory<PieceTrialRow>, other: ByTheory<PieceTrialRow>): Verdict | null {
  if (LEARNER_THEORIES.some((t) => Math.min(built[t].gaveUp, other[t].gaveUp) > 0.5)) return null;
  const { costsDays, keptBetter } = PIECE_TRIAL_RULES;
  return verdict(byTheory((t) => built[t].days >= costsDays * other[t].days && built[t].nextDay - other[t].nextDay < keptBetter));
}
