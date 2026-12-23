import type { BackingPart, Round, Sounding } from '../../core/backing/round';
import type { PianoSound, SongClock } from '../../io/audio';
import { realTimers, type PlayerTimers } from '../preview/ChartPlayer';

/** How far ahead notes are handed to the instruments, and how often: a main thread held up for less than this is never heard. */
const LOOKAHEAD_MS = 300;
const TICK_MS = 50;
/** How soon before its time a note is handed over at the latest. */
const SEND_MARGIN_MS = 20;
/** A note lets go this much before its end at most (a tenth of a short one), so the same string can sound again. */
const RELEASE_MS = 60;
/** Times this close are one: a bar line reached by adding bars and one reached by multiplying them differ in the last digits. */
const SAME_MS = 0.01;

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
  private coming: { round: Round; atMs: number; startAtMs: number; to: number | undefined } | null = null;
  /** The round that still sounds after its last notes were handed over, until its end. */
  private last: { round: Round; startAtMs: number; untilMs: number; jumps: boolean } | null = null;
  /** The song time of the first note's bar. */
  private beginsMs = 0;

  constructor(private readonly players: Players, private readonly clock: Pick<SongClock, 'nowMs'>, private readonly timers: PlayerTimers = realTimers) {}

  get isPlaying(): boolean {
    return this.handle !== null;
  }

  /** From bar `bar` of the round, at song time `atMs`. */
  start(round: Round, atMs: number, bar = 0): void {
    this.stop();
    this.round = round;
    this.startAtMs = atMs - bar * round.barMs;
    this.sentUntilMs = this.beginsMs = atMs;
    this.handle = this.timers.setInterval(() => this.tick(), TICK_MS);
    this.tick();
  }

  stop(): void {
    if (this.handle === null) return;
    this.timers.clearInterval(this.handle);
    this.handle = null;
    this.round = null;
    this.coming = null;
    this.last = null;
    for (const player of Object.values(this.players)) player.allNotesOff();
  }

  /** The changed round takes over at the next bar, on the same bar of the form (a shorter one begins again) or on bar `to`. */
  change(round: Round, to?: number): void {
    if (!this.round) return;
    const { barMs, bars } = this.round;
    const next = Math.ceil((this.sentUntilMs - this.startAtMs) / barMs - 1e-6);
    const atMs = this.startAtMs + next * barMs;
    // a bar asked for by a change still waiting stands
    const asked = to ?? this.coming?.to;
    const at = (asked ?? ((next % bars) + bars) % bars) % round.bars;
    this.coming = { round, atMs, startAtMs: atMs - at * round.barMs, to: asked };
    this.tick();
  }

  /**
   * What sounds now: the round, the time into it, whether its first bar has begun, and whether a change still waits for its
   * bar line, one that goes on where it is or one that jumps to another bar; null when nothing plays.
   */
  where(): Sounding | null {
    if (!this.round) return null;
    const now = this.clock.nowMs();
    const last = this.last && now < this.last.untilMs ? this.last : null;
    const { round, startAtMs } = last ?? { round: this.round, startAtMs: this.startAtMs };
    return { round, ms: now - startAtMs, begun: now >= this.beginsMs, waits: last?.jumps || this.coming?.to !== undefined ? 'jump' : last || this.coming ? 'change' : null };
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
        this.last = { round: this.round!, startAtMs: this.startAtMs, untilMs: this.coming.atMs, jumps: this.coming.to !== undefined };
        this.round = this.coming.round;
        this.startAtMs = this.coming.startAtMs;
        this.coming = null;
      }
    }
  }

  private shift(ms: number): void {
    if (this.beginsMs >= this.sentUntilMs) this.beginsMs += ms;
    this.startAtMs += ms;
    this.sentUntilMs += ms;
    if (this.last) this.last = { ...this.last, startAtMs: this.last.startAtMs + ms, untilMs: this.last.untilMs + ms };
    if (this.coming) this.coming = { ...this.coming, atMs: this.coming.atMs + ms, startAtMs: this.coming.startAtMs + ms };
  }

  /** Hands over every note that begins in [from, to) of song time, whichever round it falls in. */
  private send(round: Round, from: number, to: number): void {
    const length = round.bars * round.barMs;
    for (let lap = Math.floor((from - SAME_MS - this.startAtMs) / length); this.startAtMs + lap * length < to - SAME_MS; lap++) {
      const base = this.startAtMs + lap * length;
      for (const note of round.notes) {
        const at = base + note.startMs;
        if (at < from - SAME_MS || at >= to - SAME_MS) continue;
        const player = this.players[instrumentOf(note.part, round)];
        player.noteOn(note.midi, note.velocity, at);
        player.noteOff(note.midi, base + note.endMs - Math.min(RELEASE_MS, (note.endMs - note.startMs) * 0.1));
      }
    }
  }
}
