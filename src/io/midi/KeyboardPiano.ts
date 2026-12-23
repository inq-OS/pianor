import { SCHEDULE_LOOKAHEAD_MS } from '../audio';
import { KEYBOARD_CLICK } from '../../core/sound/keyboardClick';
import { EZ220_PROFILE, type KeyboardProfile } from './keyboardProfiles';

/**
 * The game's own notes played by the attached keyboard (ft_0_07.AC4): the piece preview, the ear trainer, the count-in's grace
 * note and the on-screen keys go out as MIDI notes, so no piano samples need to be in memory while the keyboard is there. The
 * metronome's click goes to its drums (AC7), where the profile knows them.
 *
 * The channel and the voice come from the keyboard's profile (`keyboardProfiles.ts`; channels 0-based): on a keyboard whose
 * channel 0 lights keys (the EZ-220, verified) the notes go on channel 1, because a lit key would give the answer away by light (AX-0).
 */

const NOTE_ON = 0x90;
const NOTE_OFF = 0x80;
const CONTROL = 0xb0;
const PROGRAM = 0xc0;
const CC_BANK_MSB = 0;
const CC_BANK_LSB = 32;
const CC_VOLUME = 7;
const CC_ALL_NOTES_OFF = 123;
const MIDI_MAX = 127;

/** The part of a Web MIDI output this uses. */
export interface NoteOutput {
  send(data: number[], timeStamp?: number): void;
}

export interface KeyboardPianoOptions {
  /**
   * The DOM time (the clock of Web MIDI's timestamps) at which a song time is heard: the inverse of the map the keys' own
   * timestamps go through, so a click from the keyboard and a key pressed on it are measured on one clock.
   */
  toDomTime: (songMs: number) => number;
  /** DOM time now, in ms (`performance.now()`). */
  domNowMs?: () => number;
  timers?: { setTimeout(run: () => void, ms: number): unknown; clearTimeout(handle: unknown): void };
}

/** How long a click's drum note is held: drums ring out by themselves, the release only ends the note. */
const CLICK_HELD_MS = 50;
/** A note stopped before its handed-over start is let go this long after it: a message handed to Web MIDI cannot be taken back. */
const AFTER_START_MS = 1;

/** Sends the game's notes to one MIDI output, or drops them while there is none. */
export class KeyboardPiano {
  private output: NoteOutput | null = null;
  private channel = EZ220_PROFILE.soundChannel;
  private drumChannel: number | null = null;
  private volume = 1;
  /** Notes handed over and not yet released, with the DOM time they start at, so a stop or an unplug can release them. */
  private readonly sounding = new Map<number, number>();
  /** Messages due later than Web MIDI is handed them, kept here so that a stop drops them. */
  private readonly waiting = new Set<unknown>();
  private readonly domNowMs: () => number;
  private readonly timers: NonNullable<KeyboardPianoOptions['timers']>;

  constructor(private readonly options: KeyboardPianoOptions) {
    this.domNowMs = options.domNowMs ?? (() => performance.now());
    this.timers = options.timers ?? {
      setTimeout: (run, ms) => setTimeout(run, ms),
      clearTimeout: (handle) => clearTimeout(handle as ReturnType<typeof setTimeout>),
    };
  }

  /** True while an output is attached. */
  get attached(): boolean {
    return this.output !== null;
  }

  /** True while the click can sound on the keyboard: one is attached whose drums are known. */
  get clicks(): boolean {
    return this.output !== null && this.drumChannel !== null;
  }

  /**
   * Attach a keyboard's output with its profile, or null when it went away. A new output gets the profile's voice (when it
   * has one) and the volume, on the profile's channel.
   */
  attach(output: NoteOutput | null, profile: KeyboardProfile = EZ220_PROFILE): void {
    this.drumChannel = profile.drumChannel;
    if (output === this.output && profile.soundChannel === this.channel) return;
    this.allNotesOff();
    this.output = output;
    this.channel = profile.soundChannel;
    this.sounding.clear();
    if (!output) return;
    if (profile.voice) {
      this.send([CONTROL | this.channel, CC_BANK_MSB, profile.voice.msb]);
      this.send([CONTROL | this.channel, CC_BANK_LSB, profile.voice.lsb]);
      this.send([PROGRAM | this.channel, profile.voice.program]);
    }
    this.sendVolume();
  }

  noteOn(midi: number, velocity: number, atMs?: number): void {
    const data = [NOTE_ON | this.channel, midi, Math.min(MIDI_MAX, Math.max(1, Math.round(velocity)))];
    this.at(atMs, (domMs) => {
      this.sounding.set(midi, domMs ?? this.domNowMs());
      this.send(data, domMs);
    });
  }

  noteOff(midi: number, atMs?: number): void {
    const data = [NOTE_OFF | this.channel, midi, 0];
    this.at(atMs, (domMs) => {
      this.sounding.delete(midi);
      this.send(data, domMs);
    });
  }

  /** The metronome's click on the drums, on the bar's first beat or another. False where the keyboard cannot: it sounds elsewhere then. */
  click(accent: boolean, atMs: number): boolean {
    if (this.drumChannel === null || !this.output) return false;
    const channel = this.drumChannel;
    const { accentNote, accentVelocity, beatNote, beatVelocity } = KEYBOARD_CLICK;
    const note = accent ? accentNote : beatNote;
    const domMs = Math.max(this.domNowMs(), this.options.toDomTime(atMs));
    this.send([NOTE_ON | channel, note, accent ? accentVelocity : beatVelocity], domMs);
    this.send([NOTE_OFF | channel, note, 0], domMs + CLICK_HELD_MS);
    return true;
  }

  /** Releases what sounds and drops what is due later; a note already handed over is let go as it starts. */
  allNotesOff(): void {
    for (const handle of this.waiting) this.timers.clearTimeout(handle);
    this.waiting.clear();
    if (!this.output) return;
    const now = this.domNowMs();
    for (const [midi, startsAt] of this.sounding) this.send([NOTE_OFF | this.channel, midi, 0], startsAt > now ? startsAt + AFTER_START_MS : undefined);
    this.sounding.clear();
    this.send([CONTROL | this.channel, CC_ALL_NOTES_OFF, 0]);
  }

  /** Master volume, 0 to 1, as the channel's volume. */
  setVolume(volume: number): void {
    this.volume = Math.min(1, Math.max(0, volume));
    if (this.output) this.sendVolume();
  }

  private sendVolume(): void {
    this.send([CONTROL | this.channel, CC_VOLUME, Math.round(this.volume * MIDI_MAX)]);
  }

  /**
   * Runs `hand` with the Web MIDI timestamp of a song time (undefined: at once, for a time already past or not given), no
   * earlier than `SCHEDULE_LOOKAHEAD_MS` before it.
   */
  private at(atMs: number | undefined, hand: (domMs: number | undefined) => void): void {
    if (!this.output) return;
    const ahead = atMs === undefined ? 0 : this.options.toDomTime(atMs) - this.domNowMs();
    if (atMs === undefined || ahead <= 0) return hand(undefined);
    if (ahead <= SCHEDULE_LOOKAHEAD_MS) return hand(this.domNowMs() + ahead);
    const handle = this.timers.setTimeout(() => {
      this.waiting.delete(handle);
      this.at(atMs, hand);
    }, Math.ceil(ahead - SCHEDULE_LOOKAHEAD_MS));
    this.waiting.add(handle);
  }

  /** A send to an output that just went away throws; the unplug that follows detaches it. */
  private send(data: number[], timeStamp?: number): void {
    try {
      if (timeStamp === undefined) this.output?.send(data);
      else this.output?.send(data, timeStamp);
    } catch {
      // unplugged mid-send: the state change detaches the output
    }
  }
}
