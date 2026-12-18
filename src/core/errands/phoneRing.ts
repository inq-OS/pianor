/**
 * The telephone for errands (ft_Y_17.AC18, AC19): a carrier with no painted figure in the doorway (none yet) calls on the
 * room's telephone instead of coming to the door, so the phone is how lists come. It rings in bursts with pauses between them
 * when a list comes, a line or the prize is owed, or an errand is added to the list being done, a set number of times or until
 * it is answered. A power user sets the burst, the pause and the count on the errand manager; they are kept in the device's
 * admin settings. Pure: the pattern, its trill, who calls by phone and which change of the book rings.
 * AX-3 provisional: 2 s bursts, 3 s pauses, ringing until answered (the maintainer's numbers), and the steps offered
 * (TODO(R3) in ft_Y_17).
 */
import { z } from 'zod';
import type { EffectNote } from '../sound/effects';
import { openListOf, type Carrier, type ErrandBook } from './errands';
import { carrierCall, type CarrierCall } from './visit';

export interface RingPattern {
  /** How long one ring lasts, in seconds. */
  ringSeconds: number;
  /** The silence between two rings, in seconds. */
  pauseSeconds: number;
  /** How many rings, unless the telephone is pressed first; 0 rings until it is answered. */
  rings: number;
  /**
   * For an open task on the whiteboard (ft_Y_17.AC40): how many rings before it shows on the student's screen by itself;
   * 0 shows it at once with no ring. None: `DEFAULT_BOARD_RINGS`.
   */
  boardRings?: number;
}

export const DEFAULT_RING_PATTERN: RingPattern = { ringSeconds: 2, pauseSeconds: 3, rings: 0 };

/** The values the errand manager's buttons step through. */
export const RING_SECONDS = [1, 2, 3, 4, 5] as const;
export const PAUSE_SECONDS = [1, 2, 3, 4, 5, 8, 10] as const;
/** 0 first: until answered. */
export const RING_COUNTS = [0, 1, 2, 3, 4, 5, 10] as const;

export const ringPatternSchema = z.strictObject({
  ringSeconds: z.int().min(1).max(10),
  pauseSeconds: z.int().min(0).max(30),
  rings: z.int().min(0).max(10),
  boardRings: z.exactOptional(z.int().min(0).max(10)),
});

/** The value after `value` in `steps`, round to the first; a value not among them goes to the first. */
export function nextStep(steps: readonly number[], value: number): number {
  const i = steps.indexOf(value);
  return steps[(i + 1) % steps.length]!;
}

/** Seconds between two trill notes, and the two keys of the bell (the curriculum's ring, `phoneRings`). */
const TRILL_STEP = 0.07;
const TRILL_KEYS = [76, 79] as const;

/**
 * The carriers whose figure is painted for the doorway: only they come to the door with the list, its lines and its prize.
 * None yet, so every carrier calls by phone; the cinema operator and the ice cream seller are painted for it (TODO(R3) in ft_Y_17).
 */
export const DOOR_CARRIERS: readonly string[] = [];

/** Whether `carrier` calls on the telephone rather than coming to the door. */
export function byPhone(carrier: Carrier, door: readonly string[] = DOOR_CARRIERS): boolean {
  return !door.includes(carrier.kind === 'kiur' ? 'kiur' : carrier.id);
}

/**
 * Every note of the whole ringing (for a pattern that rings until answered, of its first ring only; a player repeats it), with its time from the start: a trill through each ring, nothing in the pauses. A player
 * plays them as their time comes, so a press stops the sound at once.
 */
export function ringNotes(pattern: RingPattern): EffectNote[] {
  const notes: EffectNote[] = [];
  const perRing = Math.round(pattern.ringSeconds / TRILL_STEP);
  for (let r = 0; r < Math.max(1, pattern.rings); r++) {
    const start = r * (pattern.ringSeconds + pattern.pauseSeconds);
    for (let i = 0; i < perRing; i++) notes.push({ at: start + i * TRILL_STEP, midi: TRILL_KEYS[i % 2]!, velocity: 0.3, held: 0.1 });
  }
  return notes;
}

/** How long the whole ringing lasts, in seconds: the rings and the pauses between them (none after the last); endless until answered. */
export function ringingSeconds(pattern: RingPattern): number {
  if (pattern.rings === 0) return Infinity;
  return pattern.rings * pattern.ringSeconds + (pattern.rings - 1) * pattern.pauseSeconds;
}

/** Whether ringing `pattern` is in a ring (not a pause) `seconds` after it began. */
export function ringingNow(pattern: RingPattern, seconds: number): boolean {
  if (seconds < 0 || seconds >= ringingSeconds(pattern)) return false;
  return seconds % (pattern.ringSeconds + pattern.pauseSeconds) < pattern.ringSeconds;
}

const callKey = (call: CarrierCall | null) => (call === null ? '' : `${call.kind}:${call.list}:${call.kind === 'line' ? call.errand : ''}`);

/**
 * The carrier's call that the telephone answers for `player` now: what the carrier is owed to do (hand over the list, say a
 * line, give the prize), when its carrier calls by phone; null when there is none or it comes to the door.
 */
export function phoneCall(book: ErrandBook, player: string, door: readonly string[] = DOOR_CARRIERS): CarrierCall | null {
  const call = carrierCall(book, player);
  return call && byPhone(call.carrier, door) ? call : null;
}

/**
 * Whether a new errand rings for `player` while they play (ft_Y_17.AC29): never, unless the parent let it
 * (`ringOverPlay`); then as `phoneRings` says, with no first read (play began after the room had read the book).
 */
export function ringsOverPlay(before: ErrandBook, after: ErrandBook, player: string, door: readonly string[] = DOOR_CARRIERS): boolean {
  return (after.ringOverPlay ?? []).includes(player) && phoneRings(before, after, player, door);
}

/**
 * Whether a new read of the errand book rings the telephone for `player`: a call by phone that was not there (a list, a line
 * or the prize), a list sent to them that was not there (a carrier at the door too), or an errand added to their open list.
 * On the visit's first read (`before` null) a call by phone, or a list still waiting at the door, counts as new, so what came
 * while the student was away rings when they come into the room.
 */
export function phoneRings(before: ErrandBook | null, after: ErrandBook, player: string, door: readonly string[] = DOOR_CARRIERS): boolean {
  const call = phoneCall(after, player, door);
  if (call && callKey(call) !== callKey(before ? phoneCall(before, player, door) : null)) return true;
  const now = openListOf(after, player);
  if (!now) return false;
  if (!before) return now.state === 'sent';
  const was = openListOf(before, player);
  if (!was || was.id !== now.id) return true;
  return now.errands.some((e) => !was.errands.some((o) => o.id === e.id));
}
