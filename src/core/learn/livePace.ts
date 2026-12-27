import type { Chart } from '../chart';
import { beatQuarters, meterAt, MS_PER_MINUTE, msPerBeat, nearerGapMs, pulsesPerBar, pulseTicks, tickToMs } from '../chart';
import type { JudgeEvent } from '../judge/types';
import { groupBeatsOf } from '../transport/transport';
import { paceMark, paceOff, type PaceMark } from '../layout/beat';
import { onsetsOf, runTempo, slippedBetween, wrongTimes } from './tempo';

/**
 * The live pace of a learning run (core_13 rule 9, ft_1_32 rule 8): the student's own pace, never a given one. The pace is the
 * run's own once three keys are played (its usual gap, as the run's evenness is judged), and before that the piece's
 * baseline tempo when it has one. Each key's gap is held against it: even, early or late, and far off when the run's verdict
 * would not count it as even. Pure.
 */
export interface LearnPace {
  /** Beats of a whole bar, counted in the meter's pulse as the click counts them (d332: 2 in 6/8). */
  beats: number;
  /** A beat in quarters when it is not one quarter (1.5 in 6/8, d332); a quarter when left out. */
  beatQuarters?: number;
  /** The beats that start a group in an odd meter (core_09.AC99). */
  groupBeats?: number[];
  /** A quarter note at the student's pace where the latest key stands, in ms (longer in a slower part of a song); null before a pace is known. */
  beatMs: number | null;
  /** The latest key played: its tick in the chart played, its place in beats (pulses) from its bar's first beat, its time, and its mark against the pace (none when a wrong key was played in its gap). */
  press: { tick: number; place: number; atMs: number; mark: PaceMark | null } | null;
}

/** A mark is placed at most this many beats from its dot, so a long stop does not send it far. */
const MARK_REACH = 1;

/** Where `tick` falls in its bar, in beats of the meter's pulse; a short first bar (a pick-up) is counted back from its end. */
function placeInBar(chart: Chart, bar: number, tick: number, beats: number): number {
  const span = chart.bars[bar];
  if (!span) return 0;
  const pulse = pulseTicks(meterAt(chart.meterMap, span.startTick), chart.ppq);
  const short = span.endTick - span.startTick < beats * pulse;
  return short && bar === 0 ? beats - (span.endTick - tick) / pulse : (tick - span.startTick) / pulse;
}

/**
 * The pace for a run so far: `chart` the chart the judge plays, `events` its events, `baselineBpm` the piece's
 * baseline tempo (null before the first measured run).
 */
export function learnPace(chart: Chart, events: readonly JudgeEvent[], baselineBpm: number | null): LearnPace {
  const points = onsetsOf(chart, events);
  const last = points[points.length - 1];
  // the pulse of the bar the latest key is in (core_09.AC78): the click restarts at every key, so it follows a meter change
  const meter = meterAt(chart.meterMap, last ? chart.bars[last.bar]?.startTick ?? 0 : 0);
  const beats = pulsesPerBar(meter, chart.ppq);
  const quarters = beatQuarters(meter, chart.ppq);
  const pulse = quarters === 1 ? {} : { beatQuarters: quarters }, groups = groupBeatsOf(meter);
  const ownBpm = runTempo(chart, events)?.bpm ?? null;
  const bpm = ownBpm ?? (baselineBpm !== null && baselineBpm > 0 ? baselineBpm : null);
  // the pace is one share of the written tempo, whatever that is where the student plays (a song's slower part)
  const at = last?.tick ?? 0, writtenMs = tickToMs(chart.tempoMap, at + chart.ppq, chart.ppq) - tickToMs(chart.tempoMap, at, chart.ppq);
  const beatMs = bpm === null ? null : (writtenMs * chart.tempoMap[0]!.bpm) / bpm;
  if (!last) return { beats, ...pulse, ...groups, beatMs, press: null };
  const place = placeInBar(chart, last.bar, last.tick, beats);
  const before = points[points.length - 2];
  let mark: PaceMark | null = null;
  if (bpm !== null && before && last.writtenMs > before.writtenMs && last.timeMs > before.timeMs && !slippedBetween(before, last, wrongTimes(events))) {
    // the pace as played against written time: 2 is half the written tempo
    const pace = chart.tempoMap[0]!.bpm / bpm;
    const playedMs = last.timeMs - before.timeMs;
    const off = paceOff(nearerGapMs(last.writtenMs - before.writtenMs, last.evenMs - before.evenMs, playedMs / pace), playedMs, pace);
    const writtenBeats = (last.tick - before.tick) / pulseTicks(meter, chart.ppq);
    const shift = Math.max(-MARK_REACH, Math.min(MARK_REACH, off * writtenBeats));
    mark = { ...paceMark(off), at: place + shift };
  }
  return { beats, ...pulse, ...groups, beatMs, press: { tick: last.tick, place, atMs: last.timeMs, mark } };
}

/**
 * The click at the student's pace in a learning run, when the player turned it on (core_13.AC6): from the first whole beat
 * after the latest key, on its bar's grid, at the pace of `learnPace`; started afresh at every key, so it follows the
 * student. null before a pace is known.
 */
export function paceClick(pace: LearnPace): { bpm: number; beatsPerBar: number; beatQuarters?: number; groupBeats?: number[]; startAtMs: number; firstBeat: number } | null {
  const press = pace.press;
  if (pace.beatMs === null || !press) return null;
  const next = Math.floor(press.place + 1e-6) + 1;
  const quarters = pace.beatQuarters ?? 1;
  // quarter beats a minute from ms a quarter; the click counts the pulse (d332)
  const bpm = Math.round((MS_PER_MINUTE / pace.beatMs) * 100) / 100;
  return { bpm, beatsPerBar: pace.beats, ...(quarters === 1 ? {} : { beatQuarters: quarters }), ...(pace.groupBeats ? { groupBeats: pace.groupBeats } : {}), startAtMs: press.atMs + (next - press.place) * pace.beatMs * quarters, firstBeat: next % pace.beats };
}

/**
 * How long a quarter is for the lane's wave in Wait mode and in learning (core_13 rules 2 and 9): the click's tempo while it
 * clicks (`clickBpm`), else the student's own pace (the run's, else the fallback `pace` was measured with); null with neither.
 */
export function waveQuarterMs(clickBpm: number | null, pace: LearnPace | null): number | null {
  if (clickBpm !== null && clickBpm > 0) return msPerBeat(clickBpm);
  return pace?.beatMs ?? null;
}
