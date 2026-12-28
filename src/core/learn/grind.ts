import { MIN_TEMPO_PERCENT, type TempoRun } from '../autotrain/director';
import { barReader, tempoRunChart } from '../autotrain/spots';
import type { PlayedBar } from '../autotrain/verdict';
import type { Chart } from '../chart';
import { buildSteps } from '../judge/steps';
import { PERFORMANCE_RULES } from './performance';
import type { PulseRun } from './pulse';
import { clearedSpots, grindOrder, measuredOutcomes, type Spot, type SpotStage, type StepOutcome } from './spots';

/**
 * Grind the mistakes (ft_1_67 rule 11): the director of the grind screen, as pure moves over a plain state the screen carries
 * from one lap to the next. The piece's counted mistakes become chips, one per bar and stage; each has a proposed loop and
 * setup; a chip that holds its laps in a row is cleared from the mistake record and the next one comes up.
 */

/** The mistakes of one bar under one stage: one loop clears them together. */
export interface GrindChip {
  /** The written bar, from 0. */
  bar: number;
  stage: SpotStage;
  /** The written ticks of its spots, in order. */
  ticks: number[];
  /** The mistakes counted at them when the screen opened. */
  count: number;
}

/** Where a visit to the grind screen stands: plain data, never saved (the mistake record is). */
export interface GrindState {
  /** Every chip of the visit; a cleared one keeps its place. */
  chips: readonly GrindChip[];
  /** The chip worked on now. */
  at: number;
  /** Laps held in a row on it. */
  held: number;
  /** Laps played on it. */
  laps: number;
  /** A Tempo chip's lap tempo, percent of the written tempo, once it has moved from the proposed start. */
  percent?: number;
  /** The loop's bars as the student set them, in place of the proposed ones. */
  loop?: { firstBar: number; lastBar: number };
}

/** One lap: a run of the Tempo layer's shape, so the practice screen plays it the same way. */
export type GrindLap = Omit<TempoRun, 'kind'> & { kind: 'grind' };

/** What the setup of a chip reads: the piece as written, Performance's tempo (percent) and the size of a tempo step (percent). */
export interface GrindContext {
  piece: Chart;
  target: number;
  tempoStep: number;
}

/** The chips of the counted mistakes in the screen's order (by stage, then the most mistakes); a spot whose note is no longer in the piece gives none. */
export function grindChips(piece: Chart, spots: readonly Spot[]): GrindChip[] {
  const written = new Set(buildSteps(piece).map((s) => `${s.bar}:${s.tick}`));
  const chips = new Map<string, GrindChip>();
  for (const s of spots) {
    if (!written.has(`${s.bar}:${s.tick}`)) continue;
    const key = `${s.stage}:${s.bar}`;
    const chip = chips.get(key) ?? { bar: s.bar, stage: s.stage, ticks: [], count: 0 };
    chips.set(key, { ...chip, ticks: [...chip.ticks, s.tick].sort((a, b) => a - b), count: chip.count + s.count });
  }
  return grindOrder([...chips.values()].map((c) => ({ ...c, tick: c.ticks[0]! }))).map(({ bar, stage }) => chips.get(`${stage}:${bar}`)!);
}

/** The screen opened from the gate of `from`: at that stage's first chip, else at the first; null with no mistake to work on. */
export function openGrind(piece: Chart, spots: readonly Spot[], from?: SpotStage): GrindState | null {
  const chips = grindChips(piece, spots);
  if (chips.length === 0) return null;
  return { chips, at: Math.max(0, chips.findIndex((c) => c.stage === from)), held: 0, laps: 0 };
}

/** The mistakes of `chip` are gone from the record. */
export function chipCleared(spots: readonly Spot[], chip: GrindChip): boolean {
  return !spots.some((s) => s.stage === chip.stage && s.bar === chip.bar && chip.ticks.includes(s.tick));
}

/** The tempo a Tempo chip's laps start at: one step below Performance's. */
function startPercent({ target, tempoStep }: GrindContext): number {
  return Math.max(Math.min(MIN_TEMPO_PERCENT, target), target - tempoStep);
}

/**
 * The bars proposed for a chip: its bar, looped with the landing note after it. A mistake of time on the bar's first step is
 * in the gap that leads to it, so that loop begins a bar earlier.
 */
export function proposedLoop(piece: Chart, chip: GrindChip): { firstBar: number; lastBar: number } {
  const first = buildSteps(piece).find((s) => s.bar === chip.bar);
  const led = chip.stage !== 'notes' && chip.bar > 0 && first !== undefined && chip.ticks.includes(first.tick);
  return { firstBar: led ? chip.bar - 1 : chip.bar, lastBar: chip.bar };
}

/**
 * The lap to play now (rule 11): Notes in Wait mode with no click; Pulse at the student's own pace with the beat lane, on the
 * Pulse clock; Tempo with the click and its count-in at the chip's tempo, on the clock fixed at it.
 */
export function grindLap(ctx: GrindContext, state: GrindState): GrindLap {
  const chip = state.chips[state.at]!;
  const loop = state.loop ?? proposedLoop(ctx.piece, chip);
  const tempo = chip.stage === 'tempo';
  return {
    kind: 'grind', ...loop, landing: loop.lastBar < ctx.piece.bars.length - 1,
    percent: tempo ? state.percent ?? startPercent(ctx) : ctx.target,
    click: tempo, countIn: tempo, timed: chip.stage !== 'notes', clock: tempo ? 'fixed' : 'lock', lane: chip.stage === 'pulse', lap: state.laps + 1,
  };
}

/** The laps a chip needs in a row, for its rings: those held, and those to go (`missionRuns`, the last one at Performance's tempo). */
export function grindRings(ctx: GrindContext, state: GrindState): { held: number; of: number } {
  const { missionRuns } = PERFORMANCE_RULES;
  const steps = state.chips[state.at]!.stage === 'tempo' ? Math.ceil(Math.max(0, ctx.target - grindLap(ctx, state).percent) / ctx.tempoStep) + 1 : 1;
  return { held: state.held, of: state.held + Math.max(missionRuns - state.held, steps) };
}

/**
 * Each step of a finished lap at its written spot, as its stage judges it: Notes by the keys alone, Pulse on the Pulse clock,
 * Tempo also at the click's tempo by whole bars (`bars`, the lap as `playedBars` reads it). One gap
 * is no bar's pace: the landing note is judged on the beat only.
 */
export function grindOutcomes(piece: Chart, lap: GrindLap, pulse: PulseRun, bars: readonly PlayedBar[]): StepOutcome[] {
  const read = barReader(bars);
  const barOf = (i: number) => (lap.clock !== 'fixed' ? { slow: false } : (bars[i]?.bar ?? 0) <= lap.lastBar ? read(i) : { ...read(i), slow: false });
  return measuredOutcomes(piece, tempoRunChart(piece, lap), lap.firstBar, pulse, { timed: lap.timed, barOf });
}

/** A lap holds when it was played to its end with every step right for its stage. */
export function lapHolds(outcomes: readonly StepOutcome[], complete: boolean): boolean {
  return complete && outcomes.length > 0 && outcomes.every((o) => o.slip === null);
}

/** What a finished lap leaves: the visit's state, the mistake record, and whether the chip was cleared by it. */
export interface GrindMove {
  state: GrindState;
  spots: Spot[];
  cleared: boolean;
  /** No chip is left with a mistake. */
  over: boolean;
}

/**
 * The director's move after a lap (rule 11). A lap that holds counts; the chip that has held its laps in a row is cleared from
 * the record with what else its last lap played right (`afterStageRun`), and the next chip still open comes up. A Tempo chip's
 * tempo rises a step with each lap held, up to Performance's, and stays where it is when one is not. `AX-3 provisional:` a
 * single lap writes nothing to the record, neither a mistake nor a clearing.
 */
export function afterGrindLap(ctx: GrindContext, state: GrindState, spots: readonly Spot[], outcomes: readonly StepOutcome[], complete: boolean): GrindMove {
  const chip = state.chips[state.at]!;
  const lap = grindLap(ctx, state);
  const laps = state.laps + 1;
  const stay = (next: GrindState): GrindMove => ({ state: next, spots: [...spots], cleared: false, over: false });
  if (!lapHolds(outcomes, complete)) return stay({ ...state, held: 0, laps, ...(chip.stage === 'tempo' ? { percent: lap.percent } : {}) });
  const held = state.held + 1;
  const { of } = grindRings(ctx, state);
  if (held < of) return stay({ ...state, held, laps, ...(chip.stage === 'tempo' ? { percent: Math.min(ctx.target, lap.percent + ctx.tempoStep) } : {}) });
  const own = (s: Spot) => s.stage === chip.stage && s.bar === chip.bar && chip.ticks.includes(s.tick);
  const left = clearedSpots(spots, chip.stage, outcomes).filter((s) => !own(s));
  const next = nextOpen(state, left);
  if (next === null) return { state: { ...state, held, laps }, spots: left, cleared: true, over: true };
  return { state: pickChip(state, next), spots: left, cleared: true, over: false };
}

/** The next chip after the current one with a mistake still counted, round the row; null when none is left. */
function nextOpen(state: GrindState, spots: readonly Spot[]): number | null {
  const { chips, at } = state;
  for (let k = 1; k <= chips.length; k++) {
    const i = (at + k) % chips.length;
    if (!chipCleared(spots, chips[i]!)) return i;
  }
  return null;
}

/** The student picks chip `at`: its laps start from none, at its proposed setup. */
export function pickChip(state: GrindState, at: number): GrindState {
  return state.chips[at] ? { chips: state.chips, at, held: 0, laps: 0 } : state;
}

/** The lowest and highest tempo (percent) a Tempo mistake's laps can start at. */
export function grindTempoRange({ target }: GrindContext): { min: number; max: number } {
  return { min: Math.min(MIN_TEMPO_PERCENT, target), max: target };
}

/** The student sets the lap tempo of a Tempo chip to `percent`, never above Performance's: its laps start from none; the same state where nothing changes. */
export function setGrindTempo(ctx: GrindContext, state: GrindState, percent: number): GrindState {
  if (state.chips[state.at]!.stage !== 'tempo') return state;
  const { min, max } = grindTempoRange(ctx), to = Math.min(max, Math.max(min, percent));
  return to === grindLap(ctx, state).percent ? state : { ...state, held: 0, laps: 0, percent: to };
}

/** The student marks the loop's ends, A and B (core_03): kept wide enough to hold the chip's bar; its laps start from none. */
export function setGrindLoop(ctx: GrindContext, state: GrindState, first: number, last: number): GrindState {
  const { bar } = state.chips[state.at]!;
  const end = ctx.piece.bars.length - 1;
  const firstBar = Math.max(0, Math.min(first, last, bar)), lastBar = Math.min(end, Math.max(first, last, bar));
  return { ...state, held: 0, laps: 0, loop: { firstBar, lastBar } };
}
