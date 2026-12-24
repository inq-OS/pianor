import { z } from 'zod';
import type { DayString } from '../contracts';
import type { LearnStep } from './plan';
import type { LearnProgress } from './progress';
import type { PulseProgress } from './pulse';

/**
 * How many runs in a row a step of Learn did not count, per step (ft_1_64 rule 18): what tells the teacher where a student is
 * stuck, and real play how long a student goes on trying (ft_1_71 rule 13). Notes keeps its rows as it is played (`rowsAfter`),
 * since its save has only the current step's misses, and those not in a row; Pulse's are read from the runs it keeps. Pure.
 *
 * Imports from `progress.ts` and `pulse.ts` are types only: the progress keeps the rows in its schema.
 */

/**
 * `AX-3 provisional`, a tunable of the System config page: from `runs` runs in a row that did not count at one step the student
 * is stuck. Above the 6 runs after which Pulse gives way for the day, so a step hard for one day alone is not told, and where a
 * simulated learner of little patience ends the day (ft_1_71 rule 13).
 */
export const STUCK_RULES = { runs: 10 };

export const stepRowSchema = z.object({
  kind: z.enum(['grow', 'confirm', 'join', 'whole']),
  /** The step's chart bars, 0-based and inclusive, and the hand it is played by when one alone. */
  first: z.int().nonnegative(),
  last: z.int().nonnegative(),
  hand: z.enum(['RH', 'LH']).exactOptional(),
  /** The most runs in a row that did not count, and those of the row still open: 0 once a run of the step counted. */
  most: z.int().positive(),
  now: z.int().nonnegative(),
  /** The day of the last run of the step that did not count. */
  day: z.string().min(1),
});

/** One step with a run that did not count. */
export type StepRow = z.infer<typeof stepRowSchema>;

type Before = Pick<LearnProgress, 'rows' | 'misses' | 'unsteady' | 'wholeStreak' | 'recall'>;

/**
 * The rows after a Notes run of `step` (a step's own or its recall check), kept before as `before`: one longer when the run did
 * not count, closed when it did, and all of them closed when the learning moved on to the next step (`movedOn`).
 */
export function rowsAfter(before: Before, step: LearnStep, ended: 'missed' | 'counted' | 'movedOn', today: DayString): StepRow[] | undefined {
  const { rows } = before;
  const same = (r: StepRow) => r.kind === step.kind && r.first === step.firstBar && r.last === step.lastBar && r.hand === step.hand;
  if (ended !== 'missed') return rows?.map((r) => (ended === 'movedOn' || same(r) ? { ...r, now: 0 } : r));
  // the first row of a piece begun before the rows were kept: with none of its runs counted, the step's misses were all in a row
  const earlier = rows === undefined && !before.recall && before.wholeStreak === 0 ? before.misses + (before.unsteady ?? 0) : 0;
  const kept = rows?.find(same);
  const now = (kept?.now ?? earlier) + 1;
  const row: StepRow = {
    kind: step.kind, first: step.firstBar, last: step.lastBar, ...(step.hand ? { hand: step.hand } : {}),
    most: Math.max(kept?.most ?? 0, now), now, day: today,
  };
  // the step missed last stands last
  return [...(rows ?? []).filter((r) => !same(r)), row];
}

/** Pulse's rows, from the runs it keeps (the latest `MAX_PULSE_TESTS`) and its count at the step played now. */
export function pulseRows(pulse: PulseProgress | undefined): StepRow[] {
  const rows = new Map<string, StepRow & { step: number }>();
  const tests = pulse?.tests ?? [];
  for (const { kind, firstBar, bars, step, counts, day } of tests) {
    const key = `${step} ${kind} ${firstBar}`;
    const kept = rows.get(key);
    if (counts) {
      if (kept) kept.now = 0;
      continue;
    }
    const now = (kept?.now ?? 0) + 1;
    rows.delete(key);
    rows.set(key, { kind, first: firstBar, last: firstBar + Math.max(1, bars.length) - 1, most: Math.max(kept?.most ?? 0, now), now, day, step });
  }
  const lastStep = tests.at(-1)?.step;
  return [...rows.values()].map(({ step, ...row }) => {
    // won, the layer is played again for a better medal; a step left behind is not the one the student is at
    const open = pulse!.signature === undefined && (step === pulse!.step || step === lastStep) ? row.now : 0;
    // the runs of a long row that are no longer kept are still in the step's own count, all in a row while none has counted
    const now = open > 0 && step === pulse!.step && pulse!.streak === 0 ? Math.max(open, pulse!.uneven) : open;
    return { ...row, now, most: Math.max(row.most, now) };
  });
}

/** A piece's rows in the two layers whose steps ask again and again. */
export interface LearnRows {
  notes: readonly StepRow[];
  pulse: readonly StepRow[];
}

export const learnRows = (progress: Pick<LearnProgress, 'rows' | 'pulse'>): LearnRows => ({ notes: progress.rows ?? [], pulse: pulseRows(progress.pulse) });

export const isStuck = (runs: number): boolean => runs >= STUCK_RULES.runs;

/** The step of a layer that took the most runs in a row (of equals the latest), after it the one the student is stuck at now when that is another. */
export function hardestSteps(rows: readonly StepRow[]): StepRow[] {
  const most = [...rows].reverse().reduce<StepRow | null>((a, b) => (a === null || b.most > a.most ? b : a), null);
  const at = [...rows].reverse().find((r) => isStuck(r.now));
  return [...(most ? [most] : []), ...(at && at !== most ? [at] : [])];
}

/** A step as the teacher is told it: where the student is now with its open row, or one left behind with its longest. */
export interface ToldStep {
  step: StepRow;
  now: boolean;
  runs: number;
}

/** The hardest steps in the order they are told, the one the student is at now first: stuck there, or its open row is its longest. */
export function toldSteps(rows: readonly StepRow[]): ToldStep[] {
  const told = hardestSteps(rows).map((step): ToldStep => {
    const now = isStuck(step.now) || (step.now > 0 && step.now === step.most);
    return { step, now, runs: now ? step.now : step.most };
  });
  return [...told.filter((s) => s.now), ...told.filter((s) => !s.now)];
}

/** Whether the student is stuck at a step of the piece now, in Notes or in Pulse. */
export function stuckNow(progress: Pick<LearnProgress, 'rows' | 'pulse'>): boolean {
  const { notes, pulse } = learnRows(progress);
  return [...notes, ...pulse].some((r) => isStuck(r.now));
}
