/**
 * The listener (ft_Y_25): a stream of microphone samples in, key events out. It finds onsets (a sudden rise of energy
 * across the spectrum, spectral flux), then reads which keys were struck from the sound just after each onset against the
 * sound just before it (`keysStruck`), and lets go of a key once its partials have fallen away (its damper). Each note-on
 * carries the time of the strike, not the time it was recognised, so a note arrives `lagMs` late but is timed true.
 * Pure: the io layer feeds it samples with their time on the song clock.
 */
import { Fft, hann } from './fft';
import { partialHz } from './keys';
import { keysStruck, PITCH_FRAME, PITCH_RULES } from './pitch';

/** What the listener heard: the same shape as a key event, without its source. */
export interface HeardNote {
  kind: 'on' | 'off';
  midi: number;
  velocity: number;
  /** Song time of the strike (or of the release), in ms. */
  timeMs: number;
}

export interface ListenerOptions {
  sampleRate: number;
  /** The tuning: the frequency of A4. */
  a4Hz?: number;
}

/** The onset detector, `AX-3 provisional:` tuned on synthetic sound (TODO(R3) in ft_Y_25: settle on recordings). */
export const ONSET_RULES = {
  /** Samples per onset frame, and between two frames. */
  frame: 1024,
  hop: 256,
  /** The least flux (summed rise of log magnitude) that can be a strike; the flux of a quiet room stays far below it. */
  minFlux: 25,
  /** The flux must also be this many times the mean of the frames before it. */
  rise: 2,
  /** No second onset this soon after one (ms). */
  refractoryMs: 50,
  /** The strike lies this many samples before the end of the frame where the flux peaks (measured on synthetic strikes). */
  offset: 640,
  /** Frequencies read for onsets. */
  lowHz: 30,
  highHz: 8000,
} as const;

/** A key is let go when its partials fall below this share of their level at its strike (-20 dB). */
const RELEASE_SHARE = 0.1;
/** How often the levels of sounding keys are measured, in onset hops. */
const RELEASE_EVERY = 4;
const RING = 1 << 15;

interface Sounding {
  level: number;
}

export class NoteListener {
  private readonly ring = new Float32Array(RING);
  /** Samples received so far; sample i is at `ring[i % RING]`. */
  private total = 0;
  private anchorIndex = 0;
  private anchorMs = 0;
  private readonly onsetFft = new Fft(ONSET_RULES.frame);
  private readonly pitchFft = new Fft(PITCH_FRAME);
  private readonly onsetWindow = hann(ONSET_RULES.frame);
  private readonly pitchWindow = hann(PITCH_FRAME);
  private previousLog: Float64Array | null = null;
  private readonly fluxes: number[] = [];
  private nextFrameEnd = ONSET_RULES.frame;
  private hops = 0;
  private lastOnset = -Infinity;
  private readonly pending: number[] = [];
  private readonly sounding = new Map<number, Sounding>();
  private awaited: readonly number[] = [];
  private readonly a4Hz: number;

  constructor(private readonly options: ListenerOptions) {
    this.a4Hz = options.a4Hz ?? 440;
  }

  /** How late a note-on arrives after its strike, at most: the pitch frame, one onset frame and its look-ahead. */
  get lagMs(): number {
    return ((PITCH_FRAME + ONSET_RULES.frame + ONSET_RULES.hop) / this.options.sampleRate) * 1000;
  }

  /** The keys the game awaits now; they need less evidence, never none (ft_Y_25 rule 3). */
  setAwaited(midis: readonly number[]): void {
    this.awaited = [...midis];
  }

  /** Feed the next samples; `startMs` is the song time of the first. Returns what was decided meanwhile, in order. */
  push(samples: Float32Array, startMs: number): HeardNote[] {
    this.anchorIndex = this.total;
    this.anchorMs = startMs;
    for (let i = 0; i < samples.length; i++) this.ring[(this.total + i) % RING] = samples[i]!;
    this.total += samples.length;
    const heard: HeardNote[] = [];
    while (this.total >= this.nextFrameEnd) {
      this.onsetFrame(this.nextFrameEnd);
      this.nextFrameEnd += ONSET_RULES.hop;
      if (++this.hops % RELEASE_EVERY === 0) heard.push(...this.releases(this.nextFrameEnd - ONSET_RULES.hop));
    }
    while (this.pending.length > 0 && this.total >= this.pending[0]! + PITCH_FRAME) heard.push(...this.decide(this.pending.shift()!));
    return heard;
  }

  private timeAt(index: number): number {
    return this.anchorMs + ((index - this.anchorIndex) / this.options.sampleRate) * 1000;
  }

  private spectrum(fft: Fft, window: Float64Array, end: number): Float64Array {
    const size = window.length;
    const frame = new Float64Array(size);
    for (let i = 0; i < size; i++) {
      const at = end - size + i;
      frame[i] = at < 0 || at <= this.total - RING ? 0 : this.ring[at % RING]! * window[i]!;
    }
    return fft.magnitudes(frame);
  }

  /** One onset frame ending at sample `end`: its flux, and an onset where the frame before was a peak above the threshold. */
  private onsetFrame(end: number): void {
    const mags = this.spectrum(this.onsetFft, this.onsetWindow, end);
    const binHz = this.options.sampleRate / ONSET_RULES.frame;
    const from = Math.max(1, Math.floor(ONSET_RULES.lowHz / binHz));
    const to = Math.min(mags.length - 2, Math.ceil(ONSET_RULES.highHz / binHz));
    const log = mags.map((m) => Math.log1p(1000 * m));
    let flux = 0;
    if (this.previousLog) {
      for (let b = from; b <= to; b++) {
        // the rise against the most of the bin and its neighbours before, so a partial that drifts a bin is no rise
        const before = Math.max(this.previousLog[b - 1]!, this.previousLog[b]!, this.previousLog[b + 1]!);
        flux += Math.max(0, log[b]! - before);
      }
    }
    this.previousLog = log;
    this.fluxes.push(flux);
    if (this.fluxes.length > 40) this.fluxes.shift();
    const n = this.fluxes.length;
    if (n < 3) return;
    const [twoBefore, peak, after] = [this.fluxes[n - 3]!, this.fluxes[n - 2]!, this.fluxes[n - 1]!];
    const earlier = this.fluxes.slice(Math.max(0, n - 14), n - 3);
    const mean = earlier.length > 0 ? earlier.reduce((a, b) => a + b, 0) / earlier.length : 0;
    if (peak <= twoBefore || peak < after || peak < ONSET_RULES.minFlux || peak < ONSET_RULES.rise * mean) return;
    const onset = end - ONSET_RULES.hop - ONSET_RULES.offset;
    if (((onset - this.lastOnset) / this.options.sampleRate) * 1000 < ONSET_RULES.refractoryMs) return;
    this.lastOnset = onset;
    this.pending.push(onset);
  }

  /** The keys struck at the onset at sample `onset`: a note-off first for a key still sounding, then the note-on. */
  private decide(onset: number): HeardNote[] {
    const before = this.spectrum(this.pitchFft, this.pitchWindow, onset - 512);
    const after = this.spectrum(this.pitchFft, this.pitchWindow, onset + PITCH_FRAME);
    const keys = keysStruck(before, after, { sampleRate: this.options.sampleRate, awaited: this.awaited, a4Hz: this.a4Hz });
    const timeMs = this.timeAt(onset);
    const heard: HeardNote[] = [];
    for (const key of keys) {
      if (this.sounding.has(key.midi)) heard.push({ kind: 'off', midi: key.midi, velocity: 0, timeMs });
      const velocity = Math.max(1, Math.min(127, Math.round(30 + 20 * Math.log10(key.strength / PITCH_RULES.minStrength))));
      heard.push({ kind: 'on', midi: key.midi, velocity, timeMs });
      this.sounding.set(key.midi, { level: this.level(after, key.midi) });
    }
    return heard;
  }

  /** The summed peaks of a key's first four partials in a spectrum of `PITCH_FRAME` samples. */
  private level(spectrum: Float64Array, midi: number): number {
    const binHz = this.options.sampleRate / PITCH_FRAME;
    let sum = 0;
    for (let n = 1; n <= 4; n++) {
      const bin = Math.round(partialHz(midi, n, this.a4Hz) / binHz);
      if (bin + 1 >= spectrum.length) break;
      sum += Math.max(spectrum[bin - 1]!, spectrum[bin]!, spectrum[bin + 1]!);
    }
    return sum;
  }

  /** Note-offs for the keys whose partials have fallen away by the frame ending at `end`. */
  private releases(end: number): HeardNote[] {
    if (this.sounding.size === 0 || end < PITCH_FRAME) return [];
    // a key struck at a pending onset is judged there; its level now is not yet its own
    const spectrum = this.spectrum(this.pitchFft, this.pitchWindow, end);
    const heard: HeardNote[] = [];
    for (const [midi, sounding] of this.sounding) {
      if (this.level(spectrum, midi) >= RELEASE_SHARE * sounding.level) continue;
      this.sounding.delete(midi);
      heard.push({ kind: 'off', midi, velocity: 0, timeMs: this.timeAt(end - PITCH_FRAME / 2) });
    }
    return heard;
  }
}
