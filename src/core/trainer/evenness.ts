/**
 * How even a student's tempo was in a scale or triad (ft_1_29, XP by tempo). The moments the right notes were pressed, in ms
 * on the key clock, each with its place in the chart in beats; the time one beat took between two moments is `ms / beats`,
 * so a rest or a held note in the chart does not count as unevenness. The spread is the standard deviation of those times
 * over their mean: 0 for a metronome, about 0.2 for a careful student, 0.5 and more when the student stops and starts.
 * Pure: no DOM, no engine. Never saved.
 */

/** The fewest beat-to-beat times a spread is read from; fewer say nothing. */
export const MIN_BEAT_TIMES = 3;

export interface Onset {
  /** When the key was pressed, ms. */
  ms: number;
  /** Where the note stands in the chart, in beats (quarters). */
  beats: number;
}

/** The time one beat took between each two onsets (ms). */
export function beatTimes(onsets: readonly Onset[]): number[] {
  const times: number[] = [];
  for (let i = 1; i < onsets.length; i++) {
    const beats = onsets[i]!.beats - onsets[i - 1]!.beats;
    const ms = onsets[i]!.ms - onsets[i - 1]!.ms;
    if (beats > 0 && ms > 0) times.push(ms / beats);
  }
  return times;
}

/** The spread of the time one beat took between the onsets, or null with fewer than `MIN_BEAT_TIMES` times. */
export function beatSpread(onsets: readonly Onset[]): number | null {
  return spreadOf(beatTimes(onsets));
}

/** The spread of some times (their standard deviation over their mean), or null with fewer than `MIN_BEAT_TIMES`. */
export function spreadOf(times: readonly number[]): number | null {
  if (times.length < MIN_BEAT_TIMES) return null;
  const mean = times.reduce((a, b) => a + b, 0) / times.length;
  const variance = times.reduce((a, b) => a + (b - mean) ** 2, 0) / times.length;
  return Math.sqrt(variance) / mean;
}

/** A spread as the whole percent the student sees: 100 for a metronome, less as it grows, 0 from a spread of 1. */
export function evenPercent(spread: number | null): number | null {
  return spread === null ? null : Math.round(100 * (1 - Math.min(1, spread)));
}
