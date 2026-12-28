/**
 * What a round played was against its beat (ft_1_77 rule 5). The beat is the student's own, found and followed by the clock of
 * Learn's Pulse layer (`pulseRun`, ft_1_64 rules 4 and 5): there is no second judge of time, only how far off a step lets a note
 * be. Pure.
 */
import { meterAt, pulseTicks, type Chart } from '../chart';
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
  /** The round counts, or while it is played still may: false only for what no later key can mend. */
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

/** A pace that is asked, not the student's own (ft_1_96): quarter notes a minute, and how early and how late a note may come after a gap of so many beats, in shares of a beat. */
export interface PaceAsked {
  readonly bpm: number;
  readonly early: (beats: number) => number;
  readonly late: (beats: number) => number;
}

/** A tempo that changed by so little with each note that hardly one is off its beat: the notes of the second half show which way. */
function withDrift(notes: readonly SteadyNote[], tune: Chart, drift: number): SteadyNote[] {
  const half = tune.bars.at(-1)!.endTick / 2, side = drift > 0 ? 'early' : 'late';
  return notes.map((n) => (n.side === 'even' && n.tick >= half ? { ...n, side } : n));
}

/** The round of `step` from the judge's events so far, `tune` played in Wait mode; held against `asked` where the pace is not the student's own. */
export function steadyRun(tune: Chart, events: readonly JudgeEvent[], step: Pick<SteadyStep, 'band' | 'off'>, asked?: PaceAsked): SteadyRun {
  // with no pace asked the first two notes set it
  const run = pulseRun(tune, events, null, asked ? { fixedBpm: asked.bpm } : {}), over = events.some((e) => e.type === 'PieceCompleted');
  // before the first note there is no beat to lose
  const slipped = new Set(run.wrongSteps.map((w) => w.step).filter((s) => s > 0));
  // the keyboard's own jitter is let off at any pace, as Pulse does
  const beatMs = run.quarterMs ?? 0, floor = beatMs > 0 ? PULSE_RULES.floorMs / beatMs : 0, pulse = pulseTicks(meterAt(tune.meterMap, 0), tune.ppq);
  const bandAfter = (beats: number, early: boolean): number => (asked ? asked[early ? 'early' : 'late'](beats) : step.band);
  const notes: SteadyNote[] = [];
  const off = new Set(slipped), stopped = new Set<number>();
  for (const [i, note] of run.notes.entries()) {
    // in the first bar the clock is still finding the student's pace
    if (note.deviation === null || note.band === null || note.band === 'pending') continue;
    const beats = (note.tick - (run.notes[i - 1]?.tick ?? note.tick)) / pulse;
    const band = Math.max(floor, bandAfter(beats, note.deviation < 0)), away = Math.abs(note.deviation), even = away <= band + 1e-9 && note.band !== 'stop';
    if (!even) off.add(note.step);
    if (note.band === 'stop') stopped.add(note.step);
    notes.push({ tick: note.tick, side: even ? 'even' : note.deviation < 0 ? 'early' : 'late', far: !even && (note.band === 'stop' || away > 2 * band) });
  }
  const allowed = Math.floor(new Set(tune.notes.map((n) => n.tick)).size * step.off);
  // against a pace asked there is no drift to look for: who asks looks at the whole (`slowRun`)
  const counts = over && run.complete && off.size <= allowed && run.stops + run.searches === 0 && (asked !== undefined || !run.drifted);
  // the other hand's key may still move the time of the note played last
  const last = run.notes.at(-1)?.step, sure = (steps: ReadonlySet<number>) => [...steps].filter((s) => s !== last || slipped.has(s)).length;
  const lost = sure(off) > allowed || sure(stopped) > 0;
  const shown = !asked && over && run.drifted && off.size <= allowed ? withDrift(notes, tune, run.drift) : notes;
  return { notes: shown, played: run.notes.length, off: off.size, allowed, holds: over ? counts : !lost, counts, spread: run.spread, bpm: run.bpm, quarterMs: run.quarterMs };
}
