import type { BackingPart, Round } from '../../core/backing/round';
import type { PianoSound, SongClock } from '../../io/audio';
import { realTimers, type PlayerTimers } from '../preview/ChartPlayer';

/** How far ahead notes are handed to the instruments, and how often: a main thread held up for less than this is never heard. */
const LOOKAHEAD_MS = 300;
const TICK_MS = 50;
/** How soon before its time a note is handed over at the latest. */
const SEND_MARGIN_MS = 20;
/** A note lets go this much before its end at most (a tenth of a short one), so the same string can sound again. */
const RELEASE_MS = 60;

export type Players = Readonly<Record<'guitar' | 'piano' | 'bass', Pick<PianoSound, 'noteOn' | 'noteOff' | 'allNotesOff'>>>;

const instrumentOf = (part: BackingPart, round: Round): keyof Players => (part === 'tune' ? 'piano' : part === 'bass' ? 'bass' : round.sound);

/**
 * Plays a backing's round over and over on the song clock with no gap between rounds (ft_1_81), a little ahead of time. A
 * change made while it plays (another chord, key, tempo or feel) is heard from the next bar whose notes are not handed over
 * yet, so the beat never breaks.
 */
export class BackingPlayer {
  private handle: unknown = null;
  private round: Round | null = null;
  /** The song time bar 0 of the round now playing began, or would have begun. */
  private startAtMs = 0;
  /** Everything before this song time has been handed over. */
  private sentUntilMs = 0;
  /** The round that takes over, and the song time it does. */
  private coming: { round: Round; atMs: number; startAtMs: number } | null = null;

  constructor(private readonly players: Players, private readonly clock: Pick<SongClock, 'nowMs'>, private readonly timers: PlayerTimers = realTimers) {}

  get isPlaying(): boolean {
    return this.handle !== null;
  }

  /** From bar `bar` of the round, at song time `atMs`. */
  start(round: Round, atMs: number, bar = 0): void {
    this.stop();
    this.round = round;
    this.startAtMs = atMs - bar * round.barMs;
    this.sentUntilMs = atMs;
    this.handle = this.timers.setInterval(() => this.tick(), TICK_MS);
    this.tick();
  }

  stop(): void {
    if (this.handle === null) return;
    this.timers.clearInterval(this.handle);
    this.handle = null;
    this.round = null;
    this.coming = null;
    for (const player of Object.values(this.players)) player.allNotesOff();
  }

  /** The changed round takes over at the next bar, on the same bar of the form (a shorter one begins again) or on bar `to`. */
  change(round: Round, to?: number): void {
    if (!this.round) return;
    const { barMs, bars } = this.round;
    const next = Math.ceil((this.sentUntilMs - this.startAtMs) / barMs - 1e-6);
    const atMs = this.startAtMs + next * barMs;
    const at = to ?? (((next % bars) + bars) % bars) % round.bars;
    this.coming = { round, atMs, startAtMs: atMs - at * round.barMs };
    this.tick();
  }

  /** The time into the form's rounds, in ms: negative before the first note, null when nothing plays. */
  elapsedMs(): number | null {
    return this.round ? this.clock.nowMs() - this.startAtMs : null;
  }

  private tick(): void {
    const now = this.clock.nowMs();
    // the main thread was held up past what was handed over: the music waited, and goes on from there
    const late = now + SEND_MARGIN_MS - this.sentUntilMs;
    if (late > 0) this.shift(late);
    const until = now + LOOKAHEAD_MS;
    while (this.sentUntilMs < until) {
      const end = Math.min(until, this.coming?.atMs ?? Infinity);
      if (end > this.sentUntilMs) this.send(this.round!, this.sentUntilMs, end);
      this.sentUntilMs = Math.max(this.sentUntilMs, end);
      if (this.coming && this.sentUntilMs >= this.coming.atMs) {
        this.round = this.coming.round;
        this.startAtMs = this.coming.startAtMs;
        this.coming = null;
      }
    }
  }

  private shift(ms: number): void {
    this.startAtMs += ms;
    this.sentUntilMs += ms;
    if (this.coming) this.coming = { round: this.coming.round, atMs: this.coming.atMs + ms, startAtMs: this.coming.startAtMs + ms };
  }

  /** Hands over every note that begins in [from, to) of song time, whichever round it falls in. */
  private send(round: Round, from: number, to: number): void {
    const length = round.bars * round.barMs;
    for (let lap = Math.floor((from - this.startAtMs) / length); this.startAtMs + lap * length < to; lap++) {
      const base = this.startAtMs + lap * length;
      for (const note of round.notes) {
        const at = base + note.startMs;
        if (at < from || at >= to) continue;
        const player = this.players[instrumentOf(note.part, round)];
        player.noteOn(note.midi, note.velocity, at);
        player.noteOff(note.midi, base + note.endMs - Math.min(RELEASE_MS, (note.endMs - note.startMs) * 0.1));
      }
    }
  }
}
