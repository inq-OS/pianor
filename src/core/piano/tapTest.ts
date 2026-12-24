/**
 * The tap test of a piano's setup (ft_1_89): how late a key reaches the game against the click its player hears. The player
 * plays any key along with the clicks; what is found holds the sound's delay, the keyboard's, and the player's own habit of
 * tapping, which is there in play too. Pure: plain milliseconds on one clock.
 */
import { median } from '../median';

/**
 * AX-3 provisional. The first clicks only give the beat. A result is taken only from enough taps that agree with each other:
 * `maxSpreadMs` is the median distance of a tap from their middle.
 */
export const TAP_TEST_RULES = { clicks: 16, leadClicks: 4, bpm: 80, leastTaps: 9, maxSpreadMs: 25, earliestMs: -200, latestMs: 400 };

export const TAP_EVERY_MS = 60_000 / TAP_TEST_RULES.bpm;

/** The times of the clicks from `startMs` on. */
export function tapClicks(startMs: number): number[] {
  return Array.from({ length: TAP_TEST_RULES.clicks }, (_, i) => startMs + i * TAP_EVERY_MS);
}

/** How late the taps are against the clicks, in whole ms, or null when too few were played or they are uneven. */
export function readTaps(clicks: readonly number[], taps: readonly number[]): number | null {
  const { leadClicks, leastTaps, maxSpreadMs, earliestMs, latestMs } = TAP_TEST_RULES;
  const late = clicks.slice(leadClicks).flatMap((click) => {
    const tap = taps.find((t) => t - click >= earliestMs && t - click <= latestMs);
    return tap === undefined ? [] : [tap - click];
  });
  if (late.length < leastTaps) return null;
  const middle = median(late)!;
  const spread = median(late.map((ms) => Math.abs(ms - middle)))!;
  return spread > maxSpreadMs ? null : Math.round(middle);
}
