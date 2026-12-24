/**
 * The listener (ft_Y_25): a stream of microphone samples in, key events out. Every 11 ms the detector (`detector.ts`) gives
 * each key a chance that it was just struck. A key whose chance rises opens a short wait, in which the sound of the strike
 * fills in and the other keys of a chord come up; then every key that is sure enough is sent, the awaited ones with less to
 * show. Each note-on carries the time of the strike, read from where the sound rose, not the time it was recognised, so
 * a note arrives up to `lagMs` late but is timed true. A key is let go once its partials have fallen away (its damper).
 * A machine that cannot keep up leaves holes in the sound: exact zeros, or samples that never come. A hole is left out and
 * the sound on both sides joined, so a note that goes on behind it is compared with itself, not with silence.
 * Pure: the io layer feeds it samples with their time on the song clock.
 */
import { BAND_FRAME, Bands } from './bands';
import { Detector, KEYS, LOOK_BACK } from './detector';
import { Fft, hann } from './fft';
import { LOWEST_KEY, partialHz } from './keys';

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
  /** The tuning, the frequency of A4: for a key's loudness and its release; the detector itself takes a piano up to a third of a half step off. */
  a4Hz?: number;
}

/** When a chance counts as a strike: chosen on a piano the detector was not trained on (`tools/listen/train/`). */
export const STRIKE_RULES = {
  /** Samples between two looks at the sound. */
  hop: 512,
  /** A key's chance that opens the wait, and the one it must show in it to be sent. */
  opens: 0.5,
  sure: 0.7,
  /** The same for a key the game awaits: less to show, never nothing (ft_Y_25 rule 3). */
  awaited: 0.3,
  /** Hops from the first sign of a strike to the answer. */
  wait: 3,
  /** A key can be struck again once its chance has stayed under `quiet` for `quietHops`, and this many hops after its last strike. */
  quiet: 0.3,
  quietHops: 3,
  again: 9,
} as const;

/** The sound rate the detector was trained at; a rate near a whole multiple of it is thinned to it. */
const TRAINED_RATE = 48_000;

/**
 * The strike's time: the first peak in how fast the sound rises, in short frames, over the stretch before the first sign of
 * it, that is at least `share` of the highest. Later ones are strings of a low key or a chord beating; an earlier, lower one
 * is the thump of the action.
 */
const RISE = { frame: 1024, hop: 128, backMs: 130, lowHz: 100, highHz: 5000, offset: 512, share: 0.5 } as const;

/** A key is let go when its partials fall below this share of their level at its strike (-20 dB). */
const RELEASE_SHARE = 0.1;
/** A key that sounds counts as struck again only when it is this much louder than its quietest in the last looks. */
const AGAIN_LOUDER = 1.25;
const RING = 1 << 15;
/** The step at a join fades by e in this time (ms). */
const STEP_FADE_MS = 3;
/** This many exact zeros in a row are a hole (1.3 ms at 48 kHz), if they follow a clear sound. */
const HOLE = 64;
/** Zeros are a hole only when a sample this loud (-60 dB) came at most `CLEAR_MS` before them; behind a faded sound they are silence. */
const CLEAR = 0.001;
const CLEAR_MS = 5;
/** A hole this long (ms) is a true silence, kept as the zeros it is. */
const SILENCE_MS = 200;

/** What the listener remembers of one key's chances. */
interface KeyWatch {
  /** Whether a strike can count: not since the last one, until the chance has fallen. */
  ready: boolean;
  quietFor: number;
  struckAt: number;
  /** The two highest chances since the wait opened. */
  best: number;
  second: number;
}

export class NoteListener {
  private readonly ring = new Float32Array(RING);
  /** Samples received so far; sample i is at `ring[i % RING]`. */
  private total = 0;
  /** From sample `index` on, the sound runs on without a gap in time; the first of them is at `ms`. */
  private readonly spans: { index: number; ms: number }[] = [];
  /** The sample behind the last join. */
  private joinedAt = -Infinity;
  /** What is still added to the sound behind a join (see `write`), and the share of it that stays from sample to sample. */
  private step = 0;
  private readonly stepFade: number;
  /** Exact zeros received and not yet known to be a hole or part of the sound. */
  private zeros = 0;
  /** When the last clear sample came (`CLEAR`). */
  private lastClearMs = -Infinity;
  private readonly fft = new Fft(BAND_FRAME);
  private readonly window = hann(BAND_FRAME);
  private readonly riseFft = new Fft(RISE.frame);
  private readonly riseWindow = hann(RISE.frame);
  private readonly bands: Bands;
  private readonly detector = new Detector();
  /** The bands of the last hops, the latest last. */
  private readonly looks: Float32Array[] = [];
  private latest: Float64Array = new Float64Array(BAND_FRAME / 2 + 1);
  private hops = 0;
  private nextLook: number = STRIKE_RULES.hop;
  private readonly watched: KeyWatch[] = Array.from({ length: KEYS }, () => ({ ready: true, quietFor: 0, struckAt: -Infinity, best: 0, second: 0 }));
  /** The hop at which the wait under way was opened, or null. */
  private openedAt: number | null = null;
  /** Each key that sounds: its level at its strike, and its levels at the last looks, the latest last. */
  private readonly sounding = new Map<number, { struck: number; lately: number[] }>();
  private awaited: readonly number[] = [];
  private readonly a4Hz: number;
  /** Microphone samples to one of the listener's, and the listener's own rate. */
  private readonly every: number;
  private readonly rate: number;

  constructor(options: ListenerOptions) {
    this.a4Hz = options.a4Hz ?? 440;
    this.every = Math.max(1, Math.round(options.sampleRate / TRAINED_RATE));
    this.rate = options.sampleRate / this.every;
    this.bands = new Bands(this.rate);
    this.stepFade = Math.exp(-1000 / (STEP_FADE_MS * this.rate));
  }

  /** How late a note-on comes out after the strike it is dated to, at most, not counting the chunk its samples came in. */
  get lagMs(): number {
    return RISE.backMs + ((RISE.offset + STRIKE_RULES.wait * STRIKE_RULES.hop) * 1000) / this.rate;
  }

  /** The keys the game awaits now; they need less evidence, never none (ft_Y_25 rule 3). */
  setAwaited(midis: readonly number[]): void {
    this.awaited = [...midis];
  }

  /** Feed the next samples; `startMs` is the song time of the first. Returns what was decided meanwhile, in order. */
  push(received: Float32Array, startMs: number): HeardNote[] {
    const samples = this.thinned(received);
    const msPerSample = 1000 / this.rate;
    const heard: HeardNote[] = [];
    this.missing(startMs, msPerSample, samples[0] ?? 0);
    for (let i = 0; i < samples.length; i++) {
      const sample = samples[i]!;
      const ms = startMs + i * msPerSample;
      if (sample === 0 && (this.zeros > 0 || ms - this.lastClearMs <= CLEAR_MS)) {
        if (++this.zeros * msPerSample >= SILENCE_MS) this.keepZeros();
        continue;
      }
      if (this.zeros >= HOLE) this.join(ms, sample);
      else this.keepZeros();
      if (Math.abs(sample) >= CLEAR) this.lastClearMs = ms;
      this.write(sample);
    }
    while (this.total >= this.nextLook) {
      heard.push(...this.look(this.nextLook));
      heard.push(...this.releases(this.nextLook));
      this.nextLook += STRIKE_RULES.hop;
    }
    return heard;
  }

  /** The samples at the listener's rate: the mean of every few, which also dampens what lies too high for that rate. */
  private thinned(samples: Float32Array): Float32Array {
    if (this.every === 1) return samples;
    const out = new Float32Array(Math.floor(samples.length / this.every));
    for (let i = 0; i < out.length; i++) {
      let sum = 0;
      for (let j = 0; j < this.every; j++) sum += samples[i * this.every + j]!;
      out[i] = sum / this.every;
    }
    return out;
  }

  private write(sample: number): void {
    // the step where two ends of the sound were joined fades out, so the join is no click
    this.ring[this.total++ % RING] = sample + this.step;
    this.step *= this.stepFade;
  }

  /** The zeros held back were part of the sound after all. */
  private keepZeros(): void {
    for (; this.zeros > 0; this.zeros--) this.write(0);
  }

  /** The zeros held back were a hole, and the next sample, at `ms`, follows the last one before it. */
  private join(ms: number, sample: number): void {
    this.zeros = 0;
    this.joinedAt = this.total;
    this.step = this.ring[(this.total - 1 + RING) % RING]! - sample;
    this.span(ms);
  }

  /** Samples that never came before a chunk at `startMs`, by its own time: a hole, or a true silence when they are many. */
  private missing(startMs: number, msPerSample: number, first: number): void {
    const gap = this.spans.length === 0 ? 0 : Math.round((startMs - this.timeAt(this.total)) / msPerSample) - this.zeros;
    if (gap >= HOLE && (gap + this.zeros) * msPerSample < SILENCE_MS) return this.join(startMs, first);
    if (gap >= HOLE) {
      this.zeros = Math.round(SILENCE_MS / msPerSample);
      this.span(startMs - SILENCE_MS);
      this.keepZeros();
    }
    // the zeros held back came right before this chunk
    if (this.zeros === 0) this.span(startMs);
  }

  /** The next sample is at `ms`; spans the ring no longer holds are forgotten. */
  private span(ms: number): void {
    this.spans.push({ index: this.total, ms });
    while (this.spans.length > 1 && this.spans[1]!.index <= this.total - RING) this.spans.shift();
  }

  private timeAt(index: number): number {
    const span = this.spans.filter((s) => s.index <= index).at(-1) ?? this.spans[0]!;
    return span.ms + ((index - span.index) / this.rate) * 1000;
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

  /** One look at the sound up to sample `end`: the chances of all keys, and the keys sent when a wait ends with it. */
  private look(end: number): HeardNote[] {
    this.hops++;
    this.latest = this.spectrum(this.fft, this.window, end);
    this.looks.push(this.bands.of(this.latest));
    if (this.looks.length > LOOK_BACK.at(-1)! + 1) this.looks.shift();
    const chances = this.detector.chances(LOOK_BACK.map((back) => this.looks[Math.max(0, this.looks.length - 1 - back)]!));
    if (this.openedAt === null && this.watched.some((key, k) => key.ready && chances[k]! > this.bar(k, STRIKE_RULES.opens))) {
      this.openedAt = this.hops;
      for (const key of this.watched) key.best = key.second = 0;
    }
    const struck: number[] = [];
    if (this.openedAt !== null) {
      this.watched.forEach((key, k) => {
        const chance = chances[k]!;
        if (chance > key.best) [key.best, key.second] = [chance, key.best];
        else if (chance > key.second) key.second = chance;
      });
      if (this.hops - this.openedAt >= STRIKE_RULES.wait) {
        this.watched.forEach((key, k) => {
          if (key.ready && (key.best + key.second) / 2 > this.bar(k, STRIKE_RULES.sure) && this.louder(k + LOWEST_KEY)) struck.push(k);
        });
      }
    }
    const heard = struck.length > 0 ? this.strike(struck, end) : [];
    if (this.openedAt !== null && this.hops - this.openedAt >= STRIKE_RULES.wait) this.openedAt = null;
    this.watched.forEach((key, k) => {
      key.quietFor = chances[k]! < STRIKE_RULES.quiet ? key.quietFor + 1 : 0;
      if (key.quietFor >= STRIKE_RULES.quietHops && this.hops - key.struckAt >= STRIKE_RULES.again) key.ready = true;
    });
    return heard;
  }

  /** Whether a key that sounds already has grown louder: its strings beating, or a hole in the sound, is no second strike. */
  private louder(midi: number): boolean {
    const before = this.sounding.get(midi)?.lately;
    if (before && this.total - this.joinedAt < (LOOK_BACK.at(-1)! + STRIKE_RULES.wait) * STRIKE_RULES.hop) return false;
    return !before || this.level(this.latest, midi) >= AGAIN_LOUDER * Math.min(...before);
  }

  private bar(key: number, unawaited: number): number {
    return this.awaited.includes(key + LOWEST_KEY) ? STRIKE_RULES.awaited : unawaited;
  }

  /** The keys sent together: a note-off first for a key still sounding, then the note-on, all at the time of the strike. */
  private strike(keys: readonly number[], end: number): HeardNote[] {
    const timeMs = this.timeAt(this.strikeBefore(end - STRIKE_RULES.wait * STRIKE_RULES.hop));
    const heard: HeardNote[] = [];
    for (const k of keys) {
      const midi = k + LOWEST_KEY;
      const watch = this.watched[k]!;
      watch.ready = false;
      watch.quietFor = 0;
      watch.struckAt = this.hops;
      const level = this.level(this.latest, midi);
      if (this.sounding.has(midi)) heard.push({ kind: 'off', midi, velocity: 0, timeMs });
      // a rough loudness: 100 for partials that sum to a tenth of full scale, 1.5 less for each dB below
      const velocity = Math.max(1, Math.min(127, Math.round(100 + 30 * Math.log10((level * 4) / BAND_FRAME / 0.1 + 1e-6))));
      heard.push({ kind: 'on', midi, velocity, timeMs });
      this.sounding.set(midi, { struck: level, lately: [level] });
    }
    return heard;
  }

  /** The sample of the strike (`RISE`) in the stretch before sample `sign`, where the first sign of a strike was seen. */
  private strikeBefore(sign: number): number {
    const binHz = this.rate / RISE.frame;
    const [low, high] = [Math.ceil(RISE.lowHz / binHz), Math.floor(RISE.highHz / binHz)];
    const from = Math.round(sign - (RISE.backMs / 1000) * this.rate);
    let before: Float64Array | null = null;
    const rises: { rise: number; at: number }[] = [];
    for (let end = from; end <= sign + RISE.offset; end += RISE.hop) {
      const now = this.spectrum(this.riseFft, this.riseWindow, end);
      if (before) {
        let rise = 0;
        for (let b = low; b <= high; b++) rise += Math.max(0, now[b]! - before[b]!);
        rises.push({ rise, at: end - RISE.offset });
      }
      before = now;
    }
    const least = RISE.share * Math.max(...rises.map((r) => r.rise));
    return rises.find(({ rise }, i) => rise >= least && rise >= (rises[i + 1]?.rise ?? 0))?.at ?? sign;
  }

  /** The summed peaks of a key's first four partials in a spectrum of `BAND_FRAME` samples. */
  private level(spectrum: Float64Array, midi: number): number {
    const binHz = this.rate / BAND_FRAME;
    let sum = 0;
    for (let n = 1; n <= 4; n++) {
      const bin = Math.round(partialHz(midi, n, this.a4Hz) / binHz);
      if (bin + 1 >= spectrum.length) break;
      sum += Math.max(spectrum[bin - 1]!, spectrum[bin]!, spectrum[bin + 1]!);
    }
    return sum;
  }

  /** Note-offs for the keys whose partials have fallen away by the look that ended at sample `end`. */
  private releases(end: number): HeardNote[] {
    const heard: HeardNote[] = [];
    for (const [midi, key] of this.sounding) {
      const level = this.level(this.latest, midi);
      key.lately.push(level);
      if (key.lately.length > LOOK_BACK.at(-1)!) key.lately.shift();
      // the sound of a strike still fills the frame when the key is sent
      key.struck = Math.max(key.struck, level);
      if (level >= RELEASE_SHARE * key.struck) continue;
      this.sounding.delete(midi);
      heard.push({ kind: 'off', midi, velocity: 0, timeMs: this.timeAt(end - BAND_FRAME / 2) });
    }
    return heard;
  }
}
