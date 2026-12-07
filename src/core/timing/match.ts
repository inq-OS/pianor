/**
 * The nudge of a match by ear (ft_Y_27 rules 3 and 4): the player moves the game's click with piano keys until two clicks
 * merge into one. Middle C says they merge; a key below it moves the click earlier, a key above it later: 2 ms within an
 * octave of middle C, 10 ms further out. The computer's arrow keys do the same (Shift for 10 ms, Enter for in sync). Pure.
 */

export const MIDDLE_C = 60;
export const FINE_STEP_MS = 2;
export const COARSE_STEP_MS = 10;
/** How far the slider reaches either side (ms). */
export const MATCH_RANGE_MS = 400;
/** The check moves the click by a random amount between these (ms), either way, before the player aligns it again. */
export const CHECK_SHIFT_MS = { min: 30, max: 80 } as const;

export type Nudge = { kind: 'move'; ms: number } | { kind: 'sync' };

export function nudgeForKey(midi: number): Nudge {
  if (midi === MIDDLE_C) return { kind: 'sync' };
  const step = Math.abs(midi - MIDDLE_C) <= 12 ? FINE_STEP_MS : COARSE_STEP_MS;
  return { kind: 'move', ms: midi < MIDDLE_C ? -step : step };
}

/** The slider kept inside its range. */
export function clampMatch(ms: number): number {
  return Math.max(-MATCH_RANGE_MS, Math.min(MATCH_RANGE_MS, Math.round(ms)));
}

/** Where the check starts: the first alignment moved by a random amount (`random` in [0, 1)) either way. */
export function checkStart(firstMs: number, random: () => number): number {
  const size = CHECK_SHIFT_MS.min + (CHECK_SHIFT_MS.max - CHECK_SHIFT_MS.min) * random();
  return clampMatch(firstMs + (random() < 0.5 ? -size : size));
}
