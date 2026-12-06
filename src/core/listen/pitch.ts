/**
 * Which keys were struck at one onset (ft_Y_25 rules 3, 4; study section 2.3). The listener compares the spectrum just
 * after an onset with the one just before it, so notes already ringing do not count, and explains the increase key by key:
 * the key whose comb of partials explains most of what is left is taken, checked against its octaves, and its share is
 * taken away (iterative estimation and cancellation, after Klapuri). The keys the game awaits need less evidence, but
 * never none: a key is reported only where the sound holds it. The listener reports; the judge decides. Pure.
 */
import { HIGHEST_KEY, LOWEST_KEY, partialHz } from './keys';

/** Samples in each spectrum: 85 ms at 48 kHz, enough to part neighbouring keys by their upper partials. */
export const PITCH_FRAME = 4096;

/**
 * The thresholds, `AX-3 provisional:` tuned on synthetic sound only (TODO(R3) in ft_Y_25: settle on recordings). `minStrength` is in the magnitude units of a Hann-windowed `PITCH_FRAME` spectrum of samples in -1..1.
 */
export const PITCH_RULES = {
  /** The least strength of any key: a quiet note (about -45 dB) passes, the noise of a quiet room does not. */
  minStrength: 1.2,
  /** A further key of the same onset needs this share of the strongest one. */
  relativeStrength: 0.2,
  /** An awaited key needs this share of what another key needs (the expectation lowers the bar, never removes it). */
  awaitedShare: 0.6,
  /** Odd partials of the octave below carrying this share of its even ones mean the lower key was struck. */
  octaveOddShare: 0.25,
  /**
   * A key that is not awaited and stands on a partial of a key already heard (an octave, a twelfth above it) needs this share
   * of that key's strength: what is left of the lower key's partials must not pass for a key of its own.
   */
  overtoneShare: 0.6,
  /** At most this many keys from one onset. */
  maxKeys: 8,
  /** Partials above this are not read. */
  maxHz: 6000,
} as const;

export interface PitchOptions {
  sampleRate: number;
  /** The keys the game awaits now (MIDI); may be empty. */
  awaited: readonly number[];
  /** The tuning: the frequency of A4. */
  a4Hz?: number;
}

export interface StruckKey {
  midi: number;
  /** How much of the new sound this key explains, in spectrum units (see `PITCH_RULES.minStrength`). */
  strength: number;
}

// partials that weigh in a key's salience; more of them are taken away when the key is found
const PARTIALS = 12;
const CANCELLED_PARTIALS = 40;
// how far a partial may sit from where it should: 30 cents, as a ratio
const TOLERANCE = 2 ** (30 / 1200);

/** A peak of the spectrum: its frequency (interpolated between bins) and its height, which cancellation lowers. */
interface Peak {
  hz: number;
  amp: number;
}

/**
 * The local maxima of a magnitude spectrum, each placed between its bins by a parabola through its top three. Only peaks
 * count as partials, never the shoulder of a neighbour's peak, so neighbouring keys stay apart even where their partials
 * lie within one bin's width of each other.
 */
function peaksOf(spectrum: Float64Array, binHz: number): Peak[] {
  const floor = Math.max(...spectrum) * 0.002;
  const peaks: Peak[] = [];
  for (let b = 2; b < spectrum.length - 1; b++) {
    const [a, m, c] = [spectrum[b - 1]!, spectrum[b]!, spectrum[b + 1]!];
    if (m <= floor || m < a || m <= c) continue;
    const bend = a - 2 * m + c;
    const p = bend === 0 ? 0 : (0.5 * (a - c)) / bend;
    peaks.push({ hz: (b + p) * binHz, amp: m - 0.25 * (a - c) * p });
  }
  return peaks;
}

/** The highest peak within the tolerance of `hz`, or null. Peaks are sorted by frequency. */
function peakNear(peaks: readonly Peak[], hz: number): Peak | null {
  const from = hz / TOLERANCE;
  const to = hz * TOLERANCE;
  let lo = 0;
  let hi = peaks.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (peaks[mid]!.hz < from) lo = mid + 1;
    else hi = mid;
  }
  let best: Peak | null = null;
  for (let i = lo; i < peaks.length && peaks[i]!.hz <= to; i++) if (!best || peaks[i]!.amp > best.amp) best = peaks[i]!;
  return best;
}

const ampNear = (peaks: readonly Peak[], hz: number): number => peakNear(peaks, hz)?.amp ?? 0;

/** The partials of `midi` that lie below the reading limit and the Nyquist frequency. */
function partialsOf(midi: number, a4Hz: number, sampleRate: number): number[] {
  const out: number[] = [];
  for (let n = 1; n <= CANCELLED_PARTIALS; n++) {
    const hz = partialHz(midi, n, a4Hz);
    if (hz > PITCH_RULES.maxHz || hz > sampleRate / 2.2) break;
    out.push(hz);
  }
  return out;
}

/** Klapuri's salience: the partial peaks weighted so that a low key cannot claim a high key's partials cheaply. */
function salience(peaks: readonly Peak[], partials: readonly number[]): number {
  const f0 = partials[0]!;
  let sum = 0;
  partials.slice(0, PARTIALS).forEach((hz, i) => {
    sum += ampNear(peaks, hz) * ((f0 + 27) / ((i + 1) * f0 + 320));
  });
  return sum;
}

/**
 * Whether a key's odd partials (1, 3, 5, 7) are there beside its even ones (2, 4, 6, 8): at least two of them, together a
 * share of the even ones. An octave above shares only the even ones; a stray partial of another key is only one.
 */
function oddPresent(peaks: readonly Peak[], partials: readonly number[]): boolean {
  const amps = partials.slice(0, 8).map((hz) => ampNear(peaks, hz));
  const odd = amps.filter((_, i) => i % 2 === 0);
  const even = amps.filter((_, i) => i % 2 === 1);
  const evenSum = even.reduce((a, b) => a + b, 0);
  const oddSum = odd.reduce((a, b) => a + b, 0);
  const meanEven = evenSum / Math.max(1, even.length);
  const needed = Math.min(2, Math.ceil(partials.length / 2));
  return oddSum >= PITCH_RULES.octaveOddShare * evenSum && odd.filter((a) => a > 0.15 * meanEven).length >= needed;
}

/**
 * Take away a key's share of the peaks: each partial's amplitude is smoothed against its neighbours (a single piano note
 * has a smooth comb), so a partial it shares with another struck key keeps that key's part. The fundamental is taken whole.
 */
function cancel(peaks: readonly Peak[], partials: readonly number[]): void {
  const found = partials.map((hz) => peakNear(peaks, hz));
  const amps = found.map((p) => p?.amp ?? 0);
  found.forEach((peak, i) => {
    if (!peak) return;
    const near = [amps[i - 1], amps[i], amps[i + 1]].filter((a): a is number => a !== undefined);
    const smooth = i === 0 ? amps[i]! : Math.min(...near);
    peak.amp = Math.max(0, peak.amp - smooth);
  });
}

/** The key, of `midi` and the octaves below it, whose odd partials say it is the one struck. */
function settleOctave(peaks: readonly Peak[], midi: number, combs: (m: number) => number[]): number {
  // the salience's weights already prefer a key to the one an octave below it, so only the way down needs a check
  let key = midi;
  // the key below: its odd partials (between ours) are there
  while (key - 12 >= LOWEST_KEY) {
    if (!oddPresent(peaks, combs(key - 12))) break;
    key -= 12;
  }
  return key;
}

/** The keys struck between the spectrum `before` an onset and the one `after` it, lowest first. */
export function keysStruck(before: Float64Array, after: Float64Array, options: PitchOptions): StruckKey[] {
  const a4Hz = options.a4Hz ?? 440;
  const binHz = options.sampleRate / ((after.length - 1) * 2);
  const cache = new Map<number, number[]>();
  const combs = (m: number): number[] => {
    let comb = cache.get(m);
    if (!comb) cache.set(m, (comb = partialsOf(m, a4Hz, options.sampleRate)));
    return comb;
  };
  const residual = peaksOf(Float64Array.from(after, (v, i) => Math.max(0, v - before[i]!)), binHz);
  const awaited = new Set(options.awaited);
  const found: StruckKey[] = [];
  let first = 0;
  const needed = (midi: number): number => {
    const base = Math.max(PITCH_RULES.minStrength, first * PITCH_RULES.relativeStrength);
    return awaited.has(midi) ? base * PITCH_RULES.awaitedShare : base;
  };
  const take = (midi: number, strength: number): void => {
    found.push({ midi, strength });
    first = Math.max(first, strength);
    cancel(residual, combs(midi));
  };

  // a key standing on a partial (2 and up) of a key already heard, weaker than `overtoneShare` of it, is what is left of that key
  const leftOver = (midi: number, strength: number): boolean => {
    const hz = combs(midi)[0]!;
    return found.some((k) => strength < PITCH_RULES.overtoneShare * k.strength && combs(k.midi).slice(1).some((p) => p / TOLERANCE <= hz && hz <= p * TOLERANCE));
  };
  const passed = new Set<number>();
  for (let round = 0; round < PITCH_RULES.maxKeys * 2 && found.length < PITCH_RULES.maxKeys; round++) {
    let best = -1;
    let bestStrength = 0;
    for (let m = LOWEST_KEY; m <= HIGHEST_KEY; m++) {
      if (passed.has(m) || found.some((k) => k.midi === m)) continue;
      const s = salience(residual, combs(m));
      if (s > bestStrength) [best, bestStrength] = [m, s];
    }
    if (best < 0) break;
    passed.add(best);
    const key = settleOctave(residual, best, combs);
    if (found.some((k) => k.midi === key)) continue;
    const strength = salience(residual, combs(key));
    if (strength < needed(key)) break;
    if (!awaited.has(key) && leftOver(key, strength)) continue;
    take(key, strength);
  }
  // an awaited key the search stopped short of still counts where its own evidence passes its lower bar
  for (const midi of awaited) {
    if (found.some((k) => k.midi === midi) || midi < LOWEST_KEY || midi > HIGHEST_KEY) continue;
    const strength = salience(residual, combs(midi));
    if (strength >= needed(midi) && settleOctave(residual, midi, combs) === midi) take(midi, strength);
  }
  return found.sort((a, b) => a.midi - b.midi);
}
