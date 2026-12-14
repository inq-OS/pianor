/**
 * How long a key is held against the length of its note (ft_1_61 rule 8): the bubble of the colour row fills while its key
 * is held and is full once the key was held for the note's length. The record of a note is the touch judge's (`TouchNote`,
 * ft_1_60): its press, its release and its written beats. The touch judge measures a hold against the student's own time to
 * the next note; that does not work here, where a young student's time to the next key is mostly finding it, so a length is
 * measured against a set time per beat instead. The colour staff's stripes (slice 5) read the same rule. Pure.
 */
import type { TouchNote } from '../trainer/touch';

/**
 * `AX-3 provisional:` a beat lasts 750 ms (80 to the minute, a slow walk for small hands), and a bubble counts as full from 85%
 * of its note (a key let go a moment early still fills it). Read at call time, so the admin's system settings can tune them
 * (the system config page). TODO(R2) in ft_1_61.
 */
export const HOLD_RULES: { beatMs: number; fullAt: number } = { beatMs: 750, fullAt: 0.85 };

export type HoldRules = typeof HOLD_RULES;
export type HeldNote = Pick<TouchNote, 'pressMs' | 'releaseMs' | 'beats'>;

/** The note's length in ms. */
export const holdLengthMs = (beats: number, rules: HoldRules = HOLD_RULES): number => beats * rules.beatMs;

/** How full the bubble is at `nowMs`, 0 to 1: the time the key has been (or was) held over the note's length. */
export function holdFill(note: HeldNote, nowMs: number, rules: HoldRules = HOLD_RULES): number {
  const end = note.releaseMs ?? nowMs;
  const length = holdLengthMs(note.beats, rules);
  if (length <= 0) return 1;
  return Math.min(1, Math.max(0, (end - note.pressMs) / length));
}

/** A held note once known: full (held its length), short (let go before), or null while its key is down and not full yet. */
export type HoldVerdict = 'full' | 'short';

export function holdVerdict(note: HeldNote, nowMs: number, rules: HoldRules = HOLD_RULES): HoldVerdict | null {
  const fill = holdFill(note, nowMs, rules);
  if (fill >= rules.fullAt) return 'full';
  return note.releaseMs === null ? null : 'short';
}

/** How full a bubble looks, 0 to 1: full once the hold counts as full (`fullAt`), so a bubble that looks full is counted full. */
export function bubbleFill(note: HeldNote, nowMs: number, rules: HoldRules = HOLD_RULES): number {
  return Math.min(1, holdFill(note, nowMs, rules) / rules.fullAt);
}
