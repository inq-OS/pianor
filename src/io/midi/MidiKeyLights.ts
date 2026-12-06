import type { KeyLightOutput } from '../keyboard';
import type { NoteOutput } from './KeyboardPiano';
import type { KeyboardProfile, KeyLightNotes } from './keyboardProfiles';

const NOTE_ON = 0x90;
const NOTE_OFF = 0x80;

/**
 * The real key lights (ft_Y_06 rule 10): each lit key is a note-on on the profile's light channel at its light velocity (the
 * EZ-220: channel 0, velocity 1, a light with no sound), and a key that goes dark gets a note-off (both verified on the EZ-220). Only the change is sent; the game's own
 * notes play on another channel, untouched. A keyboard whose profile has
 * no light gets nothing. Attaching another output or none darkens every key first (ft_Y_06.AC12).
 */
export class MidiKeyLights implements KeyLightOutput {
  readonly supported = true;
  private output: NoteOutput | null = null;
  private light: KeyLightNotes | null = null;
  private readonly lit = new Set<number>();

  /** The keyboard's output and profile, or null when it went away. Call it again on every change. */
  attach(output: NoteOutput | null, profile: KeyboardProfile | null): void {
    const light = output && profile?.light ? profile.light : null;
    if (output === this.output && light === this.light) return;
    this.setLitKeys([]);
    this.output = light ? output : null;
    this.light = light;
  }

  onDevice(): boolean {
    return this.output !== null;
  }

  setLitKeys(midis: readonly number[]): void {
    const next = new Set(midis);
    const light = this.light;
    if (!this.output || !light) {
      this.lit.clear();
      return;
    }
    for (const midi of [...this.lit]) {
      if (next.has(midi)) continue;
      this.send([NOTE_OFF | light.channel, midi, 0]);
      this.lit.delete(midi);
    }
    for (const midi of next) {
      if (this.lit.has(midi)) continue;
      this.send([NOTE_ON | light.channel, midi, light.velocity]);
      this.lit.add(midi);
    }
  }

  /** A send to an output that just went away throws; the unplug that follows detaches it. */
  private send(data: number[]): void {
    try {
      this.output?.send(data);
    } catch {
      // unplugged mid-send
    }
  }
}

/** Both at once: the on-screen keyboard and the real keyboard show the same lit keys. */
export function bothKeyLights(screen: KeyLightOutput, device: MidiKeyLights): KeyLightOutput {
  return {
    supported: screen.supported || device.supported,
    setLitKeys(midis) {
      screen.setLitKeys(midis);
      device.setLitKeys(midis);
    },
    onDevice: () => device.onDevice(),
  };
}
