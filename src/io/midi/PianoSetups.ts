import type { KeyValueStore } from '../../core/progression';
import { DRUMS, NO_PIANOS, parsePianoSetups, PIANO_SETUPS_KEY, pianoKey, serializePianoSetups, withPiano, type PianoSetup, type PianoSetups } from '../../core/piano/pianoSetup';
import type { AttachedPiano, PianoSetupDesk, Unsubscribe } from '../keyboard';
import { PIANO_SHIFT } from '../../core/piano/shiftWatch';
import { PIANO_KEYS } from '../../core/piano/standIn';
import { PIANO_DELAY } from '../../core/transport/latency';
import { Emitter } from '../emitter';
import { DRUM_CHANNEL } from './bytes';
import { profileOfPort, type KeyboardProfile } from './keyboardProfiles';
import type { NoteOutput } from './KeyboardPiano';

/** A port as Web MIDI names it. */
export interface PortName {
  name: string;
  manufacturer: string;
}

/** The profile of a piano a player set up (ft_1_89): what they found wins over what the game assumed from its name. */
export function profileOfSetup(setup: PianoSetup, assumed: KeyboardProfile): KeyboardProfile {
  // the game's notes never go to the channel that lights keys (AX-0), not even when an admin sends them to a piano that gave no sound
  const soundChannel = setup.sound?.channel
    ?? [assumed.soundChannel, 0, 1].find((c) => c !== setup.light?.channel && c !== DRUMS)!;
  // the band's voices are known by the piano's name; none may light a key, share the
  // game's own channel (its voice would change the game's notes) or play on a piano that gave no sound
  const band = setup.sound && assumed.band && Object.values(assumed.band).every((v) => v.channel !== setup.light?.channel && v.channel !== soundChannel) ? assumed.band : null;
  return {
    id: assumed.id, known: true, lightsKeys: setup.light !== null, light: setup.light, soundChannel,
    // bank numbers are only known for the channel and model they were checked on
    voice: setup.sound && soundChannel === assumed.soundChannel ? assumed.voice : null,
    drumChannel: setup.drums ? DRUM_CHANNEL : null, autoSound: setup.sound !== null, band,
  };
}

/** What `PianoSetupRecord` needs of the keyboard being played. */
export interface PlayedKeyboard {
  port(): PortName | null;
  output(): NoteOutput | null;
  /** The profile may have changed: lights and sound follow it at once. */
  refresh(): void;
  onChange(listener: () => void): Unsubscribe;
}

/**
 * The pianos set up on this computer (ft_1_89): gives the input layer each one's profile, and the setup screen the piano
 * attached now. Empty until `load`, so a piano is played by its name's profile meanwhile.
 */
export class PianoSetupRecord implements PianoSetupDesk {
  private setups: PianoSetups = NO_PIANOS;
  private store: KeyValueStore | null = null;
  private keyboard: PlayedKeyboard | null = null;
  private readonly changes = new Emitter<void>();
  /** The pianos whose player answered "not now"; offered again when the game starts next. */
  private readonly later = new Set<string>();

  profileOf(port: PortName | null): KeyboardProfile {
    const assumed = profileOfPort(port?.name);
    const setup = port ? this.setups.pianos[pianoKey(port)] : undefined;
    return setup ? profileOfSetup(setup, assumed) : assumed;
  }

  /** The keyboard being played, once the inputs exist. */
  follow(keyboard: PlayedKeyboard): void {
    this.keyboard = keyboard;
    keyboard.onChange(() => { this.usePiano(); this.changes.emit(); });
    this.usePiano();
    this.changes.emit();
  }

  /** The piano used now: what was noticed of its Transpose (rule 9) goes with it. */
  private usedKey: string | null = null;

  /** The attached piano's delay comes off its keys (core_01) and its size says which keys there are (rule 7); another piano's never do. */
  private usePiano(): void {
    const port = this.keyboard?.port();
    const setup = port ? this.setups.pianos[pianoKey(port)] : undefined;
    const key = port ? pianoKey(port) : null;
    if (key !== this.usedKey) PIANO_SHIFT.reset();
    this.usedKey = key;
    const delay = setup?.delay;
    PIANO_KEYS.now = setup ? { low: setup.low, high: setup.high } : null;
    PIANO_DELAY.keyboardClick = delay?.click === 'piano' ? delay.lateMs : null;
    PIANO_DELAY.computerClick = delay?.click === 'computer' ? delay.lateMs : null;
  }

  /** Reads the record. One that cannot be read is never written over: nothing is offered or saved until the next start. */
  async load(store: KeyValueStore): Promise<void> {
    try {
      this.setups = parsePianoSetups(await store.get(PIANO_SETUPS_KEY));
      this.store = store;
    } catch {
      return;
    }
    this.usePiano();
    this.keyboard?.refresh();
  }

  attached(): AttachedPiano | null {
    const port = this.keyboard?.port();
    if (!port) return null;
    const key = pianoKey(port);
    return {
      key, ...port, setup: this.setups.pianos[key] ?? null, canSend: this.keyboard!.output() !== null, lightChannel: profileOfPort(port.name).light?.channel ?? null,
      offer: this.store !== null && !this.profileOf(port).known && !this.later.has(key),
    };
  }

  keys(): { readonly low: number; readonly high: number } | null {
    const port = this.keyboard?.port();
    if (!port) return null;
    const setup = this.setups.pianos[pianoKey(port)];
    if (setup) return { low: setup.low, high: setup.high };
    return profileOfPort(port.name).id === 'ez-220' ? { low: 36, high: 96 } : null;
  }

  send(data: number[], atMs?: number): void {
    try {
      const output = this.keyboard?.output();
      if (atMs === undefined) output?.send(data);
      else output?.send(data, atMs);
    } catch {
      // unplugged mid-send: the setup screen sees the piano go
    }
  }

  onChange(listener: () => void): Unsubscribe {
    return this.changes.on(listener);
  }

  async save(key: string, setup: PianoSetup): Promise<void> {
    if (!this.store) throw new Error('the pianos were not read');
    const next = withPiano(this.setups, key, setup);
    await this.store.set(PIANO_SETUPS_KEY, serializePianoSetups(next));
    this.setups = next;
    this.usePiano();
    this.keyboard?.refresh();
  }

  notNow(key: string): void {
    this.later.add(key);
    this.changes.emit();
  }
}
