/**
 * The listener (ft_Y_25): a stream of microphone samples in, key events out. It finds onsets (a sudden rise of energy
 * across the spectrum, spectral flux), then reads which keys were struck from the sound just after each onset against the
 * sound just before it (`keysStruck`), and lets go of a key once its partials have fallen away (its damper). Each note-on
 * carries the time of the strike, not the time it was recognised, so a note arrives `lagMs` late but is timed true.
 * A machine that cannot keep up leaves holes in the sound: exact zeros, or samples that never come. A hole is left out and
 * the sound on both sides joined, so a note that goes on behind it is compared with itself, not with silence.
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
/** This many exact zeros in a row are a hole (1.3 ms at 48 kHz); a microphone's own noise never gives them. */
const HOLE = 64;
/** Zeros are a hole only when a sample this loud (-60 dB) came at most `CLEAR_MS` before them; behind a faded sound they are silence. */
const CLEAR = 0.001;
const CLEAR_MS = 5;
/** A hole this long (ms) is a true silence, kept as the zeros it is. */
const SILENCE_MS = 200;
/** A decision waits for a frame without a join, but never longer than this many pitch frames after the onset. */
const LONGEST_WAIT = 3;

interface Sounding {
  level: number;
}

export class NoteListener {
  private readonly ring = new Float32Array(RING);
  /** Samples received so far; sample i is at `ring[i % RING]`. */
  private total = 0;
  /** From sample `index` on, the sound runs on without a gap in time; the first of them is at `ms`. */
  private readonly spans: { index: number; ms: number }[] = [];
  /** The samples right after a hole: there the sound of both sides is joined. */
  private joins: number[] = [];
  /** Exact zeros received and not yet known to be a hole or part of the sound. */
  private zeros = 0;
  /** When the last clear sample came (`CLEAR`). */
  private lastClearMs = -Infinity;
  private readonly onsetFft = new Fft(ONSET_RULES.frame);
  private readonly pitchFft = new Fft(PITCH_FRAME);
  private readonly onsetWindow = hann(ONSET_RULES.frame);
  private readonly pitchWindow = hann(PITCH_FRAME);
  private previousLog: Float64Array | null = null;
  private readonly fluxes: { flux: number; onset: number }[] = [];
  private previousEnd = 0;
  private nextFrameEnd = ONSET_RULES.frame;
  private hops = 0;
  private lastOnsetMs = -Infinity;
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
    const msPerSample = 1000 / this.options.sampleRate;
    const heard: HeardNote[] = [];
    this.missing(startMs, msPerSample);
    for (let i = 0; i < samples.length; i++) {
      const sample = samples[i]!;
      const ms = startMs + i * msPerSample;
      if (sample === 0 && (this.zeros > 0 || ms - this.lastClearMs <= CLEAR_MS)) {
        if (++this.zeros * msPerSample >= SILENCE_MS) this.keepZeros();
        continue;
      }
      if (this.zeros >= HOLE) this.join(ms);
      else this.keepZeros();
      if (Math.abs(sample) >= CLEAR) this.lastClearMs = ms;
      this.write(sample);
    }
    while (this.total >= this.nextFrameEnd) {
      this.onsetFrame(this.nextFrameEnd);
      this.nextFrameEnd += ONSET_RULES.hop;
      if (++this.hops % RELEASE_EVERY === 0) heard.push(...this.releases(this.nextFrameEnd - ONSET_RULES.hop));
    }
    while (this.pending.length > 0 && this.total >= this.frameAfter(this.pending[0]!)) heard.push(...this.decide(this.pending.shift()!));
    return heard;
  }

  private write(sample: number): void {
    this.ring[this.total++ % RING] = sample;
  }

  /** The zeros held back were part of the sound after all. */
  private keepZeros(): void {
    for (; this.zeros > 0; this.zeros--) this.write(0);
  }

  /** The zeros held back were a hole, and the next sample, at `ms`, follows the last one before it. */
  private join(ms: number): void {
    this.zeros = 0;
    this.joins.push(this.total);
    this.span(ms);
  }

  /** Samples that never came before a chunk at `startMs`, by its own time: a hole, or a true silence when they are many. */
  private missing(startMs: number, msPerSample: number): void {
    const gap = this.spans.length === 0 ? 0 : Math.round((startMs - this.timeAt(this.total)) / msPerSample) - this.zeros;
    if (gap >= HOLE && (gap + this.zeros) * msPerSample < SILENCE_MS) return this.join(startMs);
    if (gap >= HOLE) {
      this.zeros = Math.round(SILENCE_MS / msPerSample);
      this.span(startMs - SILENCE_MS);
      this.keepZeros();
    }
    // the zeros held back came right before this chunk
    if (this.zeros === 0) this.span(startMs);
  }

  /** The next sample is at `ms`; spans and joins the ring no longer holds are forgotten. */
  private span(ms: number): void {
    this.spans.push({ index: this.total, ms });
    while (this.spans.length > 1 && this.spans[1]!.index <= this.total - RING) this.spans.shift();
    this.joins = this.joins.filter((j) => j > this.total - RING);
  }

  private timeAt(index: number): number {
    const span = this.spans.filter((s) => s.index <= index).at(-1) ?? this.spans[0]!;
    return span.ms + ((index - span.index) / this.options.sampleRate) * 1000;
  }

  /** Where the frame that shows an onset's keys ends: right after it, or behind a join that would smear it. */
  private frameAfter(onset: number): number {
    let start = onset;
    for (const join of this.joins) if (join > start && join < start + PITCH_FRAME && join <= onset + (LONGEST_WAIT - 1) * PITCH_FRAME) start = join;
    return start + PITCH_FRAME;
  }

  /** The sound just before an onset; with a join in that frame, the most of it and of the clean frame before the join. */
  private spectrumBefore(onset: number): Float64Array {
    const end = onset - 512;
    const before = this.spectrum(this.pitchFft, this.pitchWindow, end);
    for (const join of this.joins) {
      if (join <= end - PITCH_FRAME || join >= end) continue;
      const clean = this.spectrum(this.pitchFft, this.pitchWindow, join);
      for (let b = 0; b < before.length; b++) before[b] = Math.max(before[b]!, clean[b]!);
    }
    return before;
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

  /**
   * One onset frame ending at sample `end`: its flux, and an onset where the frame before was a peak above the threshold. A
   * frame with a join in it is left out, for the join's click is no strike; the next whole one is held against the last before
   * the join, so a note that goes on is no rise and one struck in the hole is.
   */
  private onsetFrame(end: number): void {
    if (this.joins.some((j) => j < end && j > end - ONSET_RULES.frame)) return;
    const crossed = this.joins.filter((j) => j >= this.previousEnd && j < end).at(-1);
    this.previousEnd = end;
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
    // the strike lies `offset` before the end of its frame, or, somewhere in a hole, at the join
    this.fluxes.push({ flux, onset: crossed ?? end - ONSET_RULES.offset });
    if (this.fluxes.length > 40) this.fluxes.shift();
    const n = this.fluxes.length;
    if (n < 3) return;
    const [twoBefore, peak, after] = [this.fluxes[n - 3]!.flux, this.fluxes[n - 2]!.flux, this.fluxes[n - 1]!.flux];
    const earlier = this.fluxes.slice(Math.max(0, n - 14), n - 3);
    const mean = earlier.length > 0 ? earlier.reduce((sum, f) => sum + f.flux, 0) / earlier.length : 0;
    if (peak <= twoBefore || peak < after || peak < ONSET_RULES.minFlux || peak < ONSET_RULES.rise * mean) return;
    const { onset } = this.fluxes[n - 2]!;
    const ms = this.timeAt(onset);
    if (ms - this.lastOnsetMs < ONSET_RULES.refractoryMs) return;
    this.lastOnsetMs = ms;
    this.pending.push(onset);
  }

  /** The keys struck at the onset at sample `onset`: a note-off first for a key still sounding, then the note-on. */
  private decide(onset: number): HeardNote[] {
    const before = this.spectrumBefore(onset);
    const after = this.spectrum(this.pitchFft, this.pitchWindow, this.frameAfter(onset));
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
