/**
 * A held instrument's recordings last about 4.5 seconds and fade at their end, but a player goes on for as long as the note is
 * written: a slow tune's long note, or a fiddle's, would fall silent under the student. So a recording goes round a stretch of
 * its steady part, whose end is blended into what comes before its beginning, at the place where the two waves fit best. What
 * lies before that blend is as recorded. Pure arithmetic on the decoded samples, so it is tested without a browser.
 */

/** Seconds: the recording's own fade at its end, how far before that the stretch begins, and how long its end is blended. */
const OWN_FADE_S = 0.65;
const ROUND_S = 2;
const BLEND_S = 0.2;
/** The beginning is moved by up to this much to where the waves fit: a whole wave of the lowest recorded note, and more. */
const FIT_S = 0.02;
/** Shorter than this there is no steady part to go round. */
const LEAST_S = 3.5;
/** The fit is looked for on every so many samples first, then on each one near the best. */
const COARSE = 4;

export interface Round {
  /** Where the stretch begins and ends, in seconds. */
  readonly from: number;
  readonly to: number;
}

/** How alike the `length` samples of `wave` from `a` and from `b` are: 1 the same wave, 0 nothing in common. */
function likeness(wave: Float32Array, a: number, b: number, length: number, step: number): number {
  let both = 0, first = 0, second = 0;
  for (let i = 0; i < length; i += step) {
    const x = wave[a + i]!, y = wave[b + i]!;
    both += x * y;
    first += x * x;
    second += y * y;
  }
  return first > 0 && second > 0 ? both / Math.sqrt(first * second) : 0;
}

/** Makes a recording ready to go round, in place, and tells where; null for one too short to. */
export function holdOn(channels: readonly Float32Array[], sampleRate: number): Round | null {
  const wave = channels[0];
  if (!wave || wave.length < LEAST_S * sampleRate) return null;
  const samples = (seconds: number) => Math.round(seconds * sampleRate);
  const blend = samples(BLEND_S), to = wave.length - samples(OWN_FADE_S), middle = to - samples(ROUND_S);
  const fit = (from: number) => ({ from, like: likeness(wave, from - blend, to - blend, blend, 1) });
  let best = { from: middle, like: -1 };
  for (let from = middle - samples(FIT_S); from <= middle; from += COARSE) {
    const like = likeness(wave, from - blend, to - blend, blend, COARSE);
    if (like > best.like) best = { from, like };
  }
  best = Array.from({ length: 2 * COARSE + 1 }, (_, i) => fit(best.from - COARSE + i)).reduce((a, b) => (b.like > a.like ? b : a));
  const { from, like } = best;
  for (const channel of channels) {
    for (let i = 0; i < blend; i++) {
      const come = i / blend, go = 1 - come;
      // two waves that fit add up to one as they are; of two that do not, the sum is brought up to the same loudness
      const level = 1 / Math.sqrt(come * come + go * go + 2 * come * go * Math.max(0, like));
      channel[to - blend + i] = (channel[to - blend + i]! * go + channel[from - blend + i]! * come) * level;
    }
  }
  return { from: from / sampleRate, to: to / sampleRate };
}
