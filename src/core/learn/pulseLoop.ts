import { z } from 'zod';
import type { LearnStep } from './plan';
import type { PulseAt, PulseProgress, PulseRun } from './pulse';

/**
 * The loop of a Pulse step that will not come (ft_1_64 rule 19): after `after` runs of a step in a row that did not count, its
 * hardest bar is played with the bar that leads into it, over and over, until a lap is even and right; then the step is asked again. A lap earns nothing,
 * moves no step on and is no run of rule 13's record; the loop ends after `most` laps whatever is played. Pure.
 */

/** `AX-3 provisional`: tunables of the System config page (ft_1_63). */
export const PULSE_LOOP_RULES = {
  /** Runs of a step in a row that did not count: they bring the loop. */
  after: 5,
  /** Bars in the loop, the hardest last. */
  bars: 2,
  /** Even laps in a row that end the loop. */
  clean: 1,
  /** The loop ends after this many laps, even or not. */
  most: 6,
};

/** A loop of fewer notes than this has too little of a beat to keep. */
const LEAST_NOTES = 3;

export interface PulseLoop {
  firstBar: number;
  lastBar: number;
  /** Even laps in a row so far, and laps played. */
  clean: number;
  laps: number;
}

/** The runs in a row of the current step, or of the recall check before it, that did not count since its last loop, and in how many of them each bar of the piece was not even. */
export interface UnevenRuns {
  runs: number;
  bars: { bar: number; runs: number }[];
}

const bar = z.int().nonnegative();
/** The saved forms (`PulseProgress.loop` and `.failed`, optional, no version bump: d069.3). */
export const pulseLoopSchema = z.object({ firstBar: bar, lastBar: bar, clean: z.int().nonnegative(), laps: z.int().nonnegative() });
export const unevenRunsSchema = z.object({ runs: z.int().positive(), bars: z.array(z.object({ bar, runs: z.int().positive() })) });

/** The progress without a loop and without the runs counted for one: a new day, a step done, or the loop switched off. */
export function withoutPulseLoop(progress: PulseProgress): PulseProgress {
  if (!progress.loop && !progress.failed) return progress;
  const next = { ...progress };
  delete next.loop;
  delete next.failed;
  return next;
}

/** The bars looped for the hardest bar of the failed runs (the first of those with the most), never the whole step and never too few notes; none left: null. */
function hardestBars(at: PulseAt, run: PulseRun, failed: UnevenRuns): PulseLoop | null {
  for (const hard of [...failed.bars].sort((a, b) => b.runs - a.runs || a.bar - b.bar)) {
    const firstBar = Math.max(at.firstBar, Math.min(hard.bar, at.lastBar) - PULSE_LOOP_RULES.bars + 1);
    const lastBar = Math.min(at.lastBar, firstBar + PULSE_LOOP_RULES.bars - 1);
    // a bar a repeat plays twice has each of its steps twice in the run: one play is counted
    const steps = (bar: number) => run.notes.filter((n) => n.bar + at.firstBar === bar).length / (run.plays?.[bar - at.firstBar] ?? 1);
    const notes = Array.from({ length: lastBar - firstBar + 1 }, (_, i) => steps(firstBar + i)).reduce((a, b) => a + b, 0);
    if (lastBar - firstBar < at.lastBar - at.firstBar && notes >= LEAST_NOTES) return { firstBar, lastBar, clean: 0, laps: 0 };
  }
  return null;
}

/**
 * The progress after a run of `at`, `after` being what the run itself made of `before` (`afterPulseRun`): one more run against the step, or its
 * recall check, when it did not count, with its bars that were not even; enough of them bring the loop. A run that counts, and a layer won, count none.
 */
export function afterUnevenRun(plan: readonly LearnStep[], at: PulseAt, before: PulseProgress, after: PulseProgress, run: PulseRun): PulseProgress {
  if (!run.complete) return after;
  const missed = at.kind === 'recall' ? after.recall : after.uneven > before.uneven;
  if (before.step >= plan.length || !missed) return withoutPulseLoop(after);
  const bars = new Map(before.failed?.bars.map((b) => [b.bar, b.runs]));
  run.bars.forEach((b, i) => {
    if (b && !b.even) bars.set(at.firstBar + i, (bars.get(at.firstBar + i) ?? 0) + 1);
  });
  const failed: UnevenRuns = { runs: (before.failed?.runs ?? 0) + 1, bars: [...bars].map(([b, runs]) => ({ bar: b, runs })).sort((a, b) => a.bar - b.bar) };
  const loop = failed.runs >= PULSE_LOOP_RULES.after ? hardestBars(at, run, failed) : null;
  return loop ? { ...withoutPulseLoop(after), loop } : { ...after, failed };
}

/** Whether a lap played to its end is even and right. */
export const evenLap = (run: PulseRun): boolean => run.complete && run.clean && run.bars.every((b) => b === null || b.even);

/** The progress after a lap of its loop: nothing but the loop moves. */
export function afterPulseLap(progress: PulseProgress, run: PulseRun, today: string): PulseProgress {
  const { loop, ...rest } = progress;
  if (!loop || !run.complete) return progress;
  const next = { ...loop, clean: evenLap(run) ? loop.clean + 1 : 0, laps: loop.laps + 1 };
  const done = next.clean >= PULSE_LOOP_RULES.clean || next.laps >= PULSE_LOOP_RULES.most;
  return { ...rest, lastDay: today, ...(done ? {} : { loop: next }) };
}

/** The run with the loop going on in its place, for the same step; the run itself with no loop, or one outside its bars (the piece was edited since). */
export function loopedPulseRun(at: PulseAt, loop: PulseLoop | undefined): PulseAt {
  return loop && loop.firstBar >= at.firstBar && loop.lastBar <= at.lastBar && loop.firstBar <= loop.lastBar ? { ...at, firstBar: loop.firstBar, lastBar: loop.lastBar, loop } : at;
}
