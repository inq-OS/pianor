import { heardMs, tickToMs, type Chart } from '../chart';
import { buildSteps } from '../judge/steps';
import { TempoMode } from '../judge/tempo';
import type { JudgeEvent, NoteEvent, PlayState } from '../judge/types';
import { median } from '../median';
import { onPianoKeys, StandInMode, type KeyPlan } from '../piano/standIn';
import { Transport } from '../transport';
import { PERFORMANCE_RULES, performanceRun, type PerformanceRun } from './performance';
import type { Press } from './spots';

/**
 * The steady offset of a Performance run (ft_1_67 rule 14). The keyboard's delay differs from one session to the next, and
 * the run's clock is silent after the count-in, so a student who plays evenly a little behind or ahead of it cannot hear it;
 * in fast notes, whose windows are short, such an offset turns right notes into slips. Once the run is over its own keys tell
 * the offset, and the run is judged again with it taken off. Read from the run itself and never kept, so a first run needs no
 * history and no run spoils the next. Pure.
 */

/** A key is looked for up to this many times `offsetMs` from its note's time; a key written again within twice that tells nothing. */
const REACH = 2;
/** The run is read in this many parts of as many notes: a steady offset is the same in each, a drag moves from part to part. */
const PARTS = 3;
/** The offset is at least this many times its drift: the middle of a drag that begins on the beat is only 1.5 times. */
const OVER_DRIFT = 2;
/** A median absolute deviation times this is the standard deviation of a normal spread. */
const MAD_TO_SD = 1.4826;

/** How a run's keys lie against its clock, ms. */
export interface TimingPhase {
  /** The middle of the timing errors (positive: late). */
  ms: number;
  /** Their spread round it, robust (a standard deviation). */
  spreadMs: number;
  /** The most the middle of one part of the run, or of its slow notes, lies from the whole run's. */
  driftMs: number;
}

/**
 * How the right keys of a run lie against its clock (`presses` on the clock of `chart`, `percent` its tempo): for each note
 * the nearest press of its key. The judge's own errors would not do: it drops the late half of fast notes. Null with fewer
 * than `offsetNotes` notes to read.
 */
export function timingPhase(chart: Chart, presses: readonly Press[], percent: number): TimingPhase | null {
  const reach = REACH * PERFORMANCE_RULES.offsetMs;
  const steps = buildSteps(chart);
  const times = steps.map((s) => (heardMs(chart, s.tick) * 100) / percent);
  const pressed = new Map<number, number[]>();
  for (const p of presses) pressed.set(p.midi, [...(pressed.get(p.midi) ?? []), p.ms]);
  /** The notes of the run: `alone` when no other press could be taken for theirs. */
  const notes: { midi: number; ms: number; slow: boolean; alone: boolean }[] = [];
  const lastOfKey = new Map<number, (typeof notes)[number]>();
  steps.forEach((step, i) => {
    const ms = times[i]!;
    const gap = Math.min(ms - (times[i - 1] ?? -Infinity), (times[i + 1] ?? Infinity) - ms);
    // a swing piece's second eighth is right at two places, so it tells no offset
    const placed = Math.abs(ms - (tickToMs(chart.tempoMap, step.tick, chart.ppq) * 100) / percent) < 1;
    for (const n of step.noteIndices) {
      const { midi } = chart.notes[n]!;
      const before = lastOfKey.get(midi);
      const apart = before === undefined || ms - before.ms >= 2 * reach;
      if (before && !apart) before.alone = false;
      const note = { midi, ms, slow: gap >= PERFORMANCE_RULES.fastMs, alone: apart && placed };
      lastOfKey.set(midi, note);
      notes.push(note);
    }
  });
  const errors = notes.filter((n) => n.alone).flatMap(({ midi, ms, slow }) => {
    const near = (pressed.get(midi) ?? []).map((p) => p - ms).filter((e) => Math.abs(e) <= reach);
    return near.length === 0 ? [] : [{ slow, ms: near.reduce((a, b) => (Math.abs(b) < Math.abs(a) ? b : a)) }];
  });
  if (errors.length < Math.max(PARTS, PERFORMANCE_RULES.offsetNotes)) return null;
  const middleOf = (of: readonly { ms: number }[]) => median(of.map((e) => e.ms))!;
  const middle = middleOf(errors);
  const cut = (k: number) => Math.floor((k * errors.length) / PARTS);
  const parts = Array.from({ length: PARTS }, (_, k) => errors.slice(cut(k), cut(k + 1)));
  // the student late in the fast notes alone is late, not offset: with slow notes to tell by, they must agree
  const slow = errors.filter((e) => e.slow);
  if (slow.length >= PERFORMANCE_RULES.offsetNotes) parts.push(slow);
  return {
    ms: middle, spreadMs: MAD_TO_SD * median(errors.map((e) => Math.abs(e.ms - middle)))!,
    driftMs: Math.max(...parts.map((p) => Math.abs(middleOf(p) - middle))),
  };
}

/**
 * The steady offset of a run (rule 14), ms, positive late: the middle of its timing when that is a phase and not the way it
 * was played (a small spread, the same all through the run), at most `offsetMs` either way; 0 when there is none.
 */
export function steadyOffset(chart: Chart, presses: readonly Press[], percent: number): number {
  const { offsetMs, offsetSpreadMs, offsetDriftMs } = PERFORMANCE_RULES;
  const phase = offsetMs > 0 ? timingPhase(chart, presses, percent) : null;
  if (!phase || phase.spreadMs > offsetSpreadMs || phase.driftMs > offsetDriftMs || Math.abs(phase.ms) < OVER_DRIFT * phase.driftMs) return 0;
  return Math.max(-offsetMs, Math.min(offsetMs, phase.ms));
}

/** What a run was played with: its chart and tempo, and how it lies on a piano too short for it. */
export interface RunPlayed {
  chart: Chart;
  percent: number;
  /** Every key down and up after the one that started the clock, on the chart's own clock (`timeMs` 0 its first beat). */
  keys: readonly NoteEvent[];
  plan?: KeyPlan | null;
}

/** A run judged: the judge's events, the keys as it heard them, its numbers and the state of its notes. */
export interface JudgedRun {
  events: JudgeEvent[];
  presses: Press[];
  run: PerformanceRun;
  state: PlayState;
}

/** The run judged from its keys on the strict clock as Performance plays it, `offsetMs` taken off every key. */
export function judgedAgain({ chart, percent, keys, plan = null }: RunPlayed, offsetMs = 0): JudgedRun {
  const transport = new Transport(chart, { tempoPercent: percent, countInBars: 0 });
  transport.start(0);
  const mode = onPianoKeys(chart, new TempoMode(chart, transport), plan);
  const presses: Press[] = [];
  const events: JudgeEvent[] = [];
  for (const key of keys) {
    const k = { ...key, timeMs: key.timeMs - offsetMs };
    if (k.kind === 'on' && k.velocity > 0) presses.push({ midi: k.midi, timeMs: k.timeMs, ms: k.timeMs });
    events.push(...(mode.advance?.(k.timeMs) ?? []), ...mode.handle(k));
  }
  events.push(...(mode.advance?.(Number.MAX_SAFE_INTEGER) ?? []));
  // on the chart's own clock, the time a fermata was held left out (core_09.AC110)
  const heard = (mode instanceof StandInMode ? mode.presses : presses).map((p) => ({ ...p, ms: transport.writtenMsAt(p.timeMs)! }));
  return { events, presses: heard, run: performanceRun(chart, events), state: mode.getState() };
}

/**
 * The run that ended with `live` numbers judged again without its steady offset (rule 14), or null when it stands as it was
 * judged: no slip, no steady offset, or nothing gained by taking it off. A run never comes out worse than it was seen.
 */
export function settledRun(played: RunPlayed, live: PerformanceRun, presses: readonly Press[]): JudgedRun | null {
  if (live.slips === 0) return null;
  const offset = steadyOffset(played.chart, presses, played.percent);
  if (offset === 0) return null;
  const again = judgedAgain(played, offset);
  return again.run.slips < live.slips && (live.breakdown || !again.run.breakdown) ? again : null;
}
