import type { BandOnKeyboard } from '../audio';
import { KeyboardPiano, type KeyboardPianoOptions, type NoteOutput } from './KeyboardPiano';
import type { KeyboardProfile } from './keyboardProfiles';

/**
 * The channel volume (0 to 1) of the band at the loudness it is balanced at: below the most, so there is room for the louder
 * steps. `AX-3 provisional:` nobody has heard it beside the keys yet.
 */
const BALANCED_VOLUME = 80 / 127;

/**
 * The band played by the attached keyboard's own sounds (ft_1_81 rule 22): its piano, its bass and the voice that leads over
 * them, each on a channel of its own (`KeyboardProfile.band`), so none of them takes a note from another, or from the student.
 */
export class KeyboardBand {
  private readonly voices: { readonly piano: KeyboardPiano; readonly bass: KeyboardPiano; readonly lead: KeyboardPiano };
  private attached = false;

  /** `plays` says whether the game's notes go to the keyboard now: the band goes where they go. */
  constructor(options: KeyboardPianoOptions, private readonly plays: () => boolean) {
    this.voices = { piano: new KeyboardPiano(options), bass: new KeyboardPiano(options), lead: new KeyboardPiano(options) };
    this.setVolume(1);
  }

  /** The keyboard's output and profile, or null when it went away. Call it again on every change. */
  attach(output: NoteOutput | null, profile?: KeyboardProfile): void {
    const band = profile?.band ?? null;
    this.attached = output !== null && band !== null;
    for (const name of ['piano', 'bass', 'lead'] as const) {
      if (output && profile && band) this.voices[name].attach(output, { ...profile, soundChannel: band[name].channel, voice: band[name].voice, drumChannel: null });
      else this.voices[name].attach(null);
    }
  }

  /** Everything of the band there falls silent, and what waits is dropped: the game's notes went elsewhere while it played. */
  silence(): void {
    for (const voice of Object.values(this.voices)) voice.allNotesOff();
  }

  /** Who plays there now; null while the band sounds from the computer. */
  get players(): BandOnKeyboard | null {
    return this.attached && this.plays() ? this.voices : null;
  }

  /**
   * How loud, 1 as it was balanced, as `BandSound.setVolume`: by the channels' volume, so every note keeps its tone, which its
   * velocity sets. A MIDI volume is heard as its square (General MIDI), so a step is as many decibels as on the computer.
   */
  setVolume(volume: number): void {
    for (const voice of Object.values(this.voices)) voice.setVolume(BALANCED_VOLUME * Math.sqrt(volume));
  }
}
