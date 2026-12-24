import type { KeyValueStore } from '../../core/progression';
import { NO_PIANOS, parsePianoSetups, PIANO_SETUPS_KEY, pianoKey, serializePianoSetups, withLater, withPiano, type PianoSetup, type PianoSetups } from '../../core/piano/pianoSetup';
import type { AttachedPiano, PianoSetupDesk, Unsubscribe } from '../keyboard';
import { DRUM_CHANNEL } from './bytes';
import { profileOfPort, type KeyboardProfile } from './keyboardProfiles';
import type { NoteOutput } from './KeyboardPiano';

/** A port as Web MIDI names it. */
export interface PortName {
  name: string;
  manufacturer: string;
}

/** The profile of a piano a player set up (ft_1_88): what they found wins over what the game assumed from its name. */
export function profileOfSetup(setup: PianoSetup, assumed: KeyboardProfile): KeyboardProfile {
  const soundChannel = setup.sound?.channel ?? assumed.soundChannel;
  return {
    id: assumed.id, known: true, lightsKeys: setup.light !== null, light: setup.light, soundChannel,
    // bank numbers are only known for the channel and model they were checked on
    voice: setup.sound && soundChannel === assumed.soundChannel ? assumed.voice : null,
    drumChannel: setup.drums ? DRUM_CHANNEL : null, autoSound: setup.sound !== null,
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
 * The pianos set up on this computer (ft_1_88): gives the input layer each one's profile, and the setup screen the piano
 * attached now. Empty until `load`, so a piano is played by its name's profile meanwhile.
 */
export class PianoSetupRecord implements PianoSetupDesk {
  private setups: PianoSetups = NO_PIANOS;
  private store: KeyValueStore | null = null;
  private keyboard: PlayedKeyboard | null = null;

  profileOf(port: PortName | null): KeyboardProfile {
    const assumed = profileOfPort(port?.name);
    const setup = port ? this.setups.pianos[pianoKey(port)] : undefined;
    return setup ? profileOfSetup(setup, assumed) : assumed;
  }

  /** The keyboard being played, once the inputs exist. */
  follow(keyboard: PlayedKeyboard): void {
    this.keyboard = keyboard;
  }

  async load(store: KeyValueStore): Promise<void> {
    this.store = store;
    this.setups = parsePianoSetups(await store.get(PIANO_SETUPS_KEY).catch(() => null));
    this.keyboard?.refresh();
  }

  attached(): AttachedPiano | null {
    const port = this.keyboard?.port();
    if (!port) return null;
    const key = pianoKey(port);
    const known = this.profileOf(port).known;
    return { key, ...port, canSend: this.keyboard!.output() !== null, setUp: this.setups.pianos[key] !== undefined, offer: this.store !== null && !known && !this.setups.later.includes(key) };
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
    return this.keyboard?.onChange(listener) ?? (() => undefined);
  }

  async save(key: string, setup: PianoSetup): Promise<void> {
    await this.write(withPiano(this.setups, key, setup));
    this.keyboard?.refresh();
  }

  later(key: string): Promise<void> {
    return this.write(withLater(this.setups, key));
  }

  private async write(next: PianoSetups): Promise<void> {
    if (!this.store) throw new Error('the pianos are not loaded yet');
    await this.store.set(PIANO_SETUPS_KEY, serializePianoSetups(next));
    this.setups = next;
  }
}
