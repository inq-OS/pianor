import { VIRTUAL_SOURCE } from './keyboard';
import { StandInKeyboard } from './StandInKeyboard';
import { keyFor } from '../core/piano/standIn';
import { MicrophoneKeyboard, type OpenCapture } from './audio/mic/MicrophoneKeyboard';
import { Emitter } from './emitter';
import type { KeyboardInput, KeyLightOutput, MicrophoneInput, Unsubscribe } from './keyboard';
import { bothKeyLights, MidiKeyLights } from './midi/MidiKeyLights';
import { KNOWN_KEYBOARD_NAME, UNKNOWN_PROFILE, type KeyboardProfile } from './midi/keyboardProfiles';
import type { PianoSetupRecord } from './midi/PianoSetups';
import { MidiUnavailableError, WebMidiKeyboard } from './midi/WebMidiKeyboard';
import { AutoPlay } from './autoplay/AutoPlay';
import type { AwaitedStep } from '../core/autoplay';
import type { KeyboardModel } from '../core/velocity/velocity';
import { CompositeKeyboard } from './mock/CompositeKeyboard';
import { OnScreenKeyboard } from './mock/OnScreenKeyboard';
import { QwertyKeyboard, type KeyTarget } from './mock/QwertyKeyboard';
import { VirtualEz220 } from './mock/VirtualEz220';

export interface KeyboardInputs {
  /** Everything the student or developer can play with, merged. Usable immediately; real MIDI joins when ready. */
  keyboard: KeyboardInput;
  /** `keyboard` as the screens hear it: a short piano's stand-in keys as the notes awaited (`StandInKeyboard`, ft_1_89 rule 7). */
  played: KeyboardInput;
  /** Where "show me the next key" goes: the on-screen keyboard and, on a keyboard that lights keys, its own keys (ft_Y_06 rule 10). */
  lights: KeyLightOutput;
  onScreen: OnScreenKeyboard;
  /** Present with `virtual: true`: drive it from tests, demos and the virtual player. */
  virtualDevice: VirtualEz220 | null;
  /** The real (or virtual) MIDI input once it is open, else null. Read after `ready`. */
  midi: KeyboardInput | null;
  /** Why real MIDI is not in use ("unsupported", "denied", "failed"), or null. Read after `ready`. */
  midiProblem: string | null;
  /** The output of the keyboard being played (ft_0_07.AC4), or null. Changes with the input: read it on its status. */
  keyboardOutput(): MIDIOutput | null;
  /** The profile of the keyboard being played (ft_0_06.AC5), for the output only. Changes with the input like `keyboardOutput`. */
  keyboardProfile(): KeyboardProfile;
  /** The keyboard being played, its output or its profile changed (plugged, unplugged, switched off and on): read them again. */
  onKeyboardChange(listener: () => void): Unsubscribe;
  /** Resolves when the attempt to open MIDI has finished, whether or not it worked. Never rejects. */
  ready: Promise<void>;
  /** The microphone that hears an acoustic piano (ft_Y_25), off until the admin page's keyboard turns it on; null without one. */
  microphone: MicrophoneInput | null;
  /** The auto-player (ft_1_57): presses the awaited keys itself while a grade is on. Its keys come through `keyboard`. */
  autoPlay: AutoPlay;
  /**
   * What the game awaits now, from every screen that waits for keys (null when it awaits none): the microphone's ear
   * (ft_Y_25 rule 3) and the auto-player hear it. Neither decides right or wrong; the judge does.
   */
  awaited(step: AwaitedStep | null): void;
  /** While true, no key press reaches the game from any keyboard (the window is too small to play, d105). */
  hold(held: boolean): void;
  dispose(): void;
}

export interface CreateInputsOptions {
  /** Use the virtual EZ-220 instead of real MIDI. */
  virtual: boolean;
  /** Where the on-screen keyboard goes. */
  parent: HTMLElement;
  /** Where computer-keyboard events come from. */
  keyTarget: Window;
  /** Song time "now" in ms for on-screen and computer keys. Defaults to the DOM clock. */
  now?: () => number;
  /** Maps real MIDI timestamps (DOM clock) onto song time. Defaults to the identity. */
  toSongTimeMs?: (domTimeStampMs: number) => number;
  /** Every raw MIDI message with the browser's stamp (DOM clock), for the MIDI timing log (ft_Y_27). */
  onRawMidi?: (data: Uint8Array, stampMs: number) => void;
  /** How hard a MIDI press was, 0 to 1 (core_23): the game's map onto the player's or the keyboard's range. */
  loudness?: (velocity: number, model: KeyboardModel) => number;
  /** The pianos set up on this computer (ft_1_89): each one's profile, and told which keyboard is played. */
  pianos?: PianoSetupRecord;
  /** How to open a microphone, and its sample rate, for an acoustic piano (ft_Y_25); none without it. */
  microphone?: { open: OpenCapture; sampleRate: number };
}

/**
 * The composition root for input: real or virtual MIDI, the on-screen keyboard and the computer keyboard,
 * merged into one `KeyboardInput`. It returns at once so the game can start while the browser asks for MIDI
 * permission; a missing or refused MIDI device is a status (`midiProblem`), not an error.
 */
export function createKeyboardInputs(options: CreateInputsOptions): KeyboardInputs {
  const now = options.now ? { now: options.now } : {};
  const onScreen = new OnScreenKeyboard(options.parent, now);
  const keyTarget: KeyTarget = {
    addEventListener: (type, listener) => options.keyTarget.addEventListener(type, listener as unknown as EventListener),
    removeEventListener: (type, listener) => options.keyTarget.removeEventListener(type, listener as unknown as EventListener),
  };
  const composite = new CompositeKeyboard([onScreen, new QwertyKeyboard(keyTarget, now)]);
  const virtualDevice = options.virtual ? new VirtualEz220() : null;
  // the microphone joins the merged keyboard at once and sends nothing until it is turned on
  const microphone = options.microphone ? new MicrophoneKeyboard(options.microphone) : null;
  if (microphone) composite.add(microphone);
  // on the same clock the other keyboards stamp their keys with (song time in the game): the player aims a Tempo-mode step's
  // due time on it, and its keys carry the moment it meant, as a real key does
  const autoPlay = new AutoPlay({ now: options.now ?? (() => performance.now()) });
  composite.add(autoPlay);
  const played = new StandInKeyboard(composite);
  let lastAwaited = '';
  autoPlay.stopOnKeysOf(composite);

  const deviceLights = new MidiKeyLights();
  const keyboardChanges = new Emitter<void>();
  const inputs: KeyboardInputs = {
    keyboard: composite, played, lights: bothKeyLights(onScreen, deviceLights), onScreen, virtualDevice, midi: null, midiProblem: null, keyboardOutput: () => null,
    keyboardProfile: () => UNKNOWN_PROFILE, microphone, autoPlay,
    awaited: (step) => {
      // told every frame in Tempo mode: the microphone hears only a change
      const keys = [...new Set((step?.keys ?? []).map((midi) => keyFor(midi)))];
      if (keys.join(',') !== lastAwaited) microphone?.setAwaited(keys);
      lastAwaited = keys.join(',');
      played.awaits(step);
      autoPlay.setAwaited(step);
    }, onKeyboardChange: (listener) => keyboardChanges.on(listener),
    ready: Promise.resolve(), hold: (held) => composite.setHeld(held),
    dispose: () => {
      deviceLights.setLitKeys([]);
      played.dispose();
      composite.dispose();
    },
  };
  inputs.ready = WebMidiKeyboard.create({
    ...(virtualDevice ? { requestAccess: () => Promise.resolve(virtualDevice.access), source: VIRTUAL_SOURCE } : {}),
    ...(options.toSongTimeMs ? { toSongTimeMs: options.toSongTimeMs } : {}),
    preferName: KNOWN_KEYBOARD_NAME,
    ...(options.onRawMidi ? { onRaw: options.onRawMidi } : {}),
    ...(options.loudness ? { loudness: options.loudness } : {}),
    ...(options.pianos ? { profileOf: (port) => options.pianos!.profileOf(port) } : {}),
  }).then((midi) => {
    inputs.midi = midi;
    inputs.keyboardOutput = () => midi.output();
    inputs.keyboardProfile = () => midi.profile();
    composite.add(midi);
    // the real keys light on the keyboard being played, and go dark when it goes or another takes its place
    const follow = () => {
      deviceLights.attach(midi.output(), midi.profile());
      keyboardChanges.emit();
    };
    options.pianos?.follow({ port: () => midi.port(), output: () => midi.output(), refresh: follow, onChange: (listener) => keyboardChanges.on(listener) });
    follow();
    midi.onStatus(follow);
    // a keyboard switched on again announces its output after its keys, with the status already connected
    midi.onOutput(follow);
  }).catch(
    (error: unknown) => {
      inputs.midiProblem = error instanceof MidiUnavailableError ? error.reason : 'failed';
    },
  );
  return inputs;
}
