import { z } from 'zod';
import type { DayString } from '../contracts';
import type { Chart } from '../chart';
import { buildSteps } from '../judge/steps';
import type { JudgeEvent } from '../judge/types';
import type { GateNumber, LayerStatus } from './pieceMap';
import type { LearnProgress, Medal } from './progress';
import { accuracyMedal } from './accuracy';
import { baselineBpm } from './tempo';

/**
 * Learn's fourth stage, Performance (ft_1_67, d373): the whole learned piece played from the staff on the strict clock (Tempo
 * mode, core_01), nothing waiting for a wrong key. Pure: a step's verdict, the run's numbers, whether it counts and its medal,
 * the stage's medal over days, its tempo and its gate.
 *
 * Imports from `progress.ts` and `pieceMap.ts` are types only: `progress.ts` keeps this stage's progress in its schema.
 */

/**
 * `AX-3 provisional` (ft_1_67 rule 13), tunables of the System config page's Learn group: the stage is silver with silver runs
 * on `silverDays` days and gold with gold runs on `goldDays` days; `breakdownSteps` slipped steps in a row are a breakdown; a spot of the grind screen holds
 * after `missionRuns` laps in a row (slice 4); steps closer than `fastMs` (ms, at the run's tempo) are a run of fast notes, whose
 * late or missed note is counted under Tempo (rule 9, `slipCauses`). The steady offset taken off a run once it is over (rule 14,
 * `steadyOffset`): at most `offsetMs`, from at least `offsetNotes` right keys whose spread is at most `offsetSpreadMs` and whose
 * middle moves at most `offsetDriftMs` through the run.
 */
export const PERFORMANCE_RULES = {
  silverDays: 2, goldDays: 3, breakdownSteps: 4, missionRuns: 2, fastMs: 300, offsetMs: 60, offsetNotes: 8, offsetSpreadMs: 40, offsetDriftMs: 10,
};

/** The lowest medal a run must reach to count when neither the student nor the teacher chose one (rule 5, `AX-3 provisional`). */
export const DEFAULT_COUNTS_FROM: Medal = 'silver';

/** The medals a player may choose as the lowest that counts, strictest first (rule 5). */
export const COUNTS_FROM: readonly Medal[] = ['gold', 'silver', 'bronze'];

/** The most Performance runs kept per piece, oldest out first (`AX-3 provisional`, as Pulse's `MAX_PULSE_TESTS`). */
export const MAX_PERFORMANCE_TESTS = 60;

/** A step of the run (rule 4): right, a slip, not judged (null: a fermata's step), or not over yet. */
export type StepVerdict = 'right' | 'slip' | 'pending' | null;

export interface PerformanceRun {
  /** Per step of the chart played (`buildSteps`). */
  verdicts: StepVerdict[];
  /** Steps judged (every step but a fermata's), of them right, and slipped. */
  judged: number;
  right: number;
  slips: number;
  /** Slips with a judged step after them, and of them those whose next step was right (rule 4: First sight's recovery). */
  recoverable: number;
  recovered: number;
  /** `breakdownSteps` judged steps in a row slipped. */
  breakdown: boolean;
  /** Every judged step is over: the clock reached the piece's end. */
  ended: boolean;
  /** The bars with a slip, in order, once each (the brackets after the run, rule 7). */
  slipBars: number[];
}

const RANK: Record<Medal, number> = { bronze: 0, silver: 1, gold: 2 };
const atLeast = (medal: Medal, floor: Medal): boolean => RANK[medal] >= RANK[floor];

/**
 * A run from the judge's events (`chart` the chart played, Tempo mode on the strict clock). Read again after every event it
 * gives the run so far. A step is right when every key of it is right inside its playing window (the judge's `correct`, early
 * or late) with no wrong key in it; a wrong key or a missed note makes it a slip. A step under a fermata is not judged, as in
 * Pulse; grace notes are no steps.
 */
export function performanceRun(chart: Chart, events: readonly JudgeEvent[]): PerformanceRun {
  const steps = buildSteps(chart);
  const right = new Set<number>();
  const missed = new Set<number>();
  const wrongSteps = new Set<number>();
  for (const e of events) {
    if (e.type === 'NoteMissed') missed.add(e.noteIndex);
    else if (e.type === 'NoteJudged') {
      if (e.verdict === 'wrong') wrongSteps.add(e.stepIndex);
      else right.add(e.noteIndex);
    }
  }
  const fermata = (i: number) => [...steps[i]!.noteIndices, ...steps[i]!.tiedNoteIndices].some((n) => chart.notes[n]!.articulations?.includes('fermata'));
  const verdicts: StepVerdict[] = steps.map((step, i) => {
    if (fermata(i)) return null;
    if (wrongSteps.has(i) || step.noteIndices.some((n) => missed.has(n))) return 'slip';
    return step.noteIndices.every((n) => right.has(n)) ? 'right' : 'pending';
  });

  const judged = verdicts.filter((v) => v !== null);
  let recoverable = 0;
  let recovered = 0;
  let inRow = 0;
  let breakdown = false;
  const slipBars = new Set<number>();
  // the judged steps in order: a fermata's step neither breaks nor makes a row
  const order = verdicts.flatMap((v, i) => (v === null ? [] : [i]));
  order.forEach((i, k) => {
    const v = verdicts[i];
    if (v !== 'slip') {
      if (v === 'right') inRow = 0;
      return;
    }
    slipBars.add(steps[i]!.bar);
    inRow++;
    if (inRow >= PERFORMANCE_RULES.breakdownSteps) breakdown = true;
    const next = order[k + 1];
    if (next === undefined || verdicts[next] === 'pending') return;
    recoverable++;
    if (verdicts[next] === 'right') recovered++;
  });
  return {
    verdicts, judged: judged.length,
    right: judged.filter((v) => v === 'right').length, slips: judged.filter((v) => v === 'slip').length,
    recoverable, recovered, breakdown, ended: judged.length > 0 && !judged.includes('pending'),
    slipBars: [...slipBars].sort((a, b) => a - b),
  };
}

/**
 * A run's medal by the accuracy lines (rule 6, `accuracyMedal`): the tightest line its slips are within for its judged steps,
 * once it ended with no breakdown; null otherwise.
 */
export function runAccuracy(run: Pick<PerformanceRun, 'ended' | 'breakdown' | 'slips' | 'judged'>): Medal | null {
  return run.ended && !run.breakdown ? accuracyMedal(run.judged, run.slips) : null;
}

/** Whether a run counts (rule 5): it ended, with no breakdown, at `countsFrom` or a better medal. */
export function runCounts(run: Pick<PerformanceRun, 'ended' | 'breakdown' | 'slips' | 'judged'>, countsFrom: Medal): boolean {
  const medal = runAccuracy(run);
  return medal !== null && atLeast(medal, countsFrom);
}

/** A counted run's medal (rule 6): its accuracy line; null when it does not count. */
export function runMedal(run: Pick<PerformanceRun, 'ended' | 'breakdown' | 'slips' | 'judged'>, countsFrom: Medal): Medal | null {
  return runCounts(run, countsFrom) ? runAccuracy(run) : null;
}

/**
 * The lowest medal a player's run must reach to count (rule 5): the teacher's choice when set, else the student's own, else
 * `DEFAULT_COUNTS_FROM`. `byTeacher`: the student's control shows it greyed.
 */
export function countsFrom(own: Medal | undefined, teacher: Medal | undefined): { medal: Medal; byTeacher: boolean } {
  if (teacher !== undefined) return { medal: teacher, byTeacher: true };
  return { medal: own ?? DEFAULT_COUNTS_FROM, byTeacher: false };
}

/** The lowest medal that counts for a player (rule 5) from their learning settings: the teacher's choice over the student's. */
export function runCountsFrom(settings: { performanceCounts?: Medal | undefined; teacherCounts?: Medal | undefined }): { medal: Medal; byTeacher: boolean } {
  return countsFrom(settings.performanceCounts, settings.teacherCounts);
}

/** Where a run's tempo came from (rule 2). */
export type PerformanceTempoFrom = 'tempo' | 'held' | 'pulse' | 'notes' | 'written';

/**
 * The tempo of a Performance run (rule 2), percent of the piece's first tempo mark: the tempo Tempo won (the target its final
 * pass counted at); before that the fastest tempo every bar holds in Tempo; else the last counted Pulse pace; else the Notes
 * baseline; else the written tempo. `AX-3 provisional:` never above the written tempo, since Performance proves the piece as
 * written, not faster.
 */
export function performancePercent(piece: Chart, kept: LearnProgress): { percent: number; from: PerformanceTempoFrom } {
  const written = piece.tempoMap[0]!.bpm;
  const of = (bpm: number) => Math.max(1, Math.min(100, Math.round((100 * bpm) / written)));
  const tempo = kept.tempo;
  const keep = (percent: number) => Math.max(1, Math.min(100, Math.round(percent)));
  if (tempo?.medal !== undefined && tempo.wonAt !== undefined) return { percent: keep(tempo.wonAt), from: 'tempo' };
  const held = tempo && tempo.held.length > 0 ? Math.min(...tempo.held) : 0;
  if (held > 0) return { percent: keep(held), from: 'held' };
  if (kept.pulse?.bpm !== undefined) return { percent: of(kept.pulse.bpm), from: 'pulse' };
  const notes = baselineBpm(kept.bpm ?? []);
  if (notes !== null) return { percent: of(notes), from: 'notes' };
  return { percent: 100, from: 'written' };
}

/** One run as kept (rule 12): whole numbers. */
export interface PerformanceTest {
  day: DayString;
  /** The run's tempo, percent of the piece's first tempo mark. */
  percent: number;
  /** Steps judged, right, slipped; slips with a step after them and of them recovered. */
  steps: number;
  right: number;
  slips: number;
  recovered: number;
  recoverable: number;
  breakdown?: true;
  /** The run reached the end: false when it was left before. */
  ended?: false;
  counts: boolean;
  medal?: Medal;
  /** The bars with a slip. */
  bars: number[];
}

/** A day with a counted run and the best medal of that day's runs (rule 6). */
export interface PerformanceDay {
  day: DayString;
  medal: Medal;
}

/** Where a piece stands in Performance (rule 12): saved with its learning progress (`LearnProgress.performance`), optional (d069.3). */
export interface PerformanceProgress {
  /** The stage's medal: raised by later runs, never lowered. */
  medal?: Medal;
  /** The days with a counted run, in order, each once. */
  days: PerformanceDay[];
  lastDay: DayString | null;
  tests?: PerformanceTest[];
}

export const START_PERFORMANCE: PerformanceProgress = { days: [], lastDay: null };

const medalSchema = z.enum(['gold', 'silver', 'bronze']);
const count = z.int().nonnegative();

export const performanceProgressSchema = z.object({
  medal: medalSchema.exactOptional(),
  days: z.array(z.object({ day: z.string().min(1), medal: medalSchema })),
  lastDay: z.string().min(1).nullable(),
  tests: z.array(z.object({
    day: z.string().min(1),
    percent: z.int().positive(),
    steps: count,
    right: count,
    slips: count,
    recovered: count,
    recoverable: count,
    breakdown: z.literal(true).exactOptional(),
    ended: z.literal(false).exactOptional(),
    counts: z.boolean(),
    medal: medalSchema.exactOptional(),
    bars: z.array(count),
  })).exactOptional(),
});

/** The days whose best counted run is at least `floor`. */
const daysAt = (days: readonly PerformanceDay[], floor: Medal): number => days.filter((d) => atLeast(d.medal, floor)).length;

/**
 * The stage's medal from its counted days (rule 6): bronze with one, silver with silver runs or better on `silverDays` days,
 * gold with clean runs on `goldDays` days; null with none.
 */
export function stageMedal(days: readonly PerformanceDay[]): Medal | null {
  if (days.length === 0) return null;
  if (daysAt(days, 'gold') >= PERFORMANCE_RULES.goldDays) return 'gold';
  if (daysAt(days, 'silver') >= PERFORMANCE_RULES.silverDays) return 'silver';
  return 'bronze';
}

/**
 * The progress after a run played `today` at `percent`, counting from the medal `countsFrom` (rules 5, 6 and 12): the run kept, a counted run's
 * medal entered for its day (a day keeps its best), the stage's medal raised, never lowered.
 */
export function afterPerformanceRun(progress: PerformanceProgress, run: PerformanceRun, at: { countsFrom: Medal; percent: number; today: DayString }): PerformanceProgress {
  const medal = runMedal(run, at.countsFrom);
  const test: PerformanceTest = {
    day: at.today, percent: Math.max(1, Math.round(at.percent)), steps: run.judged, right: run.right, slips: run.slips,
    recovered: run.recovered, recoverable: run.recoverable, ...(run.breakdown ? { breakdown: true as const } : {}), ...(run.ended ? {} : { ended: false as const }),
    counts: medal !== null, ...(medal ? { medal } : {}), bars: run.slipBars,
  };
  const tests = [...(progress.tests ?? []), test].slice(-MAX_PERFORMANCE_TESTS);
  if (medal === null) return { ...progress, lastDay: at.today, tests };
  const kept = progress.days.find((d) => d.day === at.today);
  const days = kept
    ? progress.days.map((d) => (d.day === at.today && !atLeast(d.medal, medal) ? { ...d, medal } : d))
    : [...progress.days, { day: at.today, medal }];
  const won = stageMedal(days);
  const stage = won === null ? progress.medal : progress.medal !== undefined && atLeast(progress.medal, won) ? progress.medal : won;
  return { ...progress, ...(stage ? { medal: stage } : {}), days, lastDay: at.today, tests };
}

/** The clean runs on different days that win gold: how many are done of how many, and whether today's is among them, so the next counts on another day only (rule 6). */
export function goldDays(progress: PerformanceProgress | undefined, today: DayString): { done: number; of: number; tomorrow: boolean } {
  const days = progress?.days ?? [], of = PERFORMANCE_RULES.goldDays, done = Math.min(daysAt(days, 'gold'), of);
  return { done, of, tomorrow: done < of && days.some((d) => d.day === today && d.medal === 'gold') };
}

/**
 * The Performance gate (rule 8): its medal, begun once a run was played, and its number: the days with a gold run, of
 * `goldDays` (`2/3`), the count that leads to gold.
 */
export function performanceStatus(progress: PerformanceProgress | undefined): LayerStatus {
  const golden = progress ? daysAt(progress.days, 'gold') : 0;
  const numbers: GateNumber[] = [{ kind: 'days', done: Math.min(golden, PERFORMANCE_RULES.goldDays), of: PERFORMANCE_RULES.goldDays }];
  return { medal: progress?.medal ?? null, started: progress?.lastDay !== null && progress?.lastDay !== undefined, numbers };
}

/** What Performance has painted on a piece (rule 8), for the prize column, the book and the map. */
export interface PerformanceRewards {
  /** The piece's final double barline in the stage's medal; null before the stage is won. */
  barline: { medal: Medal | null };
}

/** The rewards of a piece from its Performance progress (none: no run yet). */
export function performanceRewards(progress: PerformanceProgress | undefined): PerformanceRewards {
  return { barline: { medal: progress?.medal ?? null } };
}
