/**
 * The metronome match (ft_Y_27 rule 3): from taps made along with a metronome outside the game, the beat's period and phase.
 * Pure: times in ms on the song clock.
 *
 * The period is fitted over every tap (a straight line through tap time against beat number), so a few uneven taps barely
 * move it, then rounded to a whole BPM, since a metronome is set in whole BPM: a period off by 1 ms a beat would drift 60 ms
 * in a minute, and the rounded one does not drift. The phase is the mean of the taps against that period.
 */

/** Taps needed before a beat is fitted. `AX-3 provisional:` TODO(R2) in ft_Y_27: settle on the maintainer's runs. */
export const MIN_BEAT_TAPS = 8;

/** A tap further than this share of a period from the fitted line is a slip and is left out. */
export const SLIP_SHARE = 0.25;

/** Slowest and fastest beat taken. */
export const BPM_RANGE = { min: 30, max: 240 } as const;

export interface BeatFit {
  /** The period as fitted, before rounding, ms. */
  fittedPeriodMs: number;
  /** The beat in whole BPM, and its period. */
  bpm: number;
  periodMs: number;
  /** Song time of a beat (the taps' mean phase on the rounded period), ms. */
  phaseMs: number;
  /** Taps used, and their spread around the beat (sd), ms. */
  used: number;
  sdMs: number;
}

/** Least squares line `t = a + b * k`. */
function line(ks: readonly number[], ts: readonly number[]): { a: number; b: number } {
  const n = ks.length;
  const mk = ks.reduce((s, k) => s + k, 0) / n;
  const mt = ts.reduce((s, t) => s + t, 0) / n;
  let sxy = 0;
  let sxx = 0;
  for (let i = 0; i < n; i++) {
    sxy += (ks[i]! - mk) * (ts[i]! - mt);
    sxx += (ks[i]! - mk) ** 2;
  }
  const b = sxx === 0 ? 0 : sxy / sxx;
  return { a: mt - b * mk, b };
}

/** Beat numbers for taps: each gap counts as the whole number of periods nearest to it (a skipped beat counts 2). */
function beatNumbers(taps: readonly number[], periodMs: number): number[] {
  const ks = [0];
  for (let i = 1; i < taps.length; i++) ks.push(ks[i - 1]! + Math.max(1, Math.round((taps[i]! - taps[i - 1]!) / periodMs)));
  return ks;
}

/** The beat of taps (song times, in order), or null with too few taps or a beat outside `BPM_RANGE`. */
export function fitBeat(taps: readonly number[]): BeatFit | null {
  if (taps.length < MIN_BEAT_TAPS) return null;
  const gaps = taps.slice(1).map((t, i) => t - taps[i]!).sort((a, b) => a - b);
  const guess = gaps[Math.floor(gaps.length / 2)]!;
  if (!(guess > 0)) return null;
  let ks = beatNumbers(taps, guess);
  let { a, b } = line(ks, taps);
  // the slips out, then the line again
  const keep = taps.map((t, i) => Math.abs(t - (a + b * ks[i]!)) <= SLIP_SHARE * b);
  const kept = taps.filter((_, i) => keep[i]);
  if (kept.length < MIN_BEAT_TAPS) return null;
  ks = ks.filter((_, i) => keep[i]);
  ({ a, b } = line(ks, kept));
  const bpm = Math.round(60_000 / b);
  if (bpm < BPM_RANGE.min || bpm > BPM_RANGE.max) return null;
  const periodMs = 60_000 / bpm;
  return { fittedPeriodMs: b, ...onPeriod(kept, ks, periodMs), bpm };
}

/** The phase and spread of taps on a given period. */
function onPeriod(taps: readonly number[], ks: readonly number[], periodMs: number): { periodMs: number; phaseMs: number; used: number; sdMs: number } {
  const phases = taps.map((t, i) => t - ks[i]! * periodMs);
  const phaseMs = phases.reduce((s, p) => s + p, 0) / phases.length;
  const sdMs = Math.sqrt(phases.reduce((s, p) => s + (p - phaseMs) ** 2, 0) / Math.max(1, phases.length - 1));
  return { periodMs, phaseMs, used: taps.length, sdMs };
}

/** The same taps on another whole BPM (the page's −1 and +1): the phase fitted again on that period. */
export function refitBeat(taps: readonly number[], bpm: number): BeatFit | null {
  if (taps.length < MIN_BEAT_TAPS || bpm < BPM_RANGE.min || bpm > BPM_RANGE.max) return null;
  const periodMs = 60_000 / bpm;
  return { fittedPeriodMs: periodMs, ...onPeriod(taps, beatNumbers(taps, periodMs), periodMs), bpm };
}

/** `x` moved by whole periods into (−period/2, period/2]. */
export function wrapToBeat(x: number, periodMs: number): number {
  const r = ((x % periodMs) + periodMs) % periodMs;
  return r > periodMs / 2 ? r - periodMs : r;
}

/** The next beat time at or after `fromMs` on a beat of `phaseMs` and `periodMs`. */
export function nextBeat(fromMs: number, phaseMs: number, periodMs: number): number {
  return phaseMs + Math.ceil((fromMs - phaseMs) / periodMs) * periodMs;
}

/**
 * The least gaps between two clicks tried, in order, when the microphone hears a metronome: a click's echo or ring is heard as
 * a second onset, so the gap grows until the onsets left fall on a steady beat. `AX-3 provisional:` TODO(R2) in ft_Y_27.
 */
export const HEARD_GAPS_MS = [150, 200, 250, 300, 350, 400, 500, 600, 700, 800] as const;

/** A heard metronome is steady to a few ms; a fit spread wider than this is not its beat. */
export const HEARD_MAX_SD_MS = 15;

/** Share of the onsets left at a gap that the fit must use: echoes left in make slips. */
export const HEARD_MIN_USED = 0.9;

/** The beat of a metronome heard by the microphone, from its onsets at a given least gap; the smallest gap that fits wins. */
export function fitHeardBeat(onsetsWithGap: (minGapMs: number) => readonly number[]): { fit: BeatFit; onsets: number[] } | null {
  for (const gap of HEARD_GAPS_MS) {
    const onsets = [...onsetsWithGap(gap)];
    const fit = fitBeat(onsets);
    if (fit && fit.periodMs > gap && fit.used >= HEARD_MIN_USED * onsets.length && fit.sdMs <= HEARD_MAX_SD_MS) return { fit, onsets };
  }
  return null;
}
