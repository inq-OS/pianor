/**
 * The band under a student who gives the beat (ft_1_83 rule 7, step 3): its clock is the student's own (core_01.AC12), and each
 * note is tied to the student's nearest one, as musicians do who play with a soloist. What falls together with a note of the
 * student's sounds with that key, never before it; what lies between two of them runs at the pace just played; what the
 * student has gone past stays silent. Pure.
 */
import type { FollowRules } from '../judge/timing.ts';

/** `AX-3 provisional:` how far and how fast the band's pace goes with the student's: a leader is followed further than a pupil is led. */
export const LEAD_RULES: FollowRules = { band: 0.5, gain: 0.5 };

/** Where the student stands who leads: the last of their notes played and the one awaited, in ticks; null before the first and after the last. */
export interface Lead {
  readonly played: number | null;
  readonly awaited: number | null;
}

export type Cue = 'play' | 'wait' | 'skip';

/** What a note of the band at `tick` does while the student stands at `lead`: `play` in its own time, `wait` for the student, or `skip`. */
export function cueOf(tick: number, { played, awaited }: Lead): Cue {
  if (awaited !== null && tick >= awaited) return 'wait';
  return played !== null && tick < played ? 'skip' : 'play';
}
