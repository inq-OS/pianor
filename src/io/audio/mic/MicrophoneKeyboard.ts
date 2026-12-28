import { MS_PER_SECOND } from '../../../core/chart';
import type { NoteEvent } from '../../../core/judge/types';
import { NoteListener } from '../../../core/listen/listener';
import { ClickDelay } from '../../../core/listen/clickDelay';
import { Emitter } from '../../emitter';
import { MICROPHONE_SOURCE, type KeyboardInput, type KeyboardStatus, type MicrophoneInput, type MicrophoneState, type Unsubscribe } from '../../keyboard';

/** An open capture: samples flow to the callback until `stop`. */
export interface Capture {
  /** The microphone's name as the browser gives it. */
  label: string;
  /** What the browser says of the way from the microphone to the samples (ms), when it says it. */
  lateMs?: number;
  stop(): void;
}

/** Opens the microphone and calls `onSamples` with each chunk and the song time of its first sample (ms). */
export type OpenCapture = (onSamples: (samples: Float32Array, startMs: number) => void) => Promise<Capture>;

/** Why a capture could not open, as the browser says it (`DOMException.name`). */
export class CaptureError extends Error {
  constructor(readonly reason: 'unsupported' | 'denied' | 'failed') {
    super(`microphone ${reason}`);
  }
}

export interface MicrophoneKeyboardOptions {
  open: OpenCapture;
  sampleRate: number;
  /** What the browser says of the way from the audio clock to the speakers (ms). */
  speakersLateMs?: () => number;
}

/** The browser's delay of the speakers wanders a few ms; a step this large (ms) is another way out. */
const OTHER_SPEAKERS_MS = 25;

/**
 * An acoustic piano heard through a microphone (ft_Y_25): a `KeyboardInput` whose events come from the listener in core
 * (`NoteListener`), with `source: 'microphone'`. Off until `setOn(true)`; while off it sends nothing and holds no microphone.
 */
export class MicrophoneKeyboard implements KeyboardInput, MicrophoneInput {
  readonly id = MICROPHONE_SOURCE;
  private readonly notes = new Emitter<NoteEvent>();
  private readonly statuses = new Emitter<KeyboardStatus>();
  private readonly states = new Emitter<MicrophoneState>();
  private listener: NoteListener;
  private clicks: ClickDelay;
  /** What the browser said of the speakers when `clicks` began to listen. */
  private speakersMs = 0;
  /** The end of the sound listened to, on its own stamps. */
  private endMs: number | null = null;
  private capture: Capture | null = null;
  private current: MicrophoneState = 'off';
  private awaited: readonly number[] = [];
  /** Bumped on every `setOn`, so a capture that opens after it was turned off again is closed at once. */
  private turn = 0;

  constructor(private readonly options: MicrophoneKeyboardOptions) {
    this.listener = new NoteListener({ sampleRate: options.sampleRate });
    this.clicks = new ClickDelay(options.sampleRate);
  }

  get lagMs(): number {
    return this.listener.lagMs;
  }

  /** The metronome gave the speakers a click of `hz` for `atMs`. */
  clicked(atMs: number, hz: number): void {
    if (this.capture) this.clicks.click(atMs, hz);
  }

  /** The song time up to which every strike has been told, while it listens; null while it does not (ft_Y_25 rule 4). */
  heardUntilMs(): number | null {
    return this.capture && this.endMs !== null ? this.endMs - this.lagMs - this.delayMs() : null;
  }

  /**
   * How much later than a strike "on the click" is stamped: the way of the click to the student's ear and of the strike to
   * the samples. Read from the metronome's own clicks once enough are heard, before that from what the browser says.
   */
  private delayMs(): number {
    return this.clicks.delayMs() ?? (this.options.speakersLateMs?.() ?? 0) + (this.capture?.lateMs ?? 0);
  }

  getStatus(): KeyboardStatus {
    return { state: this.current === 'on' ? 'connected' : 'disconnected', name: this.capture?.label ?? null };
  }

  state(): MicrophoneState {
    return this.current;
  }

  onNote(listener: (event: NoteEvent) => void): Unsubscribe {
    return this.notes.on(listener);
  }

  onStatus(listener: (status: KeyboardStatus) => void): Unsubscribe {
    return this.statuses.on(listener);
  }

  onState(listener: (state: MicrophoneState) => void): Unsubscribe {
    return this.states.on(listener);
  }

  setAwaited(midis: readonly number[]): void {
    this.awaited = [...midis];
    this.listener.setAwaited(this.awaited);
  }

  setOn(on: boolean): void {
    // already on or asking: a second "on" changes nothing (it must not make the open under way stale)
    if (on && (this.capture || this.current === 'starting')) return;
    const turn = ++this.turn;
    if (!on) {
      this.close();
      this.setState('off');
      return;
    }
    this.setState('starting');
    this.listener = new NoteListener({ sampleRate: this.options.sampleRate });
    this.listener.setAwaited(this.awaited);
    this.clicks = new ClickDelay(this.options.sampleRate);
    this.endMs = null;
    // samples of a capture from an earlier turn (off, then on again before it closed) never reach the new listener
    this.options.open((samples, startMs) => {
      if (turn === this.turn) this.hear(samples, startMs);
    })
      .then((capture) => {
        if (turn !== this.turn) {
          capture.stop();
          return;
        }
        this.capture = capture;
        this.setState('on');
      })
      .catch((error: unknown) => {
        if (turn === this.turn) this.setState(error instanceof CaptureError ? error.reason : 'failed');
      });
  }

  dispose(): void {
    this.turn++;
    this.close();
    this.notes.clear();
    this.statuses.clear();
    this.states.clear();
  }

  private hear(samples: Float32Array, startMs: number): void {
    if (this.current !== 'on' && this.current !== 'starting') return;
    // other speakers (headphones plugged in): the clicks heard before say nothing of them
    const speakersMs = this.options.speakersLateMs?.() ?? 0;
    if (this.endMs === null) this.speakersMs = speakersMs;
    if (Math.abs(speakersMs - this.speakersMs) > OTHER_SPEAKERS_MS) {
      this.clicks = new ClickDelay(this.options.sampleRate);
      this.speakersMs = speakersMs;
    }
    this.clicks.push(samples, startMs);
    const late = this.delayMs();
    for (const note of this.listener.push(samples, startMs)) this.notes.emit({ ...note, timeMs: note.timeMs - late, source: MICROPHONE_SOURCE });
    // after its notes: the judge's clock may pass them only once they are told
    this.endMs = startMs + (samples.length * MS_PER_SECOND) / this.options.sampleRate;
  }

  private close(): void {
    this.capture?.stop();
    this.capture = null;
  }

  private setState(state: MicrophoneState): void {
    if (state === this.current) return;
    this.current = state;
    this.states.emit(state);
    this.statuses.emit(this.getStatus());
  }
}
