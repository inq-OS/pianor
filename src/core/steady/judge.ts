/**
 * What a round played was against its beat (ft_1_77 rule 5). The beat is the student's own, found and followed by the clock of
 * Learn's Pulse layer (`pulseRun`, ft_1_64 rules 4 and 5): there is no second judge of time, only how far off a step lets a note
 * be. Pure.
 */
import type { Chart } from '../chart';
import type { JudgeEvent } from '../judge';
import { PULSE_RULES, pulseRun } from '../learn/pulse';
import type { SteadyStep } from './steps.ts';

/** A note played, against the beat: in its place, or early or late, far off at twice the step's band or after a stop. */
export interface SteadyNote {
  readonly tick: number;
  readonly side: 'even' | 'early' | 'late';
  readonly far: boolean;
}

export interface SteadyRun {
  readonly notes: readonly SteadyNote[];
  /** The notes played so far. */
  readonly played: number;
  /** Notes off their beat or played after a wrong key, and the notes that may be. */
  readonly off: number;
  readonly allowed: number;
  /** Nothing so far keeps the round from counting. */
  readonly holds: boolean;
  /** The round counts: played to its end, and it held. */
  readonly counts: boolean;
  /** The spread of the notes around the beat, in shares of a beat (`PulseRun.spread`). */
  readonly spread: number;
  /** The student's own pace, in quarter notes a minute; null before two notes were played. */
  readonly bpm: number | null;
  /** A quarter note at that pace now (ms). */
  readonly quarterMs: number | null;
}

/** The round of `step` from the judge's events so far, `tune` played in Wait mode. */
export function steadyRun(tune: Chart, events: readonly JudgeEvent[], step: SteadyStep): SteadyRun {
  // no pace is asked, so the first two notes set it
  const run = pulseRun(tune, events, null);
  const slipped = new Set(run.wrongSteps.map((w) => w.step));
  // the keyboard's own jitter is let off at any pace, as Pulse does
  const beatMs = run.quarterMs ?? 0, band = beatMs > 0 ? Math.max(step.band, PULSE_RULES.floorMs / beatMs) : step.band;
  const notes: SteadyNote[] = [];
  let off = [...slipped].length;
  for (const note of run.notes) {
    // in the first bar the clock is still finding the student's pace
    if (note.deviation === null || note.band === null || note.band === 'pending') continue;
    const late = Math.abs(note.deviation), even = late <= band + 1e-9 && note.band !== 'stop';
    if (!even && !slipped.has(note.step)) off += 1;
    notes.push({ tick: note.tick, side: even ? 'even' : note.deviation < 0 ? 'early' : 'late', far: !even && (note.band === 'stop' || late > 2 * band) });
  }
  const allowed = Math.floor(new Set(tune.notes.map((n) => n.tick)).size * step.off);
  const holds = off <= allowed && run.stops + run.searches === 0 && (!run.complete || Math.abs(run.drift) < PULSE_RULES.driftMax);
  return { notes, played: run.notes.length, off, allowed, holds, counts: run.complete && holds, spread: run.spread, bpm: run.bpm, quarterMs: run.quarterMs };
}
