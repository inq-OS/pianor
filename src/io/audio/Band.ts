import type { Guitar } from '../../core/backing/track';
import { voiceFile } from '../../core/sound/sceneVoices';
import type { BandOnKeyboard, BandSound, HornNote, HornSound } from '../audio';
import type { KeyboardBand } from '../midi/KeyboardBand';
import { mulberry32 } from '../../core/random';
import { MS_PER_SECOND } from '../../core/chart';
import { ScenePlayers } from './music/ScenePlayers';
import { Taps } from './Taps';
import { SamplerPiano, type Recordings, type SamplerOptions } from './SamplerPiano';

/** The archtop's recorded notes, heard through its pickup (`public/audio/jazz`) and before a microphone (`public/audio/acoustic`), from its lowest string to the top of the chord shapes. */
export const ARCHTOP_MIDIS: readonly number[] = [40, 42, 45, 48, 51, 54, 57, 60, 63, 66, 69];
/** The strokes each was recorded with, and the hardest velocity each is played at. `AX-3 provisional:` */
const ARCHTOP_STROKES = [{ name: 'soft', to: 52 }, { name: 'mid', to: 85 }, { name: 'hard', to: 127 }] as const;
/** The loudness of a string being stopped beside its note. `AX-3 provisional:` */
const STOP_GAIN = 0.5;
export const ARCHTOP: Recordings = {
  midis: ARCHTOP_MIDIS,
  names: (midi, stroke) => [1, 2, 3].map((take) => `${midi}-${ARCHTOP_STROKES[stroke]!.name}-${take}`),
  strokes: ARCHTOP_STROKES.map((stroke) => stroke.to),
  stopped: { names: (midi) => [1, 2].map((take) => `${midi}-stop-${take}`), gain: STOP_GAIN },
};
/** The nylon guitar's (`public/audio/nylon`): nearly every half step, each played once, so a note struck again borrows its neighbour's. */
export const NYLON: Recordings = {
  midis: [38, 39, 40, 41, 43, 45, 47, 48, 50, 52, 53, 54, 55, 56, 57, 58, 59, 60, 61, 62, 63, 64, 65, 66, 67, 69, 70, 71, 72, 73, 74, 75, 76, 77],
  names: (midi) => [`${midi}`],
  neighbours: 2,
};
/** Recorded at one loudness, a nylon string struck softly is made duller: the frequency left to it at velocity 40, and by how many steps of velocity it doubles. `AX-3 provisional:` */
const nylonTone = (velocity: number): number => 1200 * 2 ** ((velocity - 40) / 17);
/** The bass's (`public/audio/bass`): one every minor third, two takes of each. */
export const BASS_MIDIS: readonly number[] = [27, 30, 33, 36, 39, 42, 45, 48];
const twoTakes = (midi: number) => [`${midi}-1`, `${midi}-2`];
/** Three of them were played this many cents flat (measured over the first second and more, three partials, both takes); the others are within 5. */
export const BASS: Recordings = { midis: BASS_MIDIS, names: twoTakes, offCents: { 27: -17, 36: -8, 45: -9 } };
/** How loud each plays beside the student's piano at the same velocity. `AX-3 provisional:` */
const VOLUME = { guitar: 0.95, piano: 0.43, bass: 0.9 } as const;
/** Where they stand, from -1 (left) to 1 (right): guitar and bass apart, the student's own piano in the middle. `AX-3 provisional:` */
const PLACE = { guitar: -0.35, bass: 0.12, sax: 0.3, taps: -0.1 } as const;
/** A sound placed between two speakers is shared out between them: this makes it as loud as it was from both. */
const PLACED_GAIN = Math.SQRT2;
/** A new loudness is glided to, so it does not click. */
const VOLUME_GLIDE_S = 0.03;
/** The guitar's strings stop as fast as a hand lifts off them. */
const HAND_LIFT_S = 0.035;
/**
 * A small wooden room round the guitar and the bass: the walls nearest answer one by one (ms, loudness), then a short dull
 * tail (its loudness, how it fades in seconds, and from when to when it comes in), and how much of each instrument is heard
 * from it. Without the first answers a room is only noise behind the notes. `AX-3 provisional:`
 */
const ROOM = {
  walls: [[7, 0.5], [11, 0.42], [17, 0.36], [23, 0.3], [31, 0.25], [41, 0.2]], wallsApartMs: 3,
  tail: 0.55, decayS: 0.13, tailInS: [0.02, 0.05], lengthS: 0.55,
  guitar: 0.65, bass: 0.08, sax: 0.5, taps: 0.6,
} as const;

/** The room's answer to one tap, a little different on each side. */
function room(context: AudioContext): AudioBuffer {
  const rate = context.sampleRate;
  const buffer = context.createBuffer(2, Math.ceil(rate * ROOM.lengthS), rate);
  const rng = mulberry32(1);
  const [from, full] = ROOM.tailInS;
  for (let side = 0; side < 2; side++) {
    const data = buffer.getChannelData(side);
    let dull = 0;
    let boom = 0;
    let power = 0;
    for (let i = 0; i < data.length; i++) {
      const s = i / rate;
      dull += 0.25 * (rng() * 2 - 1 - dull);
      boom += 0.025 * (dull - boom);
      data[i] = (dull - boom) * Math.exp(-s / ROOM.decayS) * Math.min(1, Math.max(0, (s - from) / (full - from)));
      power += data[i]! ** 2;
    }
    for (let i = 0; i < data.length; i++) data[i]! *= ROOM.tail / Math.sqrt(power);
    for (const [ms, loudness] of ROOM.walls) data[Math.floor(((ms + rng() * ROOM.wallsApartMs) * rate) / MS_PER_SECOND)]! += rng() < 0.5 ? -loudness : loudness;
  }
  return buffer;
}

/** Seconds the saxophone takes to fall silent when the band stops. */
const SAX_STOP_S = 0.04;
/** The border guard's tenor saxophone, played as the voices of the scenes are (`ScenePlayers`) but standing in the band's room. */
class Sax implements HornSound {
  private readonly players: ScenePlayers;

  constructor(context: AudioContext, output: AudioNode, baseUrl: string, fetchFn: typeof fetch) {
    const bytes = (url: string) => fetchFn(url).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(`${r.status} ${url}`))));
    this.players = new ScenePlayers(context, output, (instrument, midi) => bytes(`${baseUrl}${voiceFile(instrument, midi)}`), mulberry32(2), null);
  }

  get playable(): boolean {
    return this.players.has('saxophone');
  }

  load(): Promise<void> {
    return this.players.load('saxophone');
  }

  blow({ midi, velocity, atMs, endMs, from, intoMs, scoop }: HornNote): void {
    const at = atMs / MS_PER_SECOND;
    this.players.blow('saxophone', { midi, at, length: endMs / MS_PER_SECOND - at, level: velocity / 127, slur: from !== undefined, slide: scoop },
      from === undefined ? undefined : { midi: from }, intoMs === undefined ? undefined : { at: intoMs / MS_PER_SECOND });
  }

  allNotesOff(): void {
    this.players.stop(SAX_STOP_S);
  }
}

/** The backing's instruments (ft_1_81), on the piano's own sampler; nothing is fetched before the first `load`. */
export class Band implements BandSound {
  readonly guitars: Readonly<Record<Guitar, SamplerPiano>>;
  readonly piano: SamplerPiano;
  readonly bass: SamplerPiano;
  readonly sax: HornSound;
  readonly taps: Taps;
  /** The same band on the attached keyboard, once there is one to ask (`compose.ts`). */
  keyboard: KeyboardBand | null = null;
  /** All of them pass here, and the musicians of the student's own band: how loud the student set the band. */
  readonly all: GainNode;
  private readonly context: AudioContext;

  constructor(context: AudioContext, options: { baseUrl: string; pianoUrl: string; output: AudioNode; fetchFn?: typeof fetch }) {
    this.all = context.createGain();
    this.all.connect(options.output);
    this.context = context;
    const player = (own: Omit<SamplerOptions, 'output' | 'deferLoad' | 'fetchFn'>, volume: number, output: AudioNode = this.all) => {
      const sampler = new SamplerPiano(context, { ...own, output, deferLoad: true, ...(options.fetchFn ? { fetchFn: options.fetchFn } : {}) });
      sampler.setVolume(volume);
      return sampler;
    };
    const hall = context.createConvolver();
    hall.normalize = false;
    hall.buffer = room(context);
    hall.connect(this.all);
    /** A place in the room: heard straight from there, and a share of it from the walls. */
    const placed = (at: keyof typeof PLACE): AudioNode => {
      const pan = context.createStereoPanner();
      pan.pan.value = PLACE[at];
      const straight = context.createGain();
      straight.gain.value = PLACED_GAIN;
      const wet = context.createGain();
      wet.gain.value = ROOM[at] * PLACED_GAIN;
      pan.connect(straight);
      straight.connect(this.all);
      pan.connect(wet);
      wet.connect(hall);
      return pan;
    };
    const strings = placed('guitar');
    const guitar = (folder: Guitar, own: Pick<SamplerOptions, 'recordings' | 'toneHz'>) =>
      player({ baseUrl: `${options.baseUrl}${folder}/`, releaseSeconds: HAND_LIFT_S, ...own }, VOLUME.guitar, strings);
    this.guitars = {
      nylon: guitar('nylon', { recordings: NYLON, toneHz: nylonTone }),
      jazz: guitar('jazz', { recordings: ARCHTOP }),
      acoustic: guitar('acoustic', { recordings: ARCHTOP }),
    };
    this.bass = player({ baseUrl: `${options.baseUrl}bass/`, recordings: BASS }, VOLUME.bass, placed('bass'));
    const fetchFn = options.fetchFn ?? ((...args: Parameters<typeof fetch>) => fetch(...args));
    this.sax = new Sax(context, placed('sax'), options.baseUrl, fetchFn);
    this.taps = new Taps(context, placed('taps'), `${options.baseUrl}taps/`, fetchFn);
    // the light sound: the student's own piano holds the full one already
    this.piano = player({ baseUrl: options.pianoUrl, sound: 'light' }, VOLUME.piano);
  }

  get onKeyboard(): BandOnKeyboard | null {
    return this.keyboard?.players ?? null;
  }

  setVolume(volume: number): void {
    this.keyboard?.setVolume(volume);
    this.all.gain.setTargetAtTime(volume, this.context.currentTime, VOLUME_GLIDE_S);
  }

  async load(guitar: Guitar): Promise<void> {
    await Promise.all([this.guitars[guitar], this.piano, this.bass].map((player) => player.load()));
  }
}
