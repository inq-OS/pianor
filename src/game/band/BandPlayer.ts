import { cueOf, type Lead } from '../../core/band/following';
import type { BandScore, Handed } from '../../core/band/score';
import type { Job } from '../../core/band/tune';
import type { SongClock } from '../../io/audio';
import { realTimers, type PlayerTimers } from '../preview/ChartPlayer';
import { LOOKAHEAD_MS, TICK_MS, handNote, type Instrument } from './handNote';

/** A note whose time passed this lately is still played, at once: a piece begun by its own first note began at that press. */
const LATE_MS = 80;
/** `AX-3 provisional:` so far ahead only under a student who gives the beat: what is handed over can follow no key any more. */
const LED_LOOKAHEAD_MS = 100;

/** Where the play stands on the song clock: `Transport` is one. */
export interface PlayTime {
  /** The clock time of a tick played even (the score holds the swing itself), or null before the play has begun. */
  evenTimeOfTick(tick: number): number | null;
  /** The clock time the last bar ends, or null before the play has begun. */
  readonly endMs: number | null;
  /** How fast it runs, times the pace set; 1 when left out. */
  readonly rate?: number;
  /** The tick from which the play waits for the student, who still holds a fermata (core_09.AC110); null or left out when it does not. */
  readonly waitsAt?: number | null;
}

/** Whoever plays the notes: takes one a little ahead of its time, with its start and end on the song clock and the rate of the play it is in, and falls silent when told. */
export interface Players {
  give(note: Handed, startMs: number, endMs: number, rate: number): void;
  silence(): void;
}

/** The instruments of a song's band, each on its job. */
export const byJob = (players: Readonly<Partial<Record<Job, Instrument>>>): Players => ({
  give: (note, startMs, endMs) => {
    const player = 'job' in note ? players[note.job] : undefined;
    if (player && 'job' in note) handNote(player, note, startMs, endMs);
  },
  silence: () => { for (const player of new Set(Object.values(players))) player.allNotesOff(); },
});

/** One time through the play: what the band plays in it, and the next note to hand over, counted on into the lap that follows. */
interface Lap {
  readonly score: BandScore;
  /** What the lap after it plays: the same again, or the other part where student and band swap theirs. */
  readonly then: BandScore;
  readonly time: PlayTime;
  /** Where the student stands who gives the beat; null where the band keeps it. */
  readonly lead: (() => Lead) | null;
  next: number;
}

/**
 * Keeps a band under a play the student leads from the page (ft_1_81 rule 16): each note of the score is handed to whoever has
 * its job, a little ahead of its time on the play's own clock. A play that goes round leads into its next lap without a gap,
 * also while the screen is being drawn anew; `play` then takes the next lap up where the last one ends, which may be some
 * beats ahead: a lap is told to be over with its last judged note, not with its last bar.
 */
export class BandPlayer {
  private handle: unknown = null;
  /** The laps with notes left to hand over; the last one is the newest. */
  private laps: Lap[] = [];
  private loops = false;

  constructor(private readonly players: Players, private readonly clock: Pick<SongClock, 'nowMs'>, private readonly timers: PlayerTimers = realTimers) {}

  /**
   * Plays `score` as `time` runs, from now on or from its start; a lap that begins where the one before ends goes on with it.
   * A play that `loops` leads into `then`, which `score` of the next call has to be. With a `lead` the band follows the student
   * (`core/band/following.ts`), who then says by `beat` that a key was played.
   */
  play(score: BandScore, time: PlayTime, loops: boolean, then: BandScore = score, lead: (() => Lead) | null = null): void {
    const from = time.evenTimeOfTick(0);
    const last = this.laps.at(-1);
    const goesOn = last !== undefined && this.loops && from !== null && last.time.endMs !== null && Math.abs(from - last.time.endMs) < 1;
    // counted, not timed: the new lap may run at another tempo
    const next = goesOn ? Math.max(0, last.next - last.score.length) : 0;
    if (!goesOn) this.stop();
    this.laps = [...this.laps.filter((lap) => lap.next < lap.score.length), { score, then, time, lead, next }];
    this.loops = loops;
    this.handle ??= this.timers.setInterval(() => this.tick(), TICK_MS);
    this.tick();
  }

  /** The play goes on with `score` from the tick `from`: what was handed over before it stays, and nothing of it is played again. */
  revise(score: BandScore, from: number): void {
    const last = this.laps.at(-1);
    if (!last) return;
    const reached = Math.max(from, last.score[last.next]?.tick ?? Infinity), next = score.findIndex((note) => note.tick >= reached);
    this.laps = [...this.laps.slice(0, -1), { ...last, score, then: score, next: next < 0 ? score.length : next }];
  }

  /** The student who leads has played a note: what waited for it sounds now. */
  beat(): void {
    this.tick();
  }

  stop(): void {
    if (this.laps.length === 0) return;
    this.rest();
    this.laps = [];
    this.loops = false;
    this.players.silence();
  }

  private tick(): void {
    const newest = this.laps.at(-1);
    // nobody knows when a student who leads begins the next lap
    for (const lap of this.laps) this.hand(lap, this.loops && lap === newest && lap.lead === null);
    // a play that ends is handed over whole, and rings out by itself
    if (!this.loops && this.laps.every((lap) => lap.next === lap.score.length)) this.rest();
  }

  private rest(): void {
    if (this.handle !== null) this.timers.clearInterval(this.handle);
    this.handle = null;
  }

  /** Hands over what of a lap is due, and with `again` what is due of the same lap after it. */
  private hand(lap: Lap, again: boolean): void {
    const { score, then, time } = lap, lead = lap.lead?.();
    const start = time.evenTimeOfTick(0);
    if (start === null) return;
    const now = this.clock.nowMs();
    const lapMs = time.endMs! - start;
    const notes = score.length + (again ? then.length : 0);
    for (; lap.next < notes; lap.next++) {
      const note = lap.next < score.length ? score[lap.next]! : then[lap.next - score.length]!;
      const later = lap.next < score.length ? 0 : lapMs;
      const cue = lead ? cueOf(note.tick, lead) : 'play';
      if (cue === 'wait') return;
      if (cue === 'skip') continue;
      if (time.waitsAt != null && (later > 0 || note.tick >= time.waitsAt)) return;
      const at = time.evenTimeOfTick(note.tick)! + later;
      if (at >= now + (lead ? LED_LOOKAHEAD_MS : LOOKAHEAD_MS)) return;
      // what is past stays out, on joining in and after a held-up main thread: the play's clock did not wait for it
      const end = time.evenTimeOfTick(note.end)! + later;
      if (at >= now - LATE_MS && end > now) this.players.give(note, Math.max(now, at), end, time.rate ?? 1);
    }
  }
}
