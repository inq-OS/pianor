import type { BandSound, PianoSound } from '../audio';
import { SamplerPiano, type SamplerOptions } from './SamplerPiano';

/** The recorded notes of the two instruments (`public/audio/guitar`, `public/audio/bass`): one every minor third, two takes of each, named by MIDI number and take. */
export const GUITAR_MIDIS: readonly number[] = [48, 51, 54, 57, 60, 63, 66, 69, 72];
export const BASS_MIDIS: readonly number[] = [27, 30, 33, 36, 39, 42, 45, 48];
const twoTakes = (midi: number) => [`${midi}-1`, `${midi}-2`];
/** How loud each plays beside the student's piano at the same velocity. `AX-3 provisional:` */
const VOLUME = { guitar: 0.8, piano: 0.6, bass: 0.9 } as const;

/** The backing's instruments (ft_1_81), on the piano's own sampler; nothing is fetched before the first `load`. */
export class Band implements BandSound {
  readonly guitar: PianoSound;
  readonly piano: PianoSound;
  readonly bass: PianoSound;
  private readonly players: readonly SamplerPiano[];

  constructor(context: AudioContext, options: { baseUrl: string; pianoUrl: string; output: AudioNode; fetchFn?: typeof fetch }) {
    const player = (own: Pick<SamplerOptions, 'baseUrl' | 'recordings' | 'sound'>, volume: number) => {
      const sampler = new SamplerPiano(context, { ...own, output: options.output, deferLoad: true, ...(options.fetchFn ? { fetchFn: options.fetchFn } : {}) });
      sampler.setVolume(volume);
      return sampler;
    };
    const guitar = player({ baseUrl: `${options.baseUrl}guitar/`, recordings: { midis: GUITAR_MIDIS, names: twoTakes } }, VOLUME.guitar);
    const bass = player({ baseUrl: `${options.baseUrl}bass/`, recordings: { midis: BASS_MIDIS, names: twoTakes } }, VOLUME.bass);
    // the light sound: the student's own piano holds the full one already
    const piano = player({ baseUrl: options.pianoUrl, sound: 'light' }, VOLUME.piano);
    this.guitar = guitar;
    this.piano = piano;
    this.bass = bass;
    this.players = [guitar, piano, bass];
  }

  async load(): Promise<void> {
    await Promise.all(this.players.map((p) => p.load()));
  }
}
