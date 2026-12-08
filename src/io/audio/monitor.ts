import type { PianoSound } from '../audio';
import { MICROPHONE_SOURCE, MIDI_SOURCE, VIRTUAL_SOURCE, type KeyboardInput, type Unsubscribe } from '../keyboard';

export interface MonitorOptions {
  /**
   * Also sound keys that come from real MIDI. Off by default: the EZ-220 makes its own sound, and hearing it twice
   * (once at once, once through the browser a little later) is worse than one sound. Turn on for a silent keyboard
   * or the virtual EZ-220.
   */
  monitorMidi: boolean;
}


/**
 * Make the piano sound for what the student plays: on-screen keys and computer keys always, real MIDI only when asked, an
 * acoustic piano heard through the microphone never (it sounds itself, and the microphone would hear the game play it back).
 */
export function monitorKeyboard(keyboard: KeyboardInput, piano: PianoSound, options: MonitorOptions): Unsubscribe {
  return keyboard.onNote((event) => {
    if (event.source === MICROPHONE_SOURCE) return;
    if ((event.source === MIDI_SOURCE || event.source === VIRTUAL_SOURCE) && !options.monitorMidi) return;
    if (event.kind === 'on' && event.velocity > 0) piano.noteOn(event.midi, event.velocity);
    else piano.noteOff(event.midi);
  });
}
