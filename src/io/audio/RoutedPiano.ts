import type { PianoSound } from '../audio';
import type { PianoSoundKind } from '../../core/sound/pianoSound';
import { CLICK_FROM } from '../../core/transport/latency';
import type { KeyboardPiano, NoteOutput } from '../midi/KeyboardPiano';
import type { KeyboardProfile } from '../midi/keyboardProfiles';
import type { SamplerPiano } from './SamplerPiano';

export interface RoutedPianoOptions {
  /** The sound to start with; full when not given. */
  sound?: PianoSoundKind;
  /** Load no samples until `setSound` says which sound this computer uses (the game reads it from the admin settings). */
  waitForSound?: boolean;
}

/**
 * The piano the game plays (ft_0_07.AC3, AC4): the browser's samples, full or light, or with `keyboard` the attached
 * keyboard, and with `auto` one whose profile says so (AC6), falling back on the full samples without one. The samples are
 * fetched only once they are needed: at once for `full` and `light`, else only once MIDI has settled with no such keyboard or
 * it goes away. The click follows the piano to the keyboard's drums (AC7).
 */
export class RoutedPiano implements PianoSound {
  private kind: PianoSoundKind;
  private soundKnown: boolean;
  private midiKnown = false;
  private onKeyboard = false;
  /** Told when the game's notes leave the keyboard, for whoever else plays there with them (the band, `compose.ts`). */
  leavesKeyboard: (() => void) | null = null;
  /** The attached keyboard is one `auto` plays on. */
  private auto = false;

  constructor(private readonly samples: SamplerPiano, private readonly keyboard: KeyboardPiano, options: RoutedPianoOptions = {}) {
    this.kind = options.sound ?? 'full';
    this.soundKnown = !options.waitForSound;
    void samples.setSound(this.kind);
    this.update();
  }

  get loaded(): boolean {
    return this.onKeyboard || this.samples.loaded;
  }

  get ready(): Promise<void> {
    return this.onKeyboard ? Promise.resolve() : this.samples.ready;
  }

  get failed(): number {
    return this.onKeyboard ? 0 : this.samples.failed;
  }

  get sound(): PianoSoundKind {
    return this.kind;
  }

  /** The samples' voices sounding or releasing, for the tests and the audio demo (none while the keyboard plays). */
  get voiceCount(): number {
    return this.samples.voiceCount;
  }

  /** True while the game's notes go to the keyboard. */
  get playsOnKeyboard(): boolean {
    return this.onKeyboard;
  }

  /** True while the click sounds on the keyboard. */
  get clicksOnKeyboard(): boolean {
    return this.onKeyboard && this.keyboard.clicks;
  }

  /** Sounds the metronome's click on the keyboard, if the game's notes play there and it has drums; false when it did not. */
  click(accent: boolean, atMs: number, share = 1, group = false): boolean {
    return this.clicksOnKeyboard && this.keyboard.click(accent, atMs, share, group);
  }

  noteOn(midi: number, velocity: number, atMs?: number): void {
    if (this.onKeyboard) this.keyboard.noteOn(midi, velocity, atMs);
    else this.samples.noteOn(midi, velocity, atMs);
  }

  noteOff(midi: number, atMs?: number): void {
    if (this.onKeyboard) this.keyboard.noteOff(midi, atMs);
    else this.samples.noteOff(midi, atMs);
  }

  allNotesOff(keep?: number): void {
    this.keyboard.allNotesOff();
    this.samples.allNotesOff(keep);
  }

  setVolume(volume: number): void {
    this.keyboard.setVolume(volume);
    this.samples.setVolume(volume);
  }

  async setSound(sound: PianoSoundKind): Promise<void> {
    this.soundKnown = true;
    this.kind = sound;
    const switching = this.samples.setSound(sound);
    this.update();
    await switching;
  }

  /** The keyboard's output and profile once MIDI has settled (null: none, or it went away). Call it again on every change. */
  attachKeyboard(output: NoteOutput | null, profile?: KeyboardProfile): void {
    this.midiKnown = true;
    this.auto = profile?.autoSound ?? false;
    this.keyboard.attach(output, profile);
    this.update();
  }

  /** MIDI has not settled for a while (the browser's question is not answered): the samples load meanwhile, so there is a sound. */
  stopWaiting(): void {
    this.midiKnown = true;
    this.update();
  }

  private update(): void {
    const mayUseKeyboard = this.kind === 'keyboard' || this.kind === 'auto';
    const onKeyboard = this.keyboard.attached && (this.kind === 'keyboard' || (this.kind === 'auto' && this.auto));
    if (onKeyboard !== this.onKeyboard) {
      if (this.onKeyboard) this.keyboard.allNotesOff();
      else this.samples.allNotesOff();
      this.onKeyboard = onKeyboard;
      if (!onKeyboard) this.leavesKeyboard?.();
    }
    CLICK_FROM.keyboard = this.clicksOnKeyboard;
    const needSamples = !onKeyboard && this.soundKnown && (!mayUseKeyboard || this.midiKnown);
    if (needSamples) void this.samples.load();
  }
}
