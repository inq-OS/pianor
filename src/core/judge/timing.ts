import type { NoteTiming } from './types';

/**
 * The timing windows of Tempo mode, in ms either side of where a note falls on the clock. Provisional: a beginner's
 * windows are wide, and the real numbers wait for the latency measured on the EZ-220 (docs/features/ft_0_01-hardware-spike.md).
 */
export interface TempoWindows {
  /** Within this a note scores 100. */
  perfectMs: number;
  /** Within this a note counts as on time; beyond it, early or late (shown as mistimed). */
  goodMs: number;
  /**
   * A press this share of a beat off is on time too, where that is longer than `goodMs` (`windowsAt`): people stray by a share
   * of the time they wait, so a band in ms alone judges a slow tempo more strictly than a quick one.
   */
  goodBeats?: number;
  /** Beyond this a press is not for this note any more: the note is missed. Also capped to half the gap to its neighbours. */
  windowMs: number;
}

/**
 * Whether the piano played now tells when a key is let go: false while it is heard through a microphone, which cannot hear
 * every release (ft_Y_25 rule 7). Then no Tempo-mode run and no rhythm bar judges how long a key was held.
 */
export const RELEASES = { told: true };

export const DEFAULT_TEMPO_WINDOWS: TempoWindows = { perfectMs: 60, goodMs: 150, goodBeats: 0.24, windowMs: 400 };

/** The windows of a note whose beat lasts `beatMs`. */
export function windowsAt(beatMs: number, windows: TempoWindows = DEFAULT_TEMPO_WINDOWS): TempoWindows {
  return { ...windows, goodMs: Math.max(windows.goodMs, (windows.goodBeats ?? 0) * beatMs) };
}

/**
 * How a press `errorMs` off its time (positive is late) counts: its verdict and a score from 100 down to 0.
 * `sideMs` is how far the note's window really reaches on that side (cut to half the gap to its neighbour at speed). The
 * score falls to 0 at that edge, and the bands keep their size in ms but fit inside it: the perfect band takes at most
 * half of it, the on-time band at most halfway from there to the edge. AX-3 provisional: at a quick tempo the bands stay in
 * ms, not a share of the gap, until the latency is calibrated (slice d), since an uncalibrated delay of about 100 ms is not
 * the student's; at a slow one the on-time band grows with the beat (`windowsAt`).
 */
export function timingOf(errorMs: number, windows: TempoWindows = DEFAULT_TEMPO_WINDOWS, sideMs: number = windows.windowMs): NoteTiming {
  const edge = Math.max(1, Math.min(windows.windowMs, sideMs));
  const perfect = Math.min(windows.perfectMs, edge / 2);
  const good = Math.min(windows.goodMs, (perfect + edge) / 2);
  const distance = Math.abs(errorMs);
  const verdict = distance <= good ? 'on-time' : errorMs < 0 ? 'early' : 'late';
  const span = Math.max(1, edge - perfect);
  const score = distance <= perfect ? 100 : Math.max(0, Math.round(100 * (1 - (distance - perfect) / span)));
  return { errorMs, verdict, score };
}

/**
 * How Tempo mode grades the hold of a note (core_01 slice f, d093). Provisional, like the windows: whether these feel right
 * to the student on the EZ-220 needs a human.
 */
export interface HoldRules {
  /** A hold of this share of the note's value counts as full... */
  fullFraction: number;
  /** ...or of the value less this many ms, whichever is longer (the slack keeps short notes clear of USB jitter). */
  slackMs: number;
  /** The factor on the press score of a tap (a hold of 0 ms); it rises linearly to 1 at a full hold. */
  tapFactor: number;
}

export const DEFAULT_HOLD_RULES: HoldRules = { fullFraction: 0.85, slackMs: 80, tapFactor: 0.5 };

/** How long a note of `valueMs` must be held, from its written start, to count as held in full. */
export function fullHoldMs(valueMs: number, rules: HoldRules = DEFAULT_HOLD_RULES): number {
  return Math.max(0, rules.fullFraction * valueMs, valueMs - rules.slackMs);
}

export interface NoteHold {
  heldMs: number;
  /** The hold that counts as full for this press. */
  fullMs: number;
  /** 0.5 (a tap) to 1 (full): the press score is multiplied by it. */
  factor: number;
  /** 0 to 100, rounded down: how much of the full hold was held (100 only for a full hold). */
  hold: number;
}

/**
 * A note of `valueMs` held for `heldMs`. The full hold is counted from the note's written start, so a press `errorMs` late
 * (negative: early) needs that much less (more): the expected release is where the note ends on the clock.
 */
export function holdOf(heldMs: number, valueMs: number, rules: HoldRules = DEFAULT_HOLD_RULES, errorMs = 0): NoteHold {
  return holdAgainst(heldMs, fullHoldMs(valueMs, rules) - errorMs, rules);
}

/** A key held `heldMs` when `fullMs` from its press counts as full (0 or less: any hold is full). */
export function holdAgainst(heldMs: number, fullMs: number, rules: HoldRules = DEFAULT_HOLD_RULES): NoteHold {
  fullMs = Math.max(0, fullMs);
  const share = fullMs === 0 ? 1 : Math.max(0, Math.min(1, heldMs / fullMs));
  return { heldMs, fullMs, factor: rules.tapFactor + (1 - rules.tapFactor) * share, hold: Math.floor(100 * share) };
}

/**
 * The following clock of Tempo mode (core_01.AC12), like a phase-locked loop: every note played puts the clock on its
 * press (the phase), and the tempo leans toward the pace of the gap just played (the period), inside a band around the
 * tempo that was set. AX-3 provisional numbers, to be set from the student's real runs.
 */
export interface FollowRules {
  /** The tempo may leave the set one by this share either way (0.15: 85% to 115%); 0 keeps the tempo and only waits. */
  band: number;
  /** How much of the difference to the pace just played the tempo takes at each gap of a beat or longer, 0 to 1 (`weighedGain` for a shorter one). */
  gain: number;
}

export const DEFAULT_FOLLOW_RULES: FollowRules = { band: 0.15, gain: 0.25 };

/** The rules for a gap written `gapMs` long where a beat is `beatMs`: a gap shorter than a beat takes its share of the gain, since a few ms off are much of a short gap and say little of the pace. */
export function weighedGain(rules: FollowRules, gapMs: number, beatMs: number): FollowRules {
  return { ...rules, gain: rules.gain * Math.min(1, gapMs / beatMs) };
}

/** The rate of the clock after a gap played at `played` times the set tempo, from the rate before it. */
export function followRate(rate: number, played: number, rules: FollowRules = DEFAULT_FOLLOW_RULES): number {
  if (!Number.isFinite(played) || played <= 0) return rate;
  return Math.min(1 + rules.band, Math.max(1 - rules.band, rate + rules.gain * (played - rate)));
}
