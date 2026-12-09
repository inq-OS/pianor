import type { Chart } from '../chart';
import { PPQ, tickToMs } from '../chart/time';
import { median } from '../median';
import { difficultyOf } from '../piece/difficulty';
import { beatSpread, MIN_BEAT_TIMES } from '../trainer/evenness';
import { evennessFactor } from './trainerReward';

/**
 * What a play of written music pays the player (ft_0_10.AC9, d356): the difficulty of what was played, at the tempo the
 * student actually played it, times the pass's grade, times the steadiness of the beat. Not its notes: four bars of C in
 * quarters at an uneven beat pay about 1, two clean bars of eighth triplets in 3/4 at 90 bpm about 10. Pure.
 *
 * AX-3 provisional: `perPoint`, one XP per point of core_08's scale (d157), with the evenness curve the scales use
 * (`evennessFactor`: full to a spread of 0.1, a quarter from 0.5). TODO(R2) in ft_0_10: tune after a playtest.
 */
export const PLAY_REWARD = { perPoint: 1 } as const;

/** A note played right: where it stands in the chart (ticks) and when its key went down (ms on the key clock). */
export interface PlayedOnset {
  tick: number;
  ms: number;
}

/** What a play measured: the difficulty points at the tempo played, the beat's spread (null when too few notes), the tempo's share of the written one. */
export interface PlayMeasure {
  points: number;
  spread: number | null;
  /** The tempo played over the written tempo, at most 1; 1 when too few notes said. */
  ratio: number;
}

/** One onset per moment of the chart (a chord's keys are one), the earliest press, in chart order. */
function moments(onsets: readonly PlayedOnset[]): PlayedOnset[] {
  const byTick = new Map<number, number>();
  for (const o of onsets) byTick.set(o.tick, Math.min(byTick.get(o.tick) ?? Infinity, o.ms));
  return [...byTick].sort((a, b) => a[0] - b[0]).map(([tick, ms]) => ({ tick, ms }));
}

/**
 * The tempo the student played over the written tempo: the median, over consecutive moments, of the written time between
 * them over the time they took; at most 1, since playing faster than written is not asked. Null with too few moments.
 */
export function playedTempoRatio(chart: Chart, onsets: readonly PlayedOnset[]): number | null {
  const ms = moments(onsets);
  const ratios: number[] = [];
  for (let i = 1; i < ms.length; i++) {
    const written = tickToMs(chart.tempoMap, ms[i]!.tick) - tickToMs(chart.tempoMap, ms[i - 1]!.tick);
    const took = ms[i]!.ms - ms[i - 1]!.ms;
    if (written > 0 && took > 0) ratios.push(written / took);
  }
  if (ratios.length < MIN_BEAT_TIMES) return null;
  return Math.min(1, median(ratios) ?? 1);
}

/** The chart as if written at `ratio` of its tempo (every tempo of its map). */
function retimed(chart: Chart, ratio: number): Chart {
  return ratio === 1 ? chart : { ...chart, tempoMap: chart.tempoMap.map((t) => ({ ...t, bpm: t.bpm * ratio })) };
}

/** Measure a play: the difficulty points of the chart at the tempo played, the beat's spread, the tempo ratio. */
export function playMeasure(chart: Chart, onsets: readonly PlayedOnset[]): PlayMeasure {
  const ratio = playedTempoRatio(chart, onsets) ?? 1;
  const spread = beatSpread(moments(onsets).map((o) => ({ ms: o.ms, beats: o.tick / PPQ })));
  return { points: difficultyOf(retimed(chart, ratio)).points, spread, ratio };
}

/** The XP a play earns before how new or due it is: its points by `perPoint`, by its grade (0 to 1) and by its steadiness; 0 or more. */
export function playXp(measure: PlayMeasure, grade: number): number {
  const share = Math.min(1, Math.max(0, grade));
  return PLAY_REWARD.perPoint * Math.max(0, measure.points) * share * evennessFactor(measure.spread);
}
