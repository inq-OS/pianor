import { Emitter } from '../emitter';
import { SCHEDULE_LOOKAHEAD_MS, type BeatInfo, type MetronomeSound } from '../audio';
import type { Unsubscribe } from '../keyboard';
import { clampMetronomeBpm, clickRate, type ClickTempo } from '../../core/transport';
import { beatIntervalMs } from './mapping';
import { MS_PER_SECOND } from '../../core/chart';

export interface Timers {
  setInterval(run: () => void, ms: number): unknown;
  clearInterval(handle: unknown): void;
  setTimeout(run: () => void, ms: number): unknown;
  clearTimeout(handle: unknown): void;
}

const realTimers: Timers = {
  setInterval: (run, ms) => setInterval(run, ms),
  clearInterval: (handle) => clearInterval(handle as ReturnType<typeof setInterval>),
  setTimeout: (run, ms) => setTimeout(run, ms),
  clearTimeout: (handle) => clearTimeout(handle as ReturnType<typeof setTimeout>),
};

/** Scheduler defaults: how far ahead clicks are placed, how often the timer wakes, and the lead before the first beat. */
const DEFAULT_LOOKAHEAD_MS = SCHEDULE_LOOKAHEAD_MS;
const DEFAULT_TICK_MS = 25;
const START_LEAD_MS = 60;
/** A beat this close (ms) to a silent time is that silent beat: the grid is computed, so it may differ by rounding. */
const SILENT_MATCH_MS = 1;
/** Beats of two clicks this near each other (ms) are the same beat. */
const SAME_BEAT_MS = 5;

/**
 * The click's sound: a square wave, higher and louder on the first beat of the bar, with a 2 ms attack, a decay to near
 * silence by 50 ms, and the oscillator stopped at 60 ms. Frequencies in Hz, gains 0 to 1, times in seconds.
 */
export const CLICK = {
  accentHz: 1600,
  beatHz: 1000,
  accentGain: 0.35,
  beatGain: 0.22,
  /** The decay ends here: an exponential ramp cannot reach 0. */
  silentGain: 0.001,
  attackS: 0.002,
  decayS: 0.05,
  stopS: 0.06,
} as const;

export interface MetronomeOptions {
  /** How far ahead beats are scheduled on the audio clock. Longer survives a busy main thread. */
  lookaheadMs?: number;
  /** How often the scheduler wakes up. */
  tickMs?: number;
  timers?: Timers;
  output?: AudioNode;
}

/** A stretch of one meter (core_09.AC78): from click `beat` on, bars of these clicks, the first numbered `bar`. */
interface ClickStretch {
  beat: number;
  bar: number;
  beatsPerBar: number;
  beatQuarters: number;
  /** The clicks that start a group in an odd meter (core_09.AC99). */
  groupBeats: readonly number[];
}

/**
 * A metronome that is sample-accurate: a short timer wakes up often, but every click is placed on the audio clock
 * a little ahead of time, so main-thread jitter never moves a beat. Beat times are a perfect grid
 * (start + n * interval); a tempo change takes effect from the next beat.
 */
export class Metronome implements MetronomeSound {
  running = false;
  /** Sounds a click on the attached keyboard and says whether it did (ft_0_07.AC7); asked at every click, so a keyboard may come and go. */
  keyboardClick: ((accent: boolean, atMs: number, share: number, group: boolean) => boolean) | null = null;
  /** Told of every click handed to the computer's speakers: its song time and its frequency (the microphone reads its own delay from them, ft_Y_25). */
  clicked: ((atMs: number, hz: number) => void) | null = null;

  private readonly beats = new Emitter<BeatInfo>();
  private readonly lookaheadMs: number;
  private readonly tickMs: number;
  private readonly timers: Timers;
  private bpm = 100;
  private beatsPerBar = 4;
  /** One click in quarters (d332): 1.5 in 6/8, 2 in 2/2. */
  private beatQuarters = 1;
  private onComputer = false;
  /** How loud this click is, as a share of the full one (ft_1_02f.AC14). */
  private share = 1;
  private nextBeatMs = 0;
  private index = 0;
  /** Beats still to click; Infinity when the metronome runs until stopped. */
  private beatsLeft = Number.POSITIVE_INFINITY;
  /** Beat times that are not clicked (a grace note sounds there, d121). */
  private silentAtMs: readonly number[] = [];
  /** The meter's stretches (core_09.AC78): from click `beat` on, bars of `beatsPerBar` clicks of `beatQuarters`, the first numbered `bar`. */
  private segments: ClickStretch[] = [];
  /** The music's own tempo changes (core_09.AC89), against `bpm`. */
  private tempos: readonly ClickTempo[] = [];
  private interval: unknown = null;
  /** The click that takes over from this one (`takeOverAtMs`). */
  private follower: (Parameters<MetronomeSound['start']>[0] & { takeOverAtMs: number }) | null = null;
  /** The latest beat handed to the sound since the click was started from silence. */
  private placedToMs = Number.NEGATIVE_INFINITY;
  private pending = new Set<unknown>();
  private readonly output: AudioNode;

  constructor(private readonly context: AudioContext, options: MetronomeOptions = {}) {
    this.lookaheadMs = options.lookaheadMs ?? DEFAULT_LOOKAHEAD_MS;
    this.tickMs = options.tickMs ?? DEFAULT_TICK_MS;
    this.timers = options.timers ?? realTimers;
    this.output = options.output ?? context.destination;
  }

  start(options: Parameters<MetronomeSound['start']>[0]): void {
    if (options.takeOverAtMs !== undefined && this.running) {
      this.follower = { ...options, takeOverAtMs: options.takeOverAtMs };
      this.pump();
      return;
    }
    this.stop();
    this.setPlan(options);
    if (this.beatsLeft === 0) return;
    this.running = true;
    this.pump();
    if (this.running) this.interval = this.timers.setInterval(() => this.pump(), this.tickMs);
  }

  private setPlan(options: Parameters<MetronomeSound['start']>[0]): void {
    this.silentAtMs = options.silentAtMs ?? [];
    this.tempos = options.tempos ?? [];
    this.onComputer = options.onComputer ?? false;
    this.share = Math.min(1, Math.max(0.05, options.share ?? 1));
    this.bpm = clampMetronomeBpm(options.bpm);
    this.beatsPerBar = Math.max(1, Math.round(options.beatsPerBar));
    this.beatQuarters = options.beatQuarters !== undefined && options.beatQuarters > 0 ? options.beatQuarters : 1;
    this.nextBeatMs = options.startAtMs ?? this.nowMs() + START_LEAD_MS;
    this.index = Math.max(0, Math.floor(options.firstBeat ?? 0));
    this.segments = [{ beat: 0, bar: 0, beatsPerBar: this.beatsPerBar, beatQuarters: this.beatQuarters, groupBeats: options.groupBeats ?? [] }];
    for (const c of options.changes ?? []) {
      const last = this.segments[this.segments.length - 1]!;
      if (c.beat <= last.beat) continue;
      const bar = last.bar + Math.ceil((c.beat - last.beat) / last.beatsPerBar);
      this.segments.push({ beat: c.beat, bar, beatsPerBar: Math.max(1, Math.round(c.beatsPerBar)), beatQuarters: c.beatQuarters > 0 ? c.beatQuarters : 1, groupBeats: c.groupBeats ?? [] });
    }
    this.beatsLeft = options.beats === undefined ? Number.POSITIVE_INFINITY : Math.max(0, Math.floor(options.beats));
  }

  /** The click that takes over takes its place once this one's next beat is at that moment or past it. */
  private handOver(): void {
    const next = this.follower;
    if (!next || this.nextBeatMs < next.takeOverAtMs - SAME_BEAT_MS) return;
    this.follower = null;
    this.setPlan(next);
  }

  stop(): void {
    this.running = false;
    this.follower = null;
    this.placedToMs = Number.NEGATIVE_INFINITY;
    if (this.interval !== null) this.timers.clearInterval(this.interval);
    this.interval = null;
    for (const handle of this.pending) this.timers.clearTimeout(handle);
    this.pending.clear();
  }

  setBpm(bpm: number): void {
    this.bpm = clampMetronomeBpm(bpm);
  }

  onBeat(listener: (beat: BeatInfo) => void): Unsubscribe {
    return this.beats.on(listener);
  }

  private nowMs(): number {
    return this.context.currentTime * MS_PER_SECOND;
  }

  private pump(): void {
    const horizon = this.nowMs() + this.lookaheadMs;
    for (;;) {
      this.handOver();
      if (!this.running || this.nextBeatMs >= horizon) return;
      const segment = this.segmentAt(this.index);
      const into = this.index - segment.beat;
      const beat: BeatInfo = {
        index: this.index,
        bar: segment.bar + Math.floor(into / segment.beatsPerBar),
        beatInBar: into % segment.beatsPerBar,
        atMs: this.nextBeatMs,
      };
      // a silent beat still counts and is still reported: only its click is left out
      // and one the click before has placed already (a lap told of late) is passed over
      if (beat.atMs > this.placedToMs + SAME_BEAT_MS) {
        this.placedToMs = beat.atMs;
        if (!this.silentAtMs.some((ms) => Math.abs(ms - beat.atMs) < SILENT_MATCH_MS)) this.click(beat, segment.groupBeats.includes(beat.beatInBar));
        const handle = this.timers.setTimeout(() => {
          this.pending.delete(handle);
          this.beats.emit(beat);
        }, Math.max(0, beat.atMs - this.nowMs()));
        this.pending.add(handle);
      }
      this.nextBeatMs += (beatIntervalMs(this.bpm) * segment.beatQuarters) / clickRate(this.tempos, this.index);
      this.index++;
      if (--this.beatsLeft <= 0) this.finishScheduling();
    }
  }

  /** The meter's stretch click `index` is in. */
  private segmentAt(index: number): ClickStretch {
    let found = this.segments[0]!;
    for (const s of this.segments) if (s.beat <= index) found = s;
    return found;
  }

  /** The last of a limited number of beats is placed: no more scheduling, the beat callbacks still to come still come. */
  private finishScheduling(): void {
    this.running = false;
    if (this.interval !== null) this.timers.clearInterval(this.interval);
    this.interval = null;
  }

  /** The click on the keyboard, else a short synthesized one: higher and louder on the first beat of the bar, higher where a group starts. */
  private click(beat: BeatInfo, group: boolean): void {
    const accent = beat.beatInBar === 0;
    if (!this.onComputer && this.keyboardClick?.(accent, beat.atMs, this.share, group)) return;
    const at = Math.max(this.context.currentTime, beat.atMs / MS_PER_SECOND);
    const hz = accent || group ? CLICK.accentHz : CLICK.beatHz;
    this.clicked?.(at * MS_PER_SECOND, hz);
    const osc = this.context.createOscillator();
    osc.type = 'square';
    osc.frequency.value = hz;
    const gain = this.context.createGain();
    gain.gain.setValueAtTime(0, at);
    gain.gain.linearRampToValueAtTime((accent ? CLICK.accentGain : CLICK.beatGain) * this.share, at + CLICK.attackS);
    gain.gain.exponentialRampToValueAtTime(CLICK.silentGain, at + CLICK.decayS);
    osc.connect(gain);
    gain.connect(this.output);
    osc.start(at);
    osc.stop(at + CLICK.stopS);
    osc.onended = () => {
      osc.disconnect();
      gain.disconnect();
    };
  }
}
