import type { Chart } from '../chart';
import type { DayString } from '../contracts';
import { learnPlan } from './plan';
import { isLearned, learnHands, learnStepBars, type LearnProgress, type LearnSettings } from './progress';
import { PULSE_RULES, pulsePlan, START_PULSE, type PulseProgress } from './pulse';

/**
 * The order of Notes and Pulse inside a piece (ft_1_64 rule 17): a Pulse step opens as soon as Notes has confirmed its bars, so
 * a chunk is sure in pitch and in pulse before the joins rehearse it. Only the order is decided here; nothing is locked. Pure.
 */

/** The runs of today in a row, the latest first, that did not count. */
function triesToday({ tests = [] }: PulseProgress, today: DayString): number {
  let tries = 0;
  for (const test of [...tests].reverse()) {
    if (test.counts || test.day !== today) break;
    tries++;
  }
  return tries;
}

/**
 * Whether the Pulse step awaited now comes before Notes goes on: Notes, not yet learned, has finished a confirmation play or a
 * join of both hands over all its bars, and the step has not failed `PULSE_RULES.chunkTries` runs in a row today (it then gives
 * way until the next day, so Pulse never holds up Notes).
 */
export function pulseDue(piece: Chart, kept: LearnProgress, settings: LearnSettings, today: DayString): boolean {
  const notes = learnPlan(piece, learnStepBars(kept, settings), learnHands(kept, settings));
  if (isLearned(notes, kept)) return false;
  const confirmed = notes.slice(0, kept.step).filter((s) => s.kind !== 'grow' && s.hand === undefined);
  if (confirmed.length === 0) return false;
  const pulse = kept.pulse ?? START_PULSE;
  const step = pulsePlan(piece)[pulse.step];
  return step !== undefined && confirmed.some((s) => s.firstUnit <= step.firstUnit && s.lastUnit >= step.lastUnit) && triesToday(pulse, today) < PULSE_RULES.chunkTries;
}

/**
 * The layer the sitting goes on in after a run of `layer` moved the progress from `before` to `after`: to Pulse when a
 * confirmation play or a join in Notes just counted and its Pulse step is due; back to Notes when the due Pulse steps are done
 * or gave way. Else it stays, so Pulse opened from its gate ahead of Notes goes on as Pulse.
 */
export function layerAfterRun(layer: 'notes' | 'pulse', piece: Chart, before: LearnProgress, after: LearnProgress, settings: LearnSettings, today: DayString): 'notes' | 'pulse' {
  const due = (kept: LearnProgress) => pulseDue(piece, kept, settings, today);
  if (layer === 'pulse') return due(before) && !due(after) ? 'notes' : 'pulse';
  if (after.step <= before.step) return 'notes';
  const done = learnPlan(piece, learnStepBars(after, settings), learnHands(after, settings))[before.step];
  return done !== undefined && done.kind !== 'grow' && done.hand === undefined && due(after) ? 'pulse' : 'notes';
}
