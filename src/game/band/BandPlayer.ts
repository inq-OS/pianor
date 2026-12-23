import type { BandScore, Job } from '../../core/band/score';
import type { SongClock } from '../../io/audio';
import { realTimers, type PlayerTimers } from '../preview/ChartPlayer';
import { LOOKAHEAD_MS, TICK_MS, handNote, type Instrument } from './handNote';

/** A note whose time passed this lately is still played, at once: a piece begun by its own first note began at that press. */
const LATE_MS = 80;

/** Where the play stands on the song clock: `Transport` is one. */
export interface PlayTime {
  /** The clock time of a tick played even (the score holds the swing itself), or null before the play has begun. */
  evenTimeOfTick(tick: number): number | null;
  /** The clock time the last bar ends, or null before the play has begun. */
  readonly endMs: number | null;
}

/**
 * Keeps a band under a play the student leads from the page (ft_1_81 rule 16): each note of the score is handed to whoever has
 * its job, a little ahead of its time on the play's own clock. A play that goes round leads into its next lap without a gap,
 * also while the screen is being drawn anew; `play` then takes the next lap up where the last one ended.
 */
export class BandPlayer {
  private handle: unknown = null;
  private score: BandScore = [];
  private time: PlayTime | null = null;
  private loops = false;
  /** The next note to hand over, counted on into the lap that follows. */
  private next = 0;

  constructor(private readonly players: Readonly<Record<Job, Instrument>>, private readonly clock: Pick<SongClock, 'nowMs'>, private readonly timers: PlayerTimers = realTimers) {}

  /** Plays `score` as `time` runs, from now on or from its start; a lap that begins where the one before ends goes on with it. */
  play(score: BandScore, time: PlayTime, loops: boolean): void {
    const from = time.evenTimeOfTick(0);
    const goesOn = this.loops && from !== null && this.time?.endMs != null && Math.abs(from - this.time.endMs) < 1;
    // counted, not timed: the new lap may run at another tempo
    const led = goesOn ? Math.max(0, this.next - this.score.length) : 0;
    if (!goesOn) this.stop();
    this.next = led;
    this.score = score;
    this.time = time;
    this.loops = loops;
    this.handle ??= this.timers.setInterval(() => this.tick(), TICK_MS);
    this.tick();
  }

  stop(): void {
    if (this.handle === null) return;
    this.timers.clearInterval(this.handle);
    this.handle = null;
    this.time = null;
    this.loops = false;
    for (const player of new Set(Object.values(this.players))) player.allNotesOff();
  }

  private tick(): void {
    const time = this.time;
    const start = time?.evenTimeOfTick(0) ?? null;
    if (!time || start === null) return;
    const now = this.clock.nowMs();
    const lapMs = time.endMs! - start;
    const notes = this.score.length * (this.loops ? 2 : 1);
    for (; this.next < notes; this.next++) {
      const note = this.score[this.next % this.score.length]!;
      const later = this.next < this.score.length ? 0 : lapMs;
      const at = time.evenTimeOfTick(note.tick)! + later;
      if (at >= now + LOOKAHEAD_MS) return;
      // what is past stays out, on joining in and after a held-up main thread: the play's clock did not wait for it
      const end = time.evenTimeOfTick(note.end)! + later;
      if (at >= now - LATE_MS && end > now) handNote(this.players[note.job], note, Math.max(now, at), end);
    }
  }
}
