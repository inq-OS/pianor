import { appConfig } from './appConfig';
import tunesJson from '../content/music/tunes.json';
import { tunesFileSchema } from './core/sound/music';
import { MS_PER_SECOND } from './core/chart';
import { RELEASES } from './core/judge/timing';
import type { Playing } from './core/sound/sceneVoices';
import type { HeardLine } from './core/voices';
import { SCENE_VOICES, shippedHum } from './game/humming';
import type { Nature } from './core/character/nature';
import { createAudio } from './io/audio/createAudio';
import { timeStop } from './io/audio/freeze';
import { openBrowserMicrophone } from './io/audio/mic/browserCapture';
import { monitorKeyboard } from './io/audio/monitor';
import { RoutedPiano } from './io/audio/RoutedPiano';
import { createKeyboardInputs } from './io/createInputs';
import { KeyboardBand } from './io/midi/KeyboardBand';
import { KeyboardPiano } from './io/midi/KeyboardPiano';
import { PianoSetupRecord } from './io/midi/PianoSetups';
import { MidiTimingLog } from './core/timing/midiLog';
import { midiKeyTime } from './core/transport/latency';
import { loudnessOf, type KeyboardModel, type VelocityRange } from './core/velocity/velocity';

/** How long the piano's samples wait for the browser to open MIDI, in ms: the keyboard may make them needless. */
const MIDI_WAIT_MS = 1500;

export interface SoundAndInputOptions {
  /** Load no piano samples until `audio.piano.setSound` gives this computer's sound (the game, from its admin settings). */
  waitForSound?: boolean;
}

/**
 * Composition root for sound and input, shared by the game and the dev pages: one audio system and one set of
 * keyboards (on-screen, computer and real or virtual MIDI), with the piano sounding for what is played. The piano plays
 * on the attached keyboard when this computer's sound is `keyboard` (ft_0_07.AC4) or it is
 * one the game knows to sound (`auto`, AC6), and the metronome's click with it (AC7), else on the browser's samples.
 */
export function createSoundAndInput(keyboardHost: HTMLElement, options: SoundAndInputOptions = {}) {
  // what the game tells the characters' music: the dials the admin turned for one (ft_1_50), the student's own tunes (ft_1_82.AC17) and how much of its music a character plays for them (rule 25); none until it has read them
  const cast: { natureOf: (character: string) => Nature | undefined; tunes: (character: string) => readonly HeardLine[]; playing: (character: string) => Playing | undefined } = { natureOf: () => undefined, tunes: () => [], playing: () => undefined };
  const system = createAudio({ baseUrl: `${import.meta.env.BASE_URL}audio/salamander/`, deferLoad: true, bandUrl: `${import.meta.env.BASE_URL}audio/`, fireUrl: `${import.meta.env.BASE_URL}audio/ambience/fireplace.mp3`, rainUrl: `${import.meta.env.BASE_URL}audio/ambience/rain.mp3`, tunes: tunesFileSchema.parse(tunesJson).tunes, voices: SCENE_VOICES, hum: shippedHum((character) => cast.natureOf(character), (character) => cast.tunes(character)), playingOf: (character) => cast.playing(character) });
  system.unlock(window);
  const { clock } = system;
  // the MIDI timing log (ft_Y_27): off until the game reads the admin setting; off, a message costs one test
  const midiLog = new MidiTimingLog();
  // the player's own touch (core_23 layer 3): none until the game knows the player and the System config record
  const touch: { rangeOf: (model: KeyboardModel) => VelocityRange | null } = { rangeOf: () => null };
  const virtual = appConfig.flags.virtualDevice;
  // the pianos set up on this computer (ft_1_89): none until the game has read them
  const pianos = new PianoSetupRecord();
  const inputs = createKeyboardInputs({
    pianos, virtual, parent: keyboardHost, keyTarget: window,
    // a real keyboard's delay (System config, core_01 slice d) comes off its keys here, before any rule sees them
    now: () => clock.fromDomTime(performance.now()), toSongTimeMs: (t) => midiKeyTime(clock.fromDomTime(t), virtual),
    loudness: (velocity, model) => loudnessOf(velocity, model, touch.rangeOf(model)),
    onRawMidi: (data, stampMs) => {
      if (midiLog.on) midiLog.midi(data[0] ?? 0, data[1] ?? 0, data[2] ?? 0, stampMs, performance.now(), clock.fromDomTime(stampMs));
    },
    // an acoustic piano (ft_Y_25): heard through the microphone into the game's own audio context, on its clock
    microphone: { open: (onSamples) => openBrowserMicrophone(system.context, onSamples), sampleRate: system.context.sampleRate,
      speakersLateMs: () => ((system.context.baseLatency || 0) + (system.context.outputLatency || 0)) * MS_PER_SECOND },
  });
  // in Tempo mode: its keys come later than a keyboard's and tell no release, and it knows its own delay by the clicks (ft_Y_25 rules 4, 5 and 7)
  const { microphone } = inputs;
  if (microphone) {
    clock.heardUntilMs = () => microphone.heardUntilMs();
    system.metronome.clicked = (atMs, hz) => microphone.clicked(atMs, hz);
    microphone.onState((state) => { RELEASES.told = state !== 'on'; });
  }
  const toDomTime = (songMs: number) => clock.toDomTime(songMs);
  const piano = new RoutedPiano(system.piano, new KeyboardPiano({ toDomTime }), { waitForSound: options.waitForSound ?? false });
  system.metronome.keyboardClick = (accent, atMs, share, group) => piano.click(accent, atMs, share, group);
  const band = system.band.keyboard = new KeyboardBand({ toDomTime }, () => piano.playsOnKeyboard);
  piano.leavesKeyboard = () => band.silence();
  const waited = setTimeout(() => piano.stopWaiting(), MIDI_WAIT_MS);
  void inputs.ready.then(() => {
    clearTimeout(waited);
    // the virtual keyboard makes no sound of its own, so nothing goes to it by itself: only when the admin page says `keyboard`
    const follow = () => {
      const [output, profile] = [inputs.keyboardOutput(), inputs.keyboardProfile()];
      piano.attachKeyboard(output, virtual ? { ...profile, autoSound: false } : profile);
      band.attach(output, profile);
    };
    follow();
    inputs.onKeyboardChange(follow);
  });
  const audio = { ...system, piano, samples: system.piano };
  monitorKeyboard(inputs.keyboard, audio.piano, { monitorMidi: appConfig.flags.monitorMidi });
  return { audio, inputs, midiLog, touch, cast, pianos, time: timeStop(system.context) };
}
