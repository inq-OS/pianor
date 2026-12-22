import { type Chart, heardMs } from '../chart';
import { tieChain, tieLinks } from '../chart/ties';
import { buildSteps, type PlayState } from '../judge';
import type { AwaitedStep } from './player';

/** The step ticks of a chart and each step's hand tick (`handTicks`), kept per chart: a screen asks for them on every judge change. */
const ticksByChart = new WeakMap<Chart, { ticks: readonly number[]; hand: readonly (number | null)[] }>();

function stepTicks(chart: Chart): { ticks: readonly number[]; hand: readonly (number | null)[] } {
  let found = ticksByChart.get(chart);
  if (!found) {
    const steps = buildSteps(chart);
    found = { ticks: steps.map((s) => s.tick), hand: handTicks(steps) };
    ticksByChart.set(chart, found);
  }
  return found;
}

/** Per note, its written length through every note tied after it, kept per chart. */
const soundByChart = new WeakMap<Chart, readonly number[]>();

/**
 * How long note `index` is written to sound, in ticks: its own length and every note tied after it (a tie continuation is
 * no new press, so the key stays down through it). Found by the laps sweep on the corpus: the clean player let go of a
 * tied note at its first part's end, and the Tempo judge rightly called the hold short.
 */
export function soundingTicks(chart: Chart, index: number): number {
  let found = soundByChart.get(chart);
  if (!found) {
    const links = tieLinks(chart, new Set(chart.tracks.map((t) => t.id)));
    found = chart.notes.map((n, i) => {
      const last = tieChain(links, i).at(-1);
      return last === undefined ? n.dur : chart.notes[last]!.tick + chart.notes[last]!.dur - n.tick;
    });
    soundByChart.set(chart, found);
  }
  return found[index]!;
}

/**
 * Per step, the tick of the last step before it that a hand of this step also played, or null: the pace a hand moves at is
 * the time from there (rule 6), not from the step before, which may be the other hand's. Found by the sweep on imported
 * pieces: a dotted rhythm in one hand against triplets in the other leaves 40 ticks between the hands' notes, and the clean
 * player took that for its speed and slipped.
 */
export function handTicks(steps: readonly { tick: number; hands: readonly ('RH' | 'LH')[] }[]): (number | null)[] {
  const last = new Map<string, number>();
  return steps.map((s) => {
    const before = s.hands.map((h) => last.get(h)).filter((t): t is number => t !== undefined);
    for (const h of s.hands) last.set(h, s.tick);
    // a step with no hand known (an exercise chart) keeps the step before as its pace
    return before.length > 0 ? Math.max(...before) : null;
  });
}

/**
 * What a screen tells the auto-player for a judge's state (ft_1_57 rules 5-6): the keys of the step awaited and how long its longest note is written to sound, under an id that
 * is new for each step of each run (`mark` names the run), or null once the run is over. With a running clock
 * (`timeOfTick`, Tempo mode) the step is due at its time on the song clock and the game goes on without it, unless its clock `waits` for the player (the following clock); without one it comes the written gap after the
 * step before, at the chart's tempo.
 */
export function awaitedStep(chart: Chart, state: Pick<PlayState, 'done' | 'awaiting' | 'stepIndex'>, mark: string, timeOfTick?: (tick: number) => number | null, waits = false): AwaitedStep | null {
  if (state.done || state.awaiting.length === 0) return null;
  const { ticks, hand } = stepTicks(chart);
  const handTick = hand[state.stepIndex] ?? null;
  const tickOf = (i: number) => ticks[i] ?? 0;
  const keys = state.awaiting.map((i) => chart.notes[i]!.midi);
  const handOf = new Map(chart.tracks.map((t) => [t.id, t.hand]));
  const keyHands = state.awaiting.map((i) => handOf.get(chart.notes[i]!.track));
  const tick = tickOf(state.stepIndex);
  const longest = Math.max(...state.awaiting.map((i) => soundingTicks(chart, i)));
  const at = timeOfTick?.(tick) ?? null;
  if (at !== null) {
    const before = state.stepIndex === 0 ? null : timeOfTick!(tickOf(state.stepIndex - 1));
    const next = state.stepIndex + 1 < ticks.length ? timeOfTick!(tickOf(state.stepIndex + 1)) : null;
    const end = timeOfTick!(tick + longest);
    const handAt = handTick === null ? null : timeOfTick!(handTick);
    return { keys, keyHands, id: `${mark}:clock:${state.stepIndex}`, dueAtMs: at, ...(end === null ? {} : { holdMs: end - at }), ...(before === null ? {} : { gapMs: at - before }), ...(next === null ? {} : { nextGapMs: next - at }), ...(handAt === null ? {} : { paceMs: at - handAt }), ...(waits ? {} : { movesOn: true }) };
  }
  const msOf = (t: number) => heardMs(chart, t);
  const holdMs = msOf(tick + longest) - msOf(tick);
  const nextGap = state.stepIndex + 1 < ticks.length ? { nextGapMs: msOf(tickOf(state.stepIndex + 1)) - msOf(tick) } : {};
  if (state.stepIndex === 0) return { keys, keyHands, id: `${mark}:${state.stepIndex}`, holdMs, ...nextGap };
  return { keys, keyHands, id: `${mark}:${state.stepIndex}`, holdMs, gapMs: msOf(tick) - msOf(tickOf(state.stepIndex - 1)), ...nextGap, ...(handTick === null ? {} : { paceMs: msOf(tick) - msOf(handTick) }) };
}
