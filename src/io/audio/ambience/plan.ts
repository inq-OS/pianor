/**
 * When each part of a place's sound happens (ft_1_40): the wind's gusts, the waves, the gull calls, the fire's breathing.
 * Pure: a window of time in, a list of timed events out, so the sound never loops and a test can count what happens.
 */
import type { AmbienceSet } from '../../../core/sound/ambience';
import type { Rng } from './sounds';

export type AmbienceEvent =
  /** The open wind ramps to `gain` and its band to `hz` by `at` (a gust building or a lull). */
  | { kind: 'gust'; at: number; gain: number; hz: number }
  /** The wind through the wall ramps to `gain` by `at`. */
  | { kind: 'draught'; at: number; gain: number }
  /** One wave: it swells for `rise` s from `at`, breaks at `peak`, and washes back over `fall` s. */
  | { kind: 'wave'; at: number; rise: number; fall: number; peak: number }
  /** A gull calls: one of the made calls, this loud, from this side (-1 left to 1 right); a far one is dulled. */
  | { kind: 'gull'; at: number; call: number; gain: number; pan: number; far: boolean }
  /** The fire breathes to `gain` (0 to 1) by `at`. */
  | { kind: 'glow'; at: number; gain: number };

/** How many different gull calls are made at start, to pick from. */
export const GULL_CALLS = 8;

/** Where each part has got to: the time of its next event, in seconds on the audio clock. */
export interface PlanState {
  gust: number;
  draught: number;
  wave: number;
  gull: number;
  glow: number;
}

export function startPlan(at: number): PlanState {
  return { gust: at, draught: at, wave: at, gull: at + 2, glow: at };
}

/**
 * The events of set `set` from where `state` has got to up to `until` (seconds), in time order; `state` moves on, so the
 * next call carries on from there.
 */
export function plan(set: AmbienceSet, state: PlanState, until: number, rng: Rng): AmbienceEvent[] {
  const events: AmbienceEvent[] = [];
  if (set.wind > 0) {
    while (state.gust < until) {
      // a gust builds and dies over 1.5 to 5 s; most are mild, a few stronger
      const strength = rng() ** 1.6;
      state.gust += 1.5 + rng() * 3.5;
      events.push({ kind: 'gust', at: state.gust, gain: set.wind * (0.3 + 0.7 * strength), hz: 380 + 900 * strength + rng() * 120 });
    }
  } else state.gust = until;
  if (set.windIndoors > 0) {
    while (state.draught < until) {
      state.draught += 2 + rng() * 4;
      events.push({ kind: 'draught', at: state.draught, gain: set.windIndoors * (0.25 + 0.75 * rng() ** 1.5) });
    }
  } else state.draught = until;
  if (set.surf > 0) {
    while (state.wave < until) {
      const rise = 1.8 + rng() * 1.8;
      const fall = 3 + rng() * 3;
      events.push({ kind: 'wave', at: state.wave, rise, fall, peak: set.surf * (0.55 + 0.45 * rng()) });
      // the next swell starts once this one has washed back, sometimes a little later
      state.wave += rise + fall + rng() * 2;
    }
  } else state.wave = until;
  if (set.gullsPerMinute > 0) {
    const mean = 60 / set.gullsPerMinute;
    while (state.gull < until) {
      const far = rng() < 0.6;
      events.push({ kind: 'gull', at: state.gull, call: Math.floor(rng() * GULL_CALLS), gain: far ? 0.35 + rng() * 0.25 : 0.6 + rng() * 0.4, pan: rng() * 1.6 - 0.8, far });
      // gulls answer each other: now and then a second call follows close
      state.gull += rng() < 0.3 ? 0.6 + rng() * 1.2 : mean * (0.4 + rng() * 1.2);
    }
  } else state.gull = until;
  if (set.fire) {
    while (state.glow < until) {
      state.glow += 0.4 + rng() * 1.2;
      events.push({ kind: 'glow', at: state.glow, gain: 0.55 + 0.45 * rng() });
    }
  } else state.glow = until;
  return events.sort((a, b) => a.at - b.at);
}
