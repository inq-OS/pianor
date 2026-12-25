/**
 * A simulated learner (`learner.ts`, ft_1_71) taken through a whole piece by Learn's own plan and rules (ft_1_32): the steps,
 * the recall check of a new day, the run that ends at its first wrong key, the plays of the whole piece. It tells how many
 * days and runs a gate takes, which step holds a learner, and how the piece goes the day after, for the game's gate and for
 * harder and gentler ones by the accuracy lines (ft_1_67 rule 6). The learner keeps a memory of each step of the piece, and its plays are
 * written as the game's own practice record, marked `auto`. Pure and seeded.
 */
import type { Chart } from '../chart';
import { buildSteps, type JudgeEvent } from '../judge';
import { slipLines } from '../learn/accuracy';
import { afterLap, afterMisses, loopedRun } from '../learn/noteLoop';
import { isLongStep, learnPlan, type LearnStep } from '../learn/plan';
import { afterRun, currentRun, isLearned, isMeasured, measuredOutcome, sitDown, slipsAllowed, START_PROGRESS, withTest, type LearnProgress, type LearnRun, type RunOutcome } from '../learn/progress';
import { LearnRunJudge, type LearnRunVerdict } from '../learn/run';
import { sliceChart } from '../chart/section';
import { keyOutcomes } from '../learn/spots';
import { baselineBpm, runTempo, TEMPO_RULES } from '../learn/tempo';
import type { BarPlay } from '../progression/practiceLog';
import { playsOn, type Habits } from './habits';
import { LEARNER_THEORIES, type LearnerNumbers, type LearnerTheory } from './learner';
import { dayOf, mean, PieceStudent, SITTING_DAYS, SITTING_STEPS } from './pieceStudent';
import { byTheory, verdict, type ByTheory, type Verdict } from './trial';

/**
 * What a run must be to count: `perfect`, every run (a wrong key ends it); `whole`, the last play of the whole piece within the
 * silver accuracy line; `long`, also the joins of chunks, the game's own rule (d300); `every`, each run of the plan. A run read
 * by the line is played to its end.
 */
export const LEARN_GATES = ['perfect', 'whole', 'long', 'every'] as const;
export type LearnGate = (typeof LEARN_GATES)[number];
/** The gate the game has. */
export const GAME_GATE = 'long' satisfies LearnGate;

/** AX-3 provisional: a day's practice and the lines the answers are read by. */
export const PIECE_TRIAL_RULES = {
  /** Steps of music a learner plays in a day: about a quarter of an hour. */
  stepsADay: SITTING_STEPS,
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
  /** Whether the loops of what will not come are played (ft_1_32 rules 24 and 26, ft_1_64 rule 19), as the game does; false leaves them out, to hold it against. Default true. */
  readonly noteLoop?: boolean;
  /** Per written bar, how much less often it comes right when new (`LearnerOptions.harder`): planted, never read off the game's own difficulty score. */
  readonly harder?: readonly number[];
  /** What the learner does beside learning (rule 13). */
  readonly habits?: Habits;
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

/** Whether a gate that is not the game's reads this run by the accuracy line. */
export function byLine(gate: Exclude<LearnGate, typeof GAME_GATE>, { kind, step }: Pick<LearnRun, 'kind' | 'step'>): boolean {
  return gate === 'every' || (gate === 'whole' && kind === 'step' && step.runs > 1);
}

/** The slips a run of `steps` steps may have by the gate; the plays before the last of the whole piece any number, by every gate (d300). */
function slipsByGate(gate: LearnGate, run: LearnRun, progress: LearnProgress, steps: number): number {
  const game = slipsAllowed(run, progress, steps);
  if (gate === GAME_GATE || game === Infinity) return game;
  return byLine(gate, run) ? slipLines(steps).silver : 0;
}

/** Whether a run was good enough for the gate: no wrong key, or by the line few enough of its `steps` slipped. */
export function withinGate(gate: LearnGate, run: LearnRun, progress: LearnProgress, played: { state: LearnRunVerdict['state']; slips: number; steps: number }): boolean {
  if (played.state !== 'flawed') return played.state === 'perfect';
  const allowed = slipsByGate(gate, run, progress, played.steps);
  return allowed < Infinity && played.slips <= allowed;
}

/** What one stage of a piece asked of a learner: the days it took from its first, and every run. */
export interface StageJourney {
  /** The day the stage was won, from 1 for its first day; null when it was not. */
  readonly wonOn: number | null;
  readonly runs: number;
  readonly played: number;
  readonly runsAt: readonly number[];
  /** The day it ended, from 0. */
  readonly lastDay: number;
}

/** A stage as `playDays` plays it: the day begins, whether it is won, and its next run at a moment of the day. */
export interface StageRuns {
  readonly sitDown: (today: string) => void;
  readonly won: () => boolean;
  readonly run: (at: number, today: string) => { reached: number; step: number | null; passed?: boolean };
}

/** A stage played run by run, a day's music a day from `fromDay`, until it is won, `days` days have gone or the learner's habits end it. */
export function playDays(steps: number, fromDay: number, days: number, { seed, habits = {} }: Pick<PieceJourneyOptions, 'seed' | 'habits'>, stage: StageRuns): StageJourney {
  const { leastRun } = PIECE_TRIAL_RULES, { stepsADay = PIECE_TRIAL_RULES.stepsADay, leavesAfter = Infinity, givesUpAfter = Infinity } = habits;
  const runsAt = Array.from({ length: steps }, () => 0);
  let runs = 0, played = 0, lastDay = fromDay, leftInARow = 0;
  for (let day = fromDay; day < fromDay + days && !stage.won() && leftInARow < givesUpAfter; day++) {
    if (!playsOn(habits, seed, day)) continue;
    lastDay = day;
    stage.sitDown(dayOf(day));
    let at: number | null = null, tries = 0;
    leftInARow++;
    for (let today = 0; !stage.won(); ) {
      if (today >= stepsADay) {
        leftInARow = 0;
        break;
      }
      const { reached, step, passed } = stage.run(day + (SITTING_DAYS * today) / SITTING_STEPS, dayOf(day));
      if (step !== null) {
        runsAt[step]!++;
        // a recall check and a loop's laps are no try at the step
        tries = step === at ? tries + 1 : 1;
        at = step;
      }
      runs++;
      played += reached;
      today += Math.max(leastRun, reached);
      if (tries > leavesAfter && step !== null && !passed) break;
    }
  }
  return { wonOn: stage.won() ? lastDay - fromDay + 1 : null, runs, played, runsAt, lastDay };
}

/** The runs of Learn's Notes stage of `piece` as `student` plays them from the first (`LearnSession`'s moves). */
export function notesRuns(piece: Chart, student: PieceStudent, gate: LearnGate, noteLoop = true): StageRuns & { readonly steps: number; readonly progress: () => LearnProgress } {
  const plan = learnPlan(piece);
  let progress: LearnProgress = START_PROGRESS;
  return {
    steps: plan.length,
    progress: () => progress,
    sitDown: (today) => (progress = sitDown(plan, progress, today)),
    won: () => isLearned(plan, progress),
    run: (at, today) => {
      const now = loopedRun(piece, currentRun(plan, progress)!, progress.loop);
      const step = now.kind === 'step' ? progress.step : null;
      const section = student.runSection(now);
      const baseline = baselineBpm(progress.bpm ?? []);
      // as LearnSession: a step's run is stopped for speed while it may still be asked again
      const rush = now.kind === 'step' && baseline !== null && (progress.unsteady ?? 0) < TEMPO_RULES.asks ? { chart: section.chart, baselineBpm: baseline } : undefined;
      const judge = new LearnRunJudge(rush, { playOn: slipsByGate(gate, now, progress, section.items.length) > 0 });
      const run = student.play(section, { first: now.firstBar, last: now.lastBar }, at, judge, now.kind !== 'loop');
      if (now.kind === 'loop') {
        progress = afterLap(progress, judge.verdict.state === 'perfect' ? 'perfect' : 'stopped', today);
        return { reached: run.reached, step: null };
      }
      const before = progress;
      const within = withinGate(gate, now, progress, { state: judge.verdict.state, slips: run.slips, steps: section.items.length });
      progress = moveOn(plan, progress, now, within, judge, section.chart, run.events, today);
      if (noteLoop) {
        progress = afterMisses(piece, now, before, progress, keyOutcomes(piece, sliceChart(piece, now.firstBar, now.lastBar), now.firstBar, run.events));
      }
      return { reached: run.reached, step, passed: step !== null && progress.step > step };
    },
  };
}

/** Learn's Notes stage of `piece` played by `student` from its first run. */
export function playNotes(piece: Chart, student: PieceStudent, gate: LearnGate, days: number, noteLoop = true): StageJourney & { readonly progress: LearnProgress } {
  const stage = notesRuns(piece, student, gate, noteLoop);
  return { ...playDays(stage.steps, 0, days, student.options, stage), progress: stage.progress() };
}

/** One learner through one piece's Notes stage. */
export function learnPiece(piece: Chart, options: PieceJourneyOptions): PieceJourney {
  const student = new PieceStudent(piece, { ...options, firstSight: options.firstSight ?? PIECE_TRIAL_RULES.firstSight });
  const { wonOn, lastDay, runs, played, runsAt } = playNotes(piece, student, options.gate, options.days, options.noteLoop);
  const nextDay = student.rightOn(lastDay + 1), weekLater = student.rightOn(lastDay + 7);
  const last = piece.bars.length - 1;
  student.play(student.sectionOf({ firstBar: 0, lastBar: last }), { first: 0, last }, lastDay + 1, new LearnRunJudge(undefined, { playOn: true }));
  return { learnedOn: wonOn, runs, played, runsAt, nextDay, weekLater, log: student.log };
}

/** The progress after a run, as LearnSession keeps it: `within` the run was good enough for the gate. */
function moveOn(plan: readonly LearnStep[], progress: LearnProgress, now: LearnRun, within: boolean, judge: LearnRunJudge, chart: Chart, events: readonly JudgeEvent[], today: string): LearnProgress {
  if (!within) {
    const ended: Partial<Record<typeof judge.verdict.state, RunOutcome>> = { rushed: 'unsteady', flawed: 'flawed' };
    return afterRun(plan, progress, ended[judge.verdict.state] ?? 'stopped', today);
  }
  const tempo = isMeasured(now) ? runTempo(chart, events) : null;
  // the game counts a slip in a long step only: a gate that lets one by elsewhere passes the run off as perfect
  const slipped = judge.verdict.state === 'flawed' && now.kind === 'step' && isLongStep(now.step);
  const { outcome, bpm } = measuredOutcome(progress, tempo, slipped);
  const kept = tempo ? withTest(progress, tempo, today, { kind: now.step.kind, firstBar: now.firstBar }) : progress;
  return afterRun(plan, kept, outcome, today, bpm);
}

export type PieceTrialOptions = Omit<PieceJourneyOptions, 'theory' | 'gate'> & { readonly learners: number };

/** A crowd through the piece by one gate. */
export interface PieceTrialRow {
  /** Days until learned: the middle learner and the slowest tenth; who gave up counts all the days. */
  readonly days: number;
  readonly slowDays: number;
  /** The share of the crowd that did not learn the piece (or win the stage). */
  readonly gaveUp: number;
  /** The share that began the stage without the one before it (none is locked). */
  readonly unready: number;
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
  /** Perfect runs take `costsDays` times the days of the other gate and the piece goes no better the day after. */
  readonly costsForNothing: Readonly<Record<Exclude<LearnGate, 'perfect'>, Verdict | null>>;
}

/** The value a share `q` of the crowd stays at or under. */
const quantile = (values: readonly number[], q: number): number => [...values].sort((a, b) => a - b)[Math.max(0, Math.ceil(q * values.length) - 1)]!;

/** A crowd's days: the middle learner's and the slowest tenth's, and the share that did not get there in `limit` days. */
export function crowdDays(wonOn: readonly (number | null)[], limit: number): Pick<PieceTrialRow, 'days' | 'slowDays' | 'gaveUp'> {
  const days = wonOn.map((day) => day ?? limit);
  return { days: quantile(days, 0.5), slowDays: quantile(days, 0.9), gaveUp: mean(wonOn.map((day) => (day === null ? 1 : 0))) };
}

/** A crowd, the same learners under each theory, each through its own journey. */
export const crowdOf = <T>({ learners, seed }: Pick<PieceTrialOptions, 'learners' | 'seed'>, journey: (theory: LearnerTheory, seed: number) => T): ByTheory<T[]> =>
  byTheory((theory) => Array.from({ length: learners }, (_, i) => journey(theory, seed + i)));

/** A crowd through `piece` by one gate, under each theory: the same learners for every gate. */
export function trialGate(piece: Chart, gate: LearnGate, options: PieceTrialOptions): GateTrial {
  return gateTrial(learnPlan(piece), options.days, crowdOf(options, (theory, seed) => {
    // the log is left behind: a crowd's would fill the memory
    const { learnedOn, runs, runsAt, nextDay, weekLater } = learnPiece(piece, { ...options, theory, seed, gate });
    return { ready: true, wonOn: learnedOn, runs, runsAt, nextDay, weekLater };
  }));
}

/** A crowd's journeys through one stage of a piece, summed up: its days, what is left, and the steps of the stage's plan that hold it. */
export function gateTrial(plan: readonly LearnStep[], limit: number, crowd: ByTheory<readonly (Pick<StageJourney, 'wonOn' | 'runs' | 'runsAt'> & Pick<PieceTrialRow, 'nextDay' | 'weekLater'> & { readonly ready: boolean })[]>): GateTrial {
  const { heldRuns, heldShare } = PIECE_TRIAL_RULES;
  const rows = byTheory((theory): PieceTrialRow => {
    const all = crowd[theory];
    return {
      ...crowdDays(all.map((j) => j.wonOn), limit), unready: mean(all.map((j) => (j.ready ? 0 : 1))),
      runs: quantile(all.map((j) => j.runs), 0.5), nextDay: mean(all.map((j) => j.nextDay)), weekLater: mean(all.map((j) => j.weekLater)),
    };
  });
  const held = plan.flatMap(({ kind, firstBar, lastBar }, step): HeldStep[] => {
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
 * Whether the harder gate takes days more than `other` and leaves nothing for them, by the three theories together; null
 * where most of a crowd learned the piece by neither gate, as the days then say nothing.
 */
export function costsForNothing(harder: ByTheory<PieceTrialRow>, other: ByTheory<PieceTrialRow>): Verdict | null {
  if (LEARNER_THEORIES.some((t) => Math.min(harder[t].gaveUp, other[t].gaveUp) > 0.5)) return null;
  const { costsDays, keptBetter } = PIECE_TRIAL_RULES;
  return verdict(byTheory((t) => harder[t].days >= costsDays * other[t].days && harder[t].nextDay - other[t].nextDay < keptBetter));
}
