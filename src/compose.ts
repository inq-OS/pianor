import { appConfig } from './appConfig';
import tunesJson from '../content/music/tunes.json';
import voicesJson from '../content/music/voices.json';
import { tunesFileSchema } from './core/sound/music';
import { voicesFileSchema } from './core/sound/sceneVoices';
import type { Line } from './core/voices';
import { shippedHum } from './game/humming';
import { createAudio } from './io/audio/createAudio';
import { openBrowserMicrophone } from './io/audio/mic/browserCapture';
import { monitorKeyboard } from './io/audio/monitor';
import { RoutedPiano } from './io/audio/RoutedPiano';
import { createKeyboardInputs } from './io/createInputs';
import { KeyboardPiano } from './io/midi/KeyboardPiano';
import { MidiTimingLog } from './core/timing/midiLog';
import { midiKeyTime } from './core/transport/latency';
import { loudnessOf, type KeyboardModel, type VelocityRange } from './core/velocity/velocity';

export interface SoundAndInputOptions {
  /** Load no piano samples until `audio.piano.setSound` gives this computer's sound (the game, from its admin settings). */
  waitForSound?: boolean;
}

/**
 * Composition root for sound and input, shared by the game and the dev pages: one audio system and one set of
 * keyboards (on-screen, computer and real or virtual MIDI), with the piano sounding for what is played. The piano plays
 * on the attached keyboard when this computer's sound is `keyboard` (ft_0_07.AC4), else on the browser's samples.
 */
export function createSoundAndInput(keyboardHost: HTMLElement, options: SoundAndInputOptions = {}) {
  // the student's own tunes, which the characters pick up (ft_1_82.AC16): none until the game knows the player
  const student: { tunes: () => readonly Line[] } = { tunes: () => [] };
  const system = createAudio({ baseUrl: `${import.meta.env.BASE_URL}audio/salamander/`, deferLoad: true, bandUrl: `${import.meta.env.BASE_URL}audio/`, fireUrl: `${import.meta.env.BASE_URL}audio/ambience/fireplace.mp3`, tunes: tunesFileSchema.parse(tunesJson).tunes, voices: voicesFileSchema.parse(voicesJson).voices, hum: shippedHum(() => student.tunes()) });
  system.unlock(window);
  const { clock } = system;
  // the MIDI timing log (ft_Y_27): off until the game reads the admin setting; off, a message costs one test
  const midiLog = new MidiTimingLog();
  // the player's own touch (core_23 layer 3): none until the game knows the player and the System config record
  const touch: { rangeOf: (model: KeyboardModel) => VelocityRange | null } = { rangeOf: () => null };
  const virtual = appConfig.flags.virtualDevice;
  const inputs = createKeyboardInputs({
    virtual, parent: keyboardHost, keyTarget: window,
    // a real keyboard's delay (System config, core_01 slice d) comes off its keys here, before any rule sees them
    now: () => clock.fromDomTime(performance.now()), toSongTimeMs: (t) => midiKeyTime(clock.fromDomTime(t), virtual),
    loudness: (velocity, model) => loudnessOf(velocity, model, touch.rangeOf(model)),
    onRawMidi: (data, stampMs) => {
      if (midiLog.on) midiLog.midi(data[0] ?? 0, data[1] ?? 0, data[2] ?? 0, stampMs, performance.now(), clock.fromDomTime(stampMs));
    },
    // an acoustic piano (ft_Y_25): heard through the microphone into the game's own audio context, on its clock
    microphone: { open: (onSamples) => openBrowserMicrophone(system.context, onSamples), sampleRate: system.context.sampleRate },
  });
  const piano = new RoutedPiano(system.piano, new KeyboardPiano({ songNowMs: () => clock.nowMs() }), { waitForSound: options.waitForSound ?? false });
  void inputs.ready.then(() => {
    const follow = () => piano.attachKeyboard(inputs.keyboardOutput(), inputs.keyboardProfile());
    follow();
    inputs.onKeyboardChange(follow);
  });
  const audio = { ...system, piano, samples: system.piano };
  monitorKeyboard(inputs.keyboard, audio.piano, { monitorMidi: appConfig.flags.monitorMidi });
  return { audio, inputs, midiLog, touch, student };
}
