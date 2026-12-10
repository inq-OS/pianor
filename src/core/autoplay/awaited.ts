import { tickToMs, type Chart } from '../chart';
import { buildSteps, type PlayState } from '../judge';
import type { AwaitedStep } from './player';

/** The step ticks of a chart, kept per chart: a screen asks for them on every judge change. */
const ticksByChart = new WeakMap<Chart, readonly number[]>();

function stepTicks(chart: Chart): readonly number[] {
  let ticks = ticksByChart.get(chart);
  if (!ticks) {
    ticks = buildSteps(chart).map((s) => s.tick);
    ticksByChart.set(chart, ticks);
  }
  return ticks;
}

/**
 * What a screen tells the auto-player for a judge's state (ft_1_57 rules 5-6): the keys of the step awaited and how long its longest note is written to sound, under an id that
 * is new for each step of each run (`mark` names the run), or null once the run is over. With a running clock
 * (`timeOfTick`, Tempo mode) the step is due at its time on the song clock; without one it comes the written gap after the
 * step before, at the chart's tempo.
 */
export function awaitedStep(chart: Chart, state: Pick<PlayState, 'done' | 'awaiting' | 'stepIndex'>, mark: string, timeOfTick?: (tick: number) => number | null): AwaitedStep | null {
  if (state.done || state.awaiting.length === 0) return null;
  const ticks = stepTicks(chart);
  const tickOf = (i: number) => ticks[i] ?? 0;
  const keys = state.awaiting.map((i) => chart.notes[i]!.midi);
  const tick = tickOf(state.stepIndex);
  const longest = Math.max(...state.awaiting.map((i) => chart.notes[i]!.dur));
  const at = timeOfTick?.(tick) ?? null;
  if (at !== null) {
    const before = state.stepIndex === 0 ? null : timeOfTick!(tickOf(state.stepIndex - 1));
    const end = timeOfTick!(tick + longest);
    return { keys, id: `${mark}:clock:${state.stepIndex}`, dueAtMs: at, ...(end === null ? {} : { holdMs: end - at }), ...(before === null ? {} : { gapMs: at - before }) };
  }
  const msOf = (t: number) => tickToMs(chart.tempoMap, t, chart.ppq);
  const holdMs = msOf(tick + longest) - msOf(tick);
  if (state.stepIndex === 0) return { keys, id: `${mark}:${state.stepIndex}`, holdMs };
  return { keys, id: `${mark}:${state.stepIndex}`, holdMs, gapMs: msOf(tick) - msOf(tickOf(state.stepIndex - 1)) };
}
