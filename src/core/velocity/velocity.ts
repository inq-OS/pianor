/**
 * Key touch (core_23, d367): how hard a key was pressed, in three layers, like a sensor driver.
 *
 * 1. **Raw** (`src/io/midi`): the note-on's MIDI velocity, 1 to 127, kept on `NoteEvent.velocity` for logs and replays.
 *    Rules read it only to tell a press (above 0) from a release (0).
 * 2. **Keyboard** (this file, per keyboard model): the velocity mapped onto the keyboard's own softest and hardest press
 *    (`KEYBOARD_VELOCITY`), so 0 is the softest press the keyboard sends and 1 the hardest.
 * 3. **Player** (this file, per player and keyboard): mapped onto the player's own measured softest and loudest press, once
 *    measured on the System config page (ft_1_63); until then the keyboard's range stands in.
 *
 * The result is `NoteEvent.loudness`, 0 to 1, filled at the input boundary for every key from a MIDI keyboard. A rule that
 * judges touch reads `loudness` and never the raw velocity (`tests/contracts/velocityRule.test.ts`). Pure: no DOM, no Web MIDI.
 */
import { median } from '../median';

/** The softest and the hardest press, as raw MIDI velocities (1 to 127). */
export interface VelocityRange {
  soft: number;
  loud: number;
}

/** The keyboard models the input layer tells apart (`KeyboardProfile.id` in `src/io/midi/keyboardProfiles.ts`). */
export type KeyboardModel = 'ez-220' | 'ydp-166' | 'unknown';

export const KEYBOARD_MODELS: readonly KeyboardModel[] = ['ez-220', 'ydp-166', 'unknown'];

/**
 * Each keyboard's softest and hardest press. The EZ-220: 7 to 119 at its default Touch setting (measured,
 * `docs/hardware-notes.md`); another Touch setting changes it, so it is a System config value. The YDP-166 and any other
 * keyboard: the whole MIDI range, an assumption until measured. Mutable on purpose: the System config page's overrides are
 * written in once at start (d368); read it at call time, never copy it at load.
 */
export const KEYBOARD_VELOCITY: Record<KeyboardModel, VelocityRange> = {
  'ez-220': { soft: 7, loud: 119 },
  'ydp-166': { soft: 1, loud: 127 },
  unknown: { soft: 1, loud: 127 },
};

/** How a player's touch is measured: presses asked for each end, and the least gap (raw velocity) between the two ends. */
export const TOUCH_MEASURE_RULES = { presses: 8, minPresses: 5, minSpread: 10 };

/** Where `velocity` falls in `range`: 0 at the soft end, 1 at the loud end, clamped; rounded to 3 places. */
export function scaleVelocity(velocity: number, range: VelocityRange): number {
  const span = range.loud - range.soft;
  if (!(span > 0)) return velocity >= range.loud ? 1 : 0;
  const share = (velocity - range.soft) / span;
  return Math.round(Math.min(1, Math.max(0, share)) * 1000) / 1000;
}

/** The keyboard layer: 0 for the softest press this keyboard model sends, 1 for its hardest. */
export function keyboardLoudness(velocity: number, model: KeyboardModel): number {
  return scaleVelocity(velocity, KEYBOARD_VELOCITY[model]);
}

/**
 * The loudness the game uses: on the player's own range when it was measured on this keyboard model, else on the keyboard's.
 * A release (velocity 0) is always 0.
 */
export function loudnessOf(velocity: number, model: KeyboardModel, player: VelocityRange | null): number {
  if (velocity <= 0) return 0;
  return player ? scaleVelocity(velocity, player) : keyboardLoudness(velocity, model);
}

/** Why a measurement was refused. */
export type TouchMeasureRefusal = 'too-few' | 'too-close';

/**
 * A player's range from their soft and loud presses (raw velocities): the median of each end, so a slip or two does not move
 * it. Refused with fewer than `minPresses` at either end, or when the two ends lie less than `minSpread` apart (the player
 * did not press differently, or the keyboard's Touch is off).
 */
export function measureTouch(soft: readonly number[], loud: readonly number[]): { ok: true; range: VelocityRange } | { ok: false; reason: TouchMeasureRefusal } {
  const softs = soft.filter((v) => v > 0);
  const louds = loud.filter((v) => v > 0);
  if (softs.length < TOUCH_MEASURE_RULES.minPresses || louds.length < TOUCH_MEASURE_RULES.minPresses) return { ok: false, reason: 'too-few' };
  const low = median(softs)!;
  const high = median(louds)!;
  if (high - low < TOUCH_MEASURE_RULES.minSpread) return { ok: false, reason: 'too-close' };
  return { ok: true, range: { soft: Math.round(low), loud: Math.round(high) } };
}

/** What was seen of the raw velocities so far: how many presses, the softest and the hardest (null before the first). */
export interface VelocitySeen {
  presses: number;
  soft: number | null;
  loud: number | null;
}

export const NOTHING_SEEN: VelocitySeen = { presses: 0, soft: null, loud: null };

/** `seen` with one more press of `velocity`; a release changes nothing. */
export function seeVelocity(seen: VelocitySeen, velocity: number): VelocitySeen {
  if (velocity <= 0) return seen;
  return {
    presses: seen.presses + 1,
    soft: seen.soft === null ? velocity : Math.min(seen.soft, velocity),
    loud: seen.loud === null ? velocity : Math.max(seen.loud, velocity),
  };
}
