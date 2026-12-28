import type { GameAudio } from '../audio';
import { AUDITION } from '../../core/sound/audition';
import { AmbiencePlayer } from './ambience/AmbiencePlayer';
import { Audition } from './music/Audition';
import { MusicPlayer } from './music/MusicPlayer';
import { Musicians } from './music/Musicians';
import { sampleName } from './mapping';
import type { Tune } from '../../core/sound/music';
import { voiceFile, type Hum, type Playing, type SceneVoice, type VoiceInstrument } from '../../core/sound/sceneVoices';
import { Band } from './Band';
import { Metronome } from './Metronome';
import { SamplerPiano } from './SamplerPiano';
import { AudioSongClock } from './SongClock';
import { MS_PER_SECOND } from '../../core/chart';

export interface AudioInfo {
  state: AudioContextState;
  sampleRate: number;
  /** Time the browser adds before audio reaches the device driver, in ms. */
  baseLatencyMs: number;
  /** Extra time from the driver to the speakers, in ms (0 where the browser cannot tell). */
  outputLatencyMs: number;
}

export interface AudioSystem extends GameAudio {
  clock: AudioSongClock;
  piano: SamplerPiano;
  metronome: Metronome;
  ambience: AmbiencePlayer;
  music: MusicPlayer;
  band: Band;
  context: AudioContext;
  /** Browsers keep audio suspended until a user gesture: resume on the first click, tap or key press. */
  unlock(target: Window): void;
  info(): AudioInfo;
}

export interface CreateAudioOptions {
  /** Folder with the piano samples, ending in a slash. */
  baseUrl: string;
  /** Fetch no samples until `piano.load()` (ft_0_07.AC4). */
  deferLoad?: boolean;
  /** The fire's recorded loop for the place sounds (ft_1_40); without it the places play without their fire. */
  fireUrl?: string;
  /** The rain's recorded loop, as the fire's. */
  rainUrl?: string;
  /** The folder that holds the backing's `guitar/` and `bass/` (ft_1_81), ending in a slash; `/audio/` by default. */
  bandUrl?: string;
  /** The quiet music's tunes (ft_1_41), played on the piano's samples; none, no music. */
  tunes?: readonly Tune[];
  /** The voices the characters add to it (ft_1_41.AC6), their recordings in `harmonica/`, `harp/` and `nylon/` of the band's folder. */
  voices?: readonly SceneVoice[];
  /** Makes up the figures of those with tunes of their own (ft_1_82). */
  hum?: Hum;
  /** How much of its music a character plays for the student (ft_1_82 rule 25). */
  playingOf?: (character: string) => Playing | undefined;
}

/** Composition root for sound: one `AudioContext`, one song clock, a sampled piano and a metronome on a shared bus, and the place sounds. */
export function createAudio(options: CreateAudioOptions): AudioSystem {
  const context = new AudioContext({ latencyHint: 'interactive' });
  const bus = context.createDynamicsCompressor(); // keeps loud chords from clipping
  bus.connect(context.destination);

  const clock = new AudioSongClock(context);
  const piano = new SamplerPiano(context, { baseUrl: options.baseUrl, output: bus, deferLoad: options.deferLoad ?? false });
  const metronome = new Metronome(context, { output: bus });
  // the place sounds go straight to the speakers, past the piano's compressor, so they never press its notes down
  const fetchBytes = (url: string) => fetch(url).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(`${r.status} ${url}`))));
  const { fireUrl, rainUrl } = options;
  const ambience = new AmbiencePlayer(context, { ...(fireUrl ? { fireRecording: () => fetchBytes(fireUrl) } : {}), ...(rainUrl ? { rainRecording: () => fetchBytes(rainUrl) } : {}) });

  // the music fetches the piano's samples itself, the first time a tune is to play, so it plays whatever sound the piano has
  const bandUrl = options.bandUrl ?? '/audio/';
  const voiceSample = (instrument: VoiceInstrument, midi: number) => fetchBytes(`${bandUrl}${voiceFile(instrument, midi)}`);
  const music = new MusicPlayer(context, {
    tunes: options.tunes ?? [], sample: (midi) => fetchBytes(`${options.baseUrl}${sampleName(midi)}.mp3`),
    voices: options.voices ?? [], voiceSample, hum: options.hum, playingOf: options.playingOf,
  });
  const audition = new Audition(context, { tune: options.tunes?.find((tune) => tune.id === AUDITION.tune), voices: options.voices ?? [], hum: options.hum, piano: () => music.ready(), voiceSample });

  const band = new Band(context, { baseUrl: bandUrl, pianoUrl: options.baseUrl, output: bus });
  const musicians = new Musicians(context, band.all, voiceSample);

  const unlock = (target: Window): void => {
    const events = ['pointerdown', 'keydown', 'touchend'] as const;
    const resume = () => {
      if (context.state === 'running') return;
      void context.resume().then(() => {
        if (context.state === 'running') events.forEach((e) => target.removeEventListener(e, resume));
      }).catch(() => undefined); // a closed or failed context: the next tap tries again
    };
    events.forEach((e) => target.addEventListener(e, resume));
    resume();
  };

  const info = (): AudioInfo => ({
    state: context.state,
    sampleRate: context.sampleRate,
    baseLatencyMs: Math.round((context.baseLatency ?? 0) * MS_PER_SECOND * 10) / 10,
    outputLatencyMs: Math.round(((context as AudioContext & { outputLatency?: number }).outputLatency ?? 0) * MS_PER_SECOND * 10) / 10,
  });

  return { clock, piano, metronome, ambience, music, audition, band, musicians, context, unlock, info };
}
