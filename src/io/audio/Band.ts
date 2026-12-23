import type { BandSound, PianoSound } from '../audio';
import { mulberry32 } from '../../core/random';
import { velocityToGain } from './mapping';
import { SamplerPiano, type SamplerOptions } from './SamplerPiano';

/** The recorded notes of the two instruments (`public/audio/guitar`, `public/audio/bass`): one every minor third, two takes of each, named by MIDI number and take. */
export const GUITAR_MIDIS: readonly number[] = [48, 51, 54, 57, 60, 63, 66, 69, 72];
export const BASS_MIDIS: readonly number[] = [27, 30, 33, 36, 39, 42, 45, 48];
const twoTakes = (midi: number) => [`${midi}-1`, `${midi}-2`];
/** How loud each plays beside the student's piano at the same velocity. `AX-3 provisional:` */
const VOLUME = { guitar: 0.8, piano: 0.6, bass: 0.9 } as const;
/** Where the two stand, from -1 (left) to 1 (right): guitar and bass apart, the student's own piano in the middle. `AX-3 provisional:` */
const PLACE = { guitar: -0.35, bass: 0.12 } as const;
/** A sound placed between two speakers is shared out between them: this makes it as loud as it was from both. */
const PLACED_GAIN = Math.SQRT2;
/** The guitar's strings stop as fast as a hand lifts off them. */
const HAND_LIFT_S = 0.05;
/** How bright the guitar is, softest to hardest stroke, in Hz: an archtop played with the hand's weight, not a wire. */
const GUITAR_TONE = { soft: 840, hard: 5400 } as const;
/** A small room round the guitar and the bass: how long it rings, in seconds, and how much of each is heard from it. */
const ROOM = { decayS: 0.35, guitar: 0.22, bass: 0.08 } as const;

/** The sound of a small room: decaying, dulled noise, a little different on each side, at the loudness of what goes in. */
function room(context: AudioContext): AudioBuffer {
  const rate = context.sampleRate;
  const buffer = context.createBuffer(2, Math.ceil(rate * ROOM.decayS * 3), rate);
  const rng = mulberry32(1);
  for (let side = 0; side < 2; side++) {
    const data = buffer.getChannelData(side);
    let low = 0;
    let power = 0;
    for (let i = 0; i < data.length; i++) {
      low = 0.75 * low + 0.25 * (rng() * 2 - 1);
      data[i] = low * Math.exp(-i / (rate * ROOM.decayS)) * Math.min(1, i / (rate * 0.012));
      power += data[i]! ** 2;
    }
    for (let i = 0; i < data.length; i++) data[i]! /= Math.sqrt(power);
  }
  return buffer;
}

/** The backing's instruments (ft_1_81), on the piano's own sampler; nothing is fetched before the first `load`. */
export class Band implements BandSound {
  readonly guitar: PianoSound;
  readonly piano: PianoSound;
  readonly bass: PianoSound;
  private readonly players: readonly SamplerPiano[];

  constructor(context: AudioContext, options: { baseUrl: string; pianoUrl: string; output: AudioNode; fetchFn?: typeof fetch }) {
    const player = (own: Omit<SamplerOptions, 'output' | 'deferLoad' | 'fetchFn'>, volume: number, output = options.output) => {
      const sampler = new SamplerPiano(context, { ...own, output, deferLoad: true, ...(options.fetchFn ? { fetchFn: options.fetchFn } : {}) });
      sampler.setVolume(volume);
      return sampler;
    };
    const hall = context.createConvolver();
    hall.normalize = false;
    hall.buffer = room(context);
    hall.connect(options.output);
    /** A place in the room: heard straight from there, and a share of it from the walls. */
    const placed = (at: keyof typeof PLACE): AudioNode => {
      const pan = context.createStereoPanner();
      pan.pan.value = PLACE[at];
      const straight = context.createGain();
      straight.gain.value = PLACED_GAIN;
      const wet = context.createGain();
      wet.gain.value = ROOM[at] * PLACED_GAIN;
      pan.connect(straight);
      straight.connect(options.output);
      pan.connect(wet);
      wet.connect(hall);
      return pan;
    };
    const guitar = player({ baseUrl: `${options.baseUrl}guitar/`, recordings: { midis: GUITAR_MIDIS, names: twoTakes }, releaseSeconds: HAND_LIFT_S, toneHz: (velocity) => GUITAR_TONE.soft + (GUITAR_TONE.hard - GUITAR_TONE.soft) * velocityToGain(velocity) }, VOLUME.guitar, placed('guitar'));
    const bass = player({ baseUrl: `${options.baseUrl}bass/`, recordings: { midis: BASS_MIDIS, names: twoTakes } }, VOLUME.bass, placed('bass'));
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
