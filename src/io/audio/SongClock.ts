import type { SongClock } from '../audio';
import { MS_PER_SECOND } from '../../core/chart';
import { keysLateMs } from '../../core/transport/latency';
import { KeysArrived, type AfterWaiting } from './KeysArrived';

/** A microphone that falls silent holds the judge's clock back no longer than this (ms): most of a second covers Bluetooth speakers. */
const MOST_HEARD_LATE_MS = 900;

/** The part of `AudioContext` the clock needs. */
export interface ClockContext {
  readonly currentTime: number;
  readonly state: string;
  getOutputTimestamp?(): { contextTime?: number; performanceTime?: number };
}

/**
 * Song time is audio-clock time in milliseconds. Key events carry DOM timestamps; `fromDomTime` moves them onto
 * the audio clock using the context's own output timestamp, so key presses, notes and metronome clicks share one timeline.
 * Before the context is running (browsers keep it suspended until a user gesture) the clock falls back to the DOM clock,
 * so time still moves; it may jump once when audio starts.
 */
export class AudioSongClock implements SongClock {
  private readonly startedAtDom: number;
  private readonly arrived: KeysArrived;
  /** The song time a microphone has listened up to, null while none listens (ft_Y_25): its keys come later than a keyboard's. */
  heardUntilMs: (() => number | null) | null = null;

  constructor(private readonly context: ClockContext, private readonly domNow: () => number = () => performance.now(), afterWaiting?: AfterWaiting) {
    this.startedAtDom = domNow();
    this.arrived = new KeysArrived(domNow, afterWaiting);
  }

  nowMs(): number {
    return this.context.state === 'running' ? this.context.currentTime * MS_PER_SECOND : this.domNow() - this.startedAtDom;
  }

  fromDomTime(domMs: number): number {
    const stamp = this.context.state === 'running' ? this.context.getOutputTimestamp?.() : undefined;
    if (stamp?.contextTime !== undefined && stamp.performanceTime !== undefined && stamp.performanceTime > 0) {
      return stamp.contextTime * MS_PER_SECOND + (domMs - stamp.performanceTime);
    }
    return this.nowMs() - (this.domNow() - domMs);
  }

  /** The DOM time at which `songMs` is heard: the inverse of `fromDomTime`, for what sounds outside this computer (MIDI). */
  toDomTime(songMs: number): number {
    const now = this.domNow();
    return now + (songMs - this.fromDomTime(now));
  }

  /** On the clock the keys carry, not `nowMs`: that one runs ahead of it by the sound's output delay, and a real keyboard's own delay is taken off its keys too. */
  keysUntilMs(): number {
    const pressed = this.fromDomTime(this.arrived.untilDomMs()) - keysLateMs();
    const heard = this.heardUntilMs?.() ?? null;
    return heard === null ? pressed : Math.min(pressed, Math.max(heard, pressed - MOST_HEARD_LATE_MS));
  }
}
