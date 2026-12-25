import type { BackingPart, LeadNote, Round, Sounding } from '../../core/backing/round';
import type { Guitar } from '../../core/backing/track';
import type { BandInstrument, BandOnKeyboard, HornSound, SongClock, TapPlayer } from '../../io/audio';
import { LOOKAHEAD_MS, SAME_MS, TICK_MS, handNote, type Instrument } from '../band/handNote';
import { realTimers, type PlayerTimers } from '../preview/ChartPlayer';

/** How soon before its time a note is handed over at the latest. */
const SEND_MARGIN_MS = 20;

type Strings = Readonly<Record<'piano' | 'bass', Instrument> & Record<Guitar, Instrument & Pick<BandInstrument, 'playable'>>>;
export type Players = Strings & { readonly sax: Pick<HornSound, 'playable' | 'blow' | 'allNotesOff'>; readonly taps: Pick<TapPlayer, 'tap' | 'allNotesOff'> };

const instrumentOf = (part: BackingPart, round: Round): keyof Strings => (part === 'tune' ? 'piano' : part === 'bass' ? 'bass' : round.sound === 'piano' ? 'piano' : round.guitar);

/** Who leads over the band: the one of the two that does not play its chords, so the two voices are told apart. */
const leaderOf = (round: Round): keyof Strings => (round.sound === 'piano' ? round.guitar : 'piano');

/** Where a round lies on the song clock: when its bar 0 began, or would have, and which bar of the play that was. */
interface Laid {
  readonly round: Round;
  readonly startAtMs: number;
  readonly firstBar: number;
}

const barAt = ({ round, startAtMs, firstBar }: Laid, ms: number): number => firstBar + (ms - startAtMs) / round.barMs;

/**
 * Plays a backing's round over and over on the song clock with no gap between rounds (ft_1_81), a little ahead of time. A
 * change made while it plays (another chord, key, tempo or feel) is heard from the next bar whose notes are not handed over
 * yet, so the beat never breaks.
 */
export class BackingPlayer {
  /** The guitar that could be heard last. */
  private guitar: Guitar | null = null;
  /** The keyboard's voices, once this play has used them: a stop silences them wherever the band plays by then. */
  private keys: BandOnKeyboard | null = null;
  private handle: unknown = null;
  private round: Round | null = null;
  /** The song time bar 0 of the round now playing began, or would have begun. */
  private startAtMs = 0;
  /** The bar of the play, counted from its start, that bar 0 of the round was. */
  private firstBar = 0;
  /** The bar of the play whose lead was asked for last, and its notes. */
  private lead: { bar: number; notes: readonly LeadNote[] } | null = null;
  /** Everything before this song time has been handed over. */
  private sentUntilMs = 0;
  /** The round that takes over, and the song time it does. */
  private coming: (Laid & { readonly atMs: number; readonly to: number | undefined }) | null = null;
  /** The round that still sounds after its last notes were handed over, until its end. */
  private last: (Laid & { readonly untilMs: number; readonly jumps: boolean }) | null = null;
  /** The song time of the first note's bar. */
  private beginsMs = 0;
  /** The bar of the play nothing begins from any more; it goes round without end when none is given. */
  private endBar = Infinity;

  constructor(private readonly players: Players, private readonly clock: Pick<SongClock, 'nowMs'>, private readonly timers: PlayerTimers = realTimers, private readonly keyboard: () => BandOnKeyboard | null = () => null) {}

  get isPlaying(): boolean {
    return this.handle !== null;
  }

  /** From bar `bar` of the round, at song time `atMs`; for `bars` bars, or until it is stopped. */
  start(round: Round, atMs: number, bar = 0, bars = Infinity): void {
    this.stop();
    this.round = round;
    this.startAtMs = atMs - bar * round.barMs;
    this.firstBar = -bar;
    this.endBar = bars;
    this.sentUntilMs = this.beginsMs = atMs;
    this.handle = this.timers.setInterval(() => this.tick(), TICK_MS);
    this.tick();
  }

  /** Nothing begins from bar `bar` of the play on; what was handed over still sounds. */
  endAt(bar: number): void {
    this.endBar = bar;
  }

  stop(): void {
    if (this.handle === null) return;
    this.timers.clearInterval(this.handle);
    this.handle = null;
    this.round = null;
    this.coming = null;
    this.last = null;
    this.lead = null;
    for (const player of Object.values(this.players)) player.allNotesOff();
    if (this.keys) for (const player of [this.keys.piano, this.keys.bass, this.keys.lead]) player.allNotesOff();
    this.keys = null;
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
    this.coming = { round, atMs, startAtMs: atMs - at * round.barMs, firstBar: this.firstBar + next - at, to: asked };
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
    const laid = last ?? this.laid;
    return { round: laid.round, ms: now - laid.startAtMs, bar: barAt(laid, now), begun: now >= this.beginsMs, waits: last?.jumps || this.coming?.to !== undefined ? 'jump' : last || this.coming ? 'change' : null };
  }

  /** A moment of the song clock in bars from the start of the play; null when nothing plays. */
  barOf(songMs: number): number | null {
    if (!this.round) return null;
    return barAt(this.last && songMs < this.last.untilMs ? this.last : this.laid, songMs);
  }

  /** The keyboard's own voices play the whole of a round whose chords are the piano's while they can (rule 22), so all of it comes from one place; null for a round the computer plays. */
  keysFor(round: Round): BandOnKeyboard | null {
    return round.sound === 'piano' && !round.blown ? this.keyboard() : null;
  }

  private get laid(): Laid {
    return { round: this.round!, startAtMs: this.startAtMs, firstBar: this.firstBar };
  }

  private tick(): void {
    const now = this.clock.nowMs();
    // all of it is handed over: nothing waits any more, and the clock runs on past the end
    if (this.sentUntilMs >= this.endMs) return;
    // the main thread was held up past what was handed over: the music waited, and goes on from there
    const late = now + SEND_MARGIN_MS - this.sentUntilMs;
    if (late > 0) this.shift(late);
    const until = Math.min(now + LOOKAHEAD_MS, this.endMs);
    while (this.sentUntilMs < until) {
      const end = Math.min(until, this.coming?.atMs ?? Infinity);
      if (end > this.sentUntilMs) this.send(this.round!, this.sentUntilMs, end);
      this.sentUntilMs = Math.max(this.sentUntilMs, end);
      if (this.coming && this.sentUntilMs >= this.coming.atMs) {
        this.last = { ...this.laid, untilMs: this.coming.atMs, jumps: this.coming.to !== undefined };
        this.round = this.coming.round;
        this.startAtMs = this.coming.startAtMs;
        this.firstBar = this.coming.firstBar;
        this.coming = null;
      }
    }
  }

  /** When bar `endBar` of the play begins, on the song clock. */
  get endMs(): number {
    return this.msOf(this.endBar);
  }

  /** The other way round from `barOf`: when a moment of the round now playing, in bars from the start of the play, is due. */
  msOf(bar: number): number {
    return this.round ? this.startAtMs + (bar - this.firstBar) * this.round.barMs : Infinity;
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
        if (at >= from - SAME_MS && at < to - SAME_MS) this.hand(note.part, round, note, base);
      }
      // the keyboard's voices play alone: recorded hands from the computer would come from another place (ft_1_81 rule 22)
      if (round.taps && !this.keysFor(round)) for (const { sound, velocity, startMs } of round.taps) {
        const at = base + startMs;
        if (at >= from - SAME_MS && at < to - SAME_MS) this.players.taps.tap(sound, velocity, at);
      }
    }
    if (round.lead) this.sendLead(round, from, to);
  }

  /** The lead's notes that begin in [from, to), bar by bar: each bar is asked for once, when its first moment is due. */
  private sendLead(round: Round, from: number, to: number): void {
    const { barMs, bars } = round;
    for (let own = Math.floor((from + SAME_MS - this.startAtMs) / barMs); this.startAtMs + own * barMs < to - SAME_MS; own++) {
      const bar = this.firstBar + own;
      if (this.lead?.bar !== bar) this.lead = { bar, notes: round.lead!.notesAt(bar, ((own % bars) + bars) % bars, round) };
      const base = this.startAtMs + own * barMs;
      for (const note of this.lead.notes) {
        const at = base + note.startMs;
        if (at >= from - SAME_MS && at < to - SAME_MS) this.sing(round, note, base);
      }
    }
  }

  /** A guitar still being fetched leaves its notes to the one before it, or to the piano, so no chord falls silent. */
  private playing(asked: keyof Strings): keyof Strings {
    if (asked === 'piano' || asked === 'bass') return asked;
    if (this.players[asked].playable) this.guitar = asked;
    return this.guitar ?? 'piano';
  }

  /** A note of the lead: a saxophone still being fetched leaves it to the guitar or the piano. */
  private sing(round: Round, note: LeadNote, base: number): void {
    const { sax } = this.players;
    if (!note.blown || !sax.playable) return this.hand('lead', round, note, base);
    const { from, intoMs, scoop } = note.blown;
    sax.blow({ midi: note.midi, velocity: note.velocity, atMs: base + note.startMs, endMs: base + note.endMs, ...(from === undefined ? {} : { from }), ...(intoMs === undefined ? {} : { intoMs: base + intoMs }), scoop: scoop ?? 0 });
  }

  private hand(part: BackingPart | 'lead', round: Round, note: LeadNote, base: number): void {
    const keys = this.keysFor(round);
    this.keys = keys ?? this.keys;
    const player = keys ? keys[part === 'bass' || part === 'lead' ? part : 'piano'] : this.players[this.playing(part === 'lead' ? leaderOf(round) : instrumentOf(part, round))];
    handNote(player, note, base + note.startMs, base + note.endMs);
  }
}
