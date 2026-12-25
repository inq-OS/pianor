import { z } from 'zod';
import { heardMs, type Chart } from '../chart';
import { unrollRepeats, type PlayChart } from '../chart/repeats';
import { buildSteps } from '../judge/steps';
import type { JudgeEvent } from '../judge/types';
import { performanceRun, PERFORMANCE_RULES } from './performance';
import type { PulseRun } from './pulse';

/**
 * The mistakes of a piece counted per stage at their spots (ft_1_67 rules 9 to 12, slice 4): each slip of a run is counted at
 * its spot of the written piece (the bar and the beat) under the stage that trains its cause, and a later right play clears it.
 * The one sore-bar record of a piece: Performance, Pulse and Tempo write it, the gates' pins and the grind screen read it, and
 * Kiur's challenge move will (d351). Pure.
 */

/** The stages a mistake is counted under, in the order a piece is learned. */
export type SpotStage = 'notes' | 'pulse' | 'tempo';

export const SPOT_STAGES: readonly SpotStage[] = ['notes', 'pulse', 'tempo'];

/** The stage of `layer` that mistakes are counted under; null for a layer that has none (Performance, a side quest). */
export function spotStageOf(layer: string): SpotStage | null {
  return SPOT_STAGES.find((s) => s === layer) ?? null;
}

/** One spot of the written piece with mistakes under one stage: `count` slips there since it was last played right. */
export interface Spot {
  /** The written bar, from 0. */
  bar: number;
  /** The written tick of the step. */
  tick: number;
  stage: SpotStage;
  count: number;
}

/** The saved form (`LearnProgress.spots`, optional, no version bump: d069.3). */
export const spotsSchema = z.array(z.object({
  bar: z.int().nonnegative(),
  tick: z.int().nonnegative(),
  stage: z.enum(['notes', 'pulse', 'tempo']),
  count: z.int().positive(),
}));

/** The stage a run is of: its right plays clear the spots of that stage and the ones before it. */
export type RunStage = SpotStage | 'performance';

const RANK: Record<RunStage, number> = { notes: 0, pulse: 1, tempo: 2, performance: 3 };

/** A key pressed in a run: its pitch, its time as the judge heard it (`timeMs`), and ms from the chart's first beat. */
export interface Press {
  midi: number;
  timeMs: number;
  ms: number;
}

/** One judged step of a run at its written spot: `slip` the stage its mistake is counted under, null when it was played right. */
export interface StepOutcome {
  bar: number;
  tick: number;
  slip: SpotStage | null;
}

/**
 * The cause of each slipped step of a run on the strict clock (`chart` the chart played, `percent` its tempo), by step of
 * `buildSteps(chart)`; null for a step played right, not judged or not over. `AX-3 provisional` (rule 13):
 * - a wrong key is counted under Notes;
 * - the right key pressed early or late beyond its window, with the steps round it played right, under Pulse;
 * - the right key too late, or a note missed, where steps are closer than `fastMs` (a run of fast notes), and every slip of a
 *   breakdown (`breakdownSteps` in a row), under Tempo;
 * - a note missed among slower notes with no key for it, under Notes: the key was not found.
 * A key early or late enough to fall in the next or the step before's window is a wrong key there to the judge; it is taken
 * back to the step whose missed note it is, so one late key is one mistake. A key outside every window the judge does not
 * see: `presses`, the run's keys on the chart's own clock, find it between a missed note's neighbours.
 */
export function slipCauses(chart: Chart, events: readonly JudgeEvent[], percent: number, presses: readonly Press[] = []): (SpotStage | null)[] {
  const steps = buildSteps(chart);
  const run = performanceRun(chart, events);
  const wrongs = steps.map(() => [] as number[]);
  const missed = steps.map(() => new Set<number>());
  for (const e of events) {
    if (e.type === 'NoteMissed') missed[e.stepIndex]?.add(chart.notes[e.noteIndex]!.midi);
    else if (e.type === 'NoteJudged' && e.verdict === 'wrong') wrongs[e.stepIndex]?.push(e.midi);
  }
  // a wrong key that is the missed note of the step before (late) or after (early)
  const late = new Set<number>();
  const early = new Set<number>();
  const own = wrongs.map((keys, j) => keys.filter((midi) => {
    if (missed[j - 1]?.has(midi)) {
      late.add(j - 1);
      return false;
    }
    if (missed[j + 1]?.has(midi)) {
      early.add(j + 1);
      return false;
    }
    return true;
  }));
  // where each step is heard: a swing piece's second eighths late, as the clock plays them
  const ms = steps.map((s) => (heardMs(chart, s.tick) * 100) / percent);
  // the missed note's key pressed outside every window, between the step before and the step after; a key the judge took
  // (a repeated note played late or early in its own window) is never taken for this one
  const judged = new Set(events.flatMap((e) => (e.type === 'NoteJudged' ? [`${e.midi}@${e.timeMs}`] : [])));
  const unjudged = presses.filter((p) => !judged.has(`${p.midi}@${p.timeMs}`));
  missed.forEach((pitches, i) => {
    if (pitches.size === 0 || late.has(i) || early.has(i)) return;
    const before = i > 0 ? ms[i - 1]! : -Infinity;
    const after = i + 1 < steps.length ? ms[i + 1]! : Infinity;
    for (const p of unjudged) {
      if (!pitches.has(p.midi)) continue;
      if (p.ms > before && p.ms < ms[i]!) early.add(i);
      else if (p.ms >= ms[i]! && p.ms < after) late.add(i);
    }
  });
  const slipped = (j: number) => run.verdicts[j] === 'slip' && (own[j]!.length > 0 || missed[j]!.size > 0);

  // the slips of a breakdown: judged steps in order, rows of slips of `breakdownSteps` or more
  const breakdown = new Set<number>();
  const order = run.verdicts.flatMap((v, i) => (v === null ? [] : [i]));
  let row: number[] = [];
  const closeRow = () => {
    if (row.length >= PERFORMANCE_RULES.breakdownSteps) row.forEach((i) => breakdown.add(i));
    row = [];
  };
  for (const i of order) {
    if (slipped(i)) row.push(i);
    else closeRow();
  }
  closeRow();

  const fastAt = (i: number) => (i > 0 && ms[i]! - ms[i - 1]! < PERFORMANCE_RULES.fastMs) || (i + 1 < steps.length && ms[i + 1]! - ms[i]! < PERFORMANCE_RULES.fastMs);
  const at = order.indexOf.bind(order);
  const rightAround = (i: number) => {
    const k = at(i);
    return [order[k - 1], order[k + 1]].every((j) => j === undefined || !slipped(j));
  };

  return steps.map((_, i) => {
    if (!slipped(i)) return null;
    if (own[i]!.length > 0) return 'notes';
    if (breakdown.has(i)) return 'tempo';
    if (late.has(i) || early.has(i)) {
      if (late.has(i) && fastAt(i)) return 'tempo';
      return rightAround(i) ? 'pulse' : 'tempo';
    }
    return fastAt(i) ? 'tempo' : 'notes';
  });
}

/**
 * Each judged step of a Performance run at its written spot (rule 9): `play` the piece as played (`unrollRepeats(piece)`, the
 * second time through a repeat at its written bar), `percent` the run's tempo.
 */
export function performanceOutcomes(piece: Chart, play: PlayChart, events: readonly JudgeEvent[], percent: number, presses: readonly Press[] = []): StepOutcome[] {
  const steps = buildSteps(play.chart);
  const run = performanceRun(play.chart, events);
  const causes = slipCauses(play.chart, events, percent, presses);
  return steps.flatMap((step, i) => {
    const verdict = run.verdicts[i];
    if (verdict !== 'right' && verdict !== 'slip') return [];
    const written = play.writtenNote[step.noteIndices[0]!] ?? step.noteIndices[0]!;
    return [{ bar: play.writtenBar[step.bar] ?? step.bar, tick: piece.notes[written]?.tick ?? step.tick, slip: causes[i] ?? null }];
  });
}

/** A step of a chart as played, at its written bar and tick in the piece. */
export interface WrittenStep {
  readonly step: number;
  readonly bar: number;
  readonly tick: number;
  readonly noteIndices: readonly number[];
}

/** The written spot of each step of a section's chart as played: `section` written, starting at the piece's bar `firstBar`. */
function sectionSpots(piece: Chart, section: Chart, firstBar: number): (WrittenStep & { playedBar: number })[] {
  const play = unrollRepeats(section);
  const offset = piece.bars[firstBar]!.startTick;
  return buildSteps(play.chart).map((step, j) => {
    const note = section.notes[play.writtenNote[step.noteIndices[0]!]!]!;
    return { step: j, playedBar: step.bar, bar: (play.writtenBar[step.bar] ?? step.bar) + firstBar, tick: note.tick + offset, noteIndices: step.noteIndices };
  });
}

/** How a layer read a played bar: every step off the beat (`slow`), or those of its steps that came back on the click after one that was off (`back`), which are right. */
export interface BarRead {
  slow: boolean;
  back?: readonly number[];
}

/**
 * Each step of a run measured on the Pulse clock (a Pulse run, a Tempo run) at its written spot (rule 9): `section` the bars
 * of `piece` it played, as written, from its bar `firstBar`, and `pulse` the run measured on them with the repeats unrolled. A
 * wrong key is a Notes slip; a key off the beat (out of Pulse's bands, a stop) a Pulse slip; a step played right, or right with
 * no gap before it to judge, null. `timed: false` reads the keys alone. `barOf` says how a played bar is read: `null` not at
 * all, `slow` every step of it off the beat (a Tempo bar not at its tempo).
 */
export function measuredOutcomes(
  piece: Chart, section: Chart, firstBar: number, pulse: PulseRun, options: { timed?: boolean; barOf?: (playedBar: number) => BarRead | null } = {},
): StepOutcome[] {
  const wrong = new Set(pulse.wrongSteps.map((w) => w.step));
  const byStep = new Map(pulse.notes.map((n) => [n.step, n]));
  return sectionSpots(piece, section, firstBar).flatMap(({ step, playedBar, bar, tick }): StepOutcome[] => {
    const read: BarRead | null = options.barOf ? options.barOf(playedBar) : { slow: false };
    if (!read) return [];
    if (wrong.has(step)) return [{ bar, tick, slip: 'notes' }];
    const band = byStep.get(step)?.band;
    if (band === undefined) return [];
    if (options.timed === false) return [{ bar, tick, slip: null }];
    // a step not judged for time (the run's first, no gap before it): no Pulse mistake, but played right in a bar at tempo it
    // clears its spot, so a spot on the piece's first step can clear
    if (band === null) return read.slow ? [] : [{ bar, tick, slip: null }];
    if (!read.slow && read.back?.includes(step)) return [{ bar, tick, slip: null }];
    if (read.slow || band === 'out' || band === 'stop') return [{ bar, tick, slip: 'pulse' }];
    return band === 'pending' ? [] : [{ bar, tick, slip: null }];
  });
}

/**
 * Each step of a Notes run so far whose every key was found, at its written spot: `slip` null when it was right the first time,
 * Notes after a wrong key; a step with a key still to play gives none. `section` and `firstBar` as `measuredOutcomes`.
 */
export function keyOutcomes(piece: Chart, section: Chart, firstBar: number, events: readonly JudgeEvent[]): StepOutcome[] {
  return stepKeyOutcomes(sectionSpots(piece, section, firstBar), events);
}

/** `keyOutcomes` of a run whose steps' written spots are known (an exchange's answer, ft_1_52 rule 10). */
export function stepKeyOutcomes(steps: readonly WrittenStep[], events: readonly JudgeEvent[]): StepOutcome[] {
  const wrong = new Set<number>();
  const right = new Set<number>();
  for (const e of events) {
    if (e.type !== 'NoteJudged') continue;
    if (e.verdict === 'wrong') wrong.add(e.stepIndex);
    else right.add(e.noteIndex);
  }
  return steps.flatMap(({ step, bar, tick, noteIndices }): StepOutcome[] => {
    if (wrong.has(step)) return [{ bar, tick, slip: 'notes' }];
    return noteIndices.every((n) => right.has(n)) ? [{ bar, tick, slip: null }] : [];
  });
}

const key = (bar: number, tick: number) => `${bar}:${tick}`;

/**
 * The spots after a run of `stage` (rules 9 and 12): each slip adds one to its spot's count (a new spot at one); a spot played
 * right in the run (every time the run played it) is cleared when its stage is the run's or an earlier one; a right key early
 * or late (a Pulse slip) still clears the Notes spot there, its key was found. Spots keep their order, new ones come last.
 */
export function afterStageRun(spots: readonly Spot[], stage: RunStage, outcomes: readonly StepOutcome[]): Spot[] {
  const slips = new Map<string, SpotStage[]>();
  const played = new Set<string>();
  for (const o of outcomes) {
    const k = key(o.bar, o.tick);
    played.add(k);
    if (o.slip !== null) slips.set(k, [...(slips.get(k) ?? []), o.slip]);
  }
  /** Up to which stage a spot is cleared where it was played: -1 none. */
  const clearsTo = (k: string): number => {
    if (!played.has(k)) return -1;
    const there = slips.get(k);
    if (!there) return RANK[stage];
    return there.every((s) => s === 'pulse') ? RANK.notes : -1;
  };
  const kept = spots.filter((s) => RANK[s.stage] > clearsTo(key(s.bar, s.tick))).map((s) => ({ ...s }));
  for (const o of outcomes) {
    if (o.slip === null) continue;
    const found = kept.find((s) => s.bar === o.bar && s.tick === o.tick && s.stage === o.slip);
    if (found) found.count++;
    else kept.push({ bar: o.bar, tick: o.tick, stage: o.slip, count: 1 });
  }
  return kept;
}

/** The spots after a run that only clears: a right play clears as in `afterStageRun`, a slip keeps its spot's count as it was and adds none. */
export function clearedSpots(spots: readonly Spot[], stage: RunStage, outcomes: readonly StepOutcome[]): Spot[] {
  const after = afterStageRun(spots, stage, outcomes);
  return spots.filter((s) => after.some((a) => a.bar === s.bar && a.tick === s.tick && a.stage === s.stage)).map((s) => ({ ...s }));
}

/** The learning progress with its spots, the field left out when none is left (d069.3). */
export function withSpots<T extends { spots?: Spot[] }>(progress: T, spots: Spot[]): T {
  const next: T = { ...progress, spots };
  if (spots.length === 0) delete next.spots;
  return next;
}

/** The mistakes counted under each stage (rule 10): the number on its gate's pin. */
export function spotCounts(spots: readonly Spot[] | undefined): Record<SpotStage, number> {
  const counts: Record<SpotStage, number> = { notes: 0, pulse: 0, tempo: 0 };
  for (const s of spots ?? []) counts[s.stage] += s.count;
  return counts;
}

/** The spots in the grind screen's order (rule 11): by stage (Notes, Pulse, Tempo), then the most mistakes, then the piece's order. */
export function grindOrder(spots: readonly Spot[]): Spot[] {
  return [...spots].sort((a, b) => RANK[a.stage] - RANK[b.stage] || b.count - a.count || a.bar - b.bar || a.tick - b.tick);
}
