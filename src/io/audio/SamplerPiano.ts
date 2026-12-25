import type { BandInstrument } from '../audio';
import type { PianoSoundKind } from '../../core/sound/pianoSound';
import { lightBuffer } from './lightSample';
import { SAMPLE_MIDIS, pianoTrim, playbackRate, sampleName, velocityToGain } from './mapping';
import { promptStart } from './promptStart';
import { MS_PER_SECOND } from '../../core/chart';

/** The recordings of an instrument: which notes there are of it, and their files' names without `.mp3`. */
export interface Recordings {
  readonly midis: readonly number[];
  /** One file for each take of a note: struck again, it takes its next, so a strum repeated does not sound like one sound copied. */
  names(midi: number, stroke: number): readonly string[];
  /** Struck again, a note goes round this many of the recorded notes nearest to it, where there are not takes enough. One when not given. */
  readonly neighbours?: number;
  /** The hardest velocity each stroke was recorded for, softest first: a hard stroke has another sound, not only more of it. One stroke when not given. */
  strokes?: readonly number[];
  /** The gain that evens a recorded note with its neighbours; 1 when not given. */
  trim?(midi: number): number;
  /** How far off its pitch a note was recorded, in cents (under it is negative): played that much the other way. In tune when not given. */
  readonly offCents?: Readonly<Record<number, number>>;
  /** The sound of a string being stopped, heard as a note ends, and its loudness beside the note's. */
  stopped?: { names(midi: number): readonly string[]; readonly gain: number };
}

export interface SamplerOptions {
  /** Folder with the sample MP3s, ending in a slash, e.g. "/audio/salamander/". */
  baseUrl: string;
  fetchFn?: typeof fetch;
  /** The grand piano's by default; another instrument plays the same way (ft_1_81). */
  recordings?: Recordings;
  /** Simultaneous voices; the oldest is released when more are needed. */
  maxVoices?: number;
  /** Where the piano is connected. Defaults to the context destination. */
  output?: AudioNode;
  /** How dull a note is at a velocity, as the frequency a lowpass leaves it, in Hz, for an instrument recorded at one loudness. None when not given. */
  toneHz?: (velocity: number) => number;
  /** Release time constant in seconds: how fast the damper silences a released note. */
  releaseSeconds?: number;
  /** The full recordings, or the light ones (short and mono, `lightSample.ts`). Full when not given; `keyboard` is full too. */
  sound?: PianoSoundKind;
  /** Fetch nothing until `load()` is called (ft_0_07.AC4: no samples while the EZ-220 plays the game's notes). */
  deferLoad?: boolean;
}

const PIANO: Recordings = { midis: SAMPLE_MIDIS, names: (midi) => [sampleName(midi)], trim: pianoTrim };

/** What is kept of one recorded note: the takes of each stroke, and those of its string being stopped. */
interface Recorded<T> {
  readonly strokes: readonly (readonly T[])[];
  readonly stopped: readonly T[];
}

async function eachTake<T, U>(from: Recorded<T>, make: (take: T) => Promise<U>): Promise<Recorded<U>> {
  const all = (takes: readonly T[]) => Promise.all(takes.map(make));
  const [strokes, stopped] = await Promise.all([Promise.all(from.strokes.map(all)), all(from.stopped)]);
  return { strokes, stopped };
}

/** How many times `midi` came before, counting this one from now on. */
function nextTurn(turns: Map<number, number>, midi: number): number {
  const turn = turns.get(midi) ?? 0;
  turns.set(midi, turn + 1);
  return turn;
}

/** A recording ready to play, and where in it the sound begins, in seconds (`promptStart.ts`). */
interface Sample {
  buffer: AudioBuffer;
  startS: number;
}

interface Voice {
  midi: number;
  source: AudioBufferSourceNode;
  gain: GainNode;
  /** How loud it was struck. */
  velocity: number;
  released: boolean;
  /** When it begins, in the context's seconds: it may be set ahead. */
  startsAt: number;
  /** When its release begins: it may be set ahead. */
  endsAt: number;
}

const QUICK_RELEASE_S = 0.03;
/** A lowpass with no peak of its own. */
const TONE_Q = 0.4;

/**
 * A sampled grand piano: 21 recordings pitch-shifted to every key (at most 1.5 semitones), velocity as gain,
 * a damper release on note-off, voice limits and clean retriggering. Notes are placed on the audio clock,
 * so they can start at an exact song time.
 */
export class SamplerPiano implements BandInstrument {
  loaded = false;
  failed = 0;
  /** Resolves once the samples are loaded; with `deferLoad`, only after `load()` was called. */
  readonly ready: Promise<void>;
  private loading: Promise<void> | null = null;
  private fetched = false;
  private readonly loaded$: () => void;

  private samples = new Map<number, Recorded<Sample>>();
  /** How many times each recorded note has been struck, to go round its takes. */
  private readonly struck = new Map<number, number>();
  /** The same for the sound of its string being stopped. */
  private readonly hushed = new Map<number, number>();
  /** How many times each note has been asked for, to go round the recorded notes near it. */
  private readonly asked = new Map<number, number>();
  /** Each sample's file as fetched, kept (about 1.4 MB in all) so the other sound can be unpacked without fetching again. */
  private readonly encoded = new Map<number, Recorded<ArrayBuffer>>();
  private readonly recordings: Recordings;
  private kind: PianoSoundKind;
  /** The latest switch: an older one that finishes after it does not replace its samples. */
  private switching = 0;
  private readonly master: GainNode;
  private voices: Voice[] = [];
  private readonly maxVoices: number;
  private readonly releaseSeconds: number;

  constructor(private readonly context: AudioContext, private readonly options: SamplerOptions) {
    this.maxVoices = options.maxVoices ?? 32;
    this.releaseSeconds = options.releaseSeconds ?? 0.12;
    this.recordings = options.recordings ?? PIANO;
    this.kind = options.sound ?? 'full';
    this.master = context.createGain();
    this.master.connect(options.output ?? context.destination);
    let done = () => undefined as void;
    this.ready = new Promise<void>((resolve) => { done = resolve; });
    this.loaded$ = done;
    if (!options.deferLoad) void this.load();
  }

  get playable(): boolean {
    return this.fetched && this.samples.size > 0;
  }

  /** True once fetching has started. */
  get loadStarted(): boolean {
    return this.loading !== null;
  }

  /** Fetches and unpacks the samples; a second call waits for the first. Never rejects. */
  load(): Promise<void> {
    this.loading ??= this.fetchAll().then(this.loaded$);
    return this.loading;
  }

  noteOn(midi: number, velocity: number, atMs?: number): void {
    const sampleMidi = this.pickSample(midi, nextTurn(this.asked, midi));
    if (sampleMidi === null) return; // nothing loaded yet: stay silent rather than fail
    const when = this.when(atMs);

    for (const voice of this.voices) if (voice.midi === midi && !voice.released) this.release(voice, when, QUICK_RELEASE_S);
    while (this.voices.filter((v) => !v.released).length >= this.maxVoices) {
      this.release(this.voices.find((v) => !v.released)!, when, QUICK_RELEASE_S);
    }

    const strokes = this.samples.get(sampleMidi)!.strokes;
    const hardest = this.recordings.strokes ?? [];
    const stroke = hardest.findIndex((v) => velocity <= v);
    const takes = strokes[stroke < 0 ? strokes.length - 1 : stroke]!;
    const voice = this.start(midi, sampleMidi, takes[nextTurn(this.struck, sampleMidi) % takes.length]!, velocityToGain(velocity), when, this.options.toneHz?.(velocity));
    this.voices.push({ ...voice, velocity, released: false, endsAt: Infinity });
  }

  /** A recording begun at `when`; its voice ends by itself when the recording does. */
  private start(midi: number, sampleMidi: number, sample: Sample, loudness: number, when: number, toneHz?: number): Pick<Voice, 'midi' | 'source' | 'gain' | 'startsAt'> {
    const source = this.context.createBufferSource();
    source.buffer = sample.buffer;
    source.playbackRate.value = playbackRate(midi, sampleMidi + (this.recordings.offCents?.[sampleMidi] ?? 0) / 100);
    const gain = this.context.createGain();
    gain.gain.setValueAtTime(loudness * (this.recordings.trim?.(sampleMidi) ?? 1), when);
    source.connect(gain);
    const tone = toneHz === undefined ? null : this.context.createBiquadFilter();
    if (tone) {
      tone.type = 'lowpass';
      tone.Q.value = TONE_Q;
      tone.frequency.value = Math.min(toneHz!, this.context.sampleRate / 2);
      gain.connect(tone);
      tone.connect(this.master);
    } else gain.connect(this.master);
    source.onended = () => {
      source.disconnect();
      gain.disconnect();
      tone?.disconnect();
      this.voices = this.voices.filter((v) => v.source !== source);
    };
    source.start(when, sample.startS);
    return { midi, source, gain, startsAt: when };
  }

  noteOff(midi: number, atMs?: number): void {
    const when = this.when(atMs);
    for (const voice of this.voices.filter((v) => v.midi === midi && !v.released)) {
      this.release(voice, when, this.releaseSeconds);
      this.stopString(voice, when);
    }
  }

  /** The hand on the string, where the instrument was recorded with it. */
  private stopString(voice: Voice, when: number): void {
    const { stopped } = this.recordings;
    const sampleMidi = this.pickSample(voice.midi);
    if (!stopped || sampleMidi === null) return;
    const takes = this.samples.get(sampleMidi)!.stopped;
    const sound = this.start(voice.midi, sampleMidi, takes[nextTurn(this.hushed, sampleMidi) % takes.length]!, velocityToGain(voice.velocity) * stopped.gain, when);
    this.voices.push({ ...sound, velocity: voice.velocity, released: true, endsAt: when });
  }

  allNotesOff(keep?: number): void {
    const when = this.context.currentTime;
    for (const voice of this.voices) {
      // one let go already is fading; the game's own notes have their end set ahead
      if ((voice.released && voice.endsAt <= when) || (!voice.released && voice.midi === keep)) continue;
      if (voice.startsAt > when) {
        voice.source.stop(when); // never begins
        voice.released = true;
        voice.endsAt = when;
        continue;
      }
      voice.gain.gain.cancelScheduledValues(when);
      this.release(voice, when, 0.05);
    }
  }

  /** The sound the piano plays now (`full` or `light`). */
  get sound(): PianoSoundKind {
    return this.kind;
  }

  /**
   * Switches to the full or the light samples (ft_0_07.AC3): unpacks the kept files again and drops the other set. Notes
   * already sounding finish on the samples they started with; new notes take the new ones once they are ready.
   */
  async setSound(sound: PianoSoundKind): Promise<void> {
    if (sound === this.kind) return;
    const same = (sound === 'light') === (this.kind === 'light'); // `keyboard` falls back on the full samples
    this.kind = sound;
    if (same) return; // the samples are those already (or will be, from a switch still unpacking)
    const switching = ++this.switching;
    if (!this.loading) return; // not loaded yet: they load as this sound
    await this.loading;
    const next = new Map<number, Recorded<Sample>>();
    await Promise.all([...this.encoded].map(async ([midi, bytes]) => {
      try {
        next.set(midi, await eachTake(bytes, (take) => this.unpack(take)));
      } catch {
        // a file that unpacked once and not now: keep what it had
        const old = this.samples.get(midi);
        if (old) next.set(midi, old);
      }
    }));
    if (switching === this.switching) this.samples = next;
  }

  /** A kept file unpacked as the current sound. The browser takes the bytes it unpacks, so it gets a copy. */
  private async unpack(bytes: ArrayBuffer): Promise<Sample> {
    const decoded = await this.context.decodeAudioData(bytes.slice(0));
    const buffer = this.kind === 'light' ? lightBuffer(this.context, decoded) : decoded;
    const channels = Array.from({ length: buffer.numberOfChannels }, (_, c) => buffer.getChannelData(c));
    return { buffer, startS: promptStart(channels, buffer.sampleRate) };
  }

  setVolume(volume: number): void {
    this.master.gain.value = Math.min(1, Math.max(0, volume));
  }

  /** Voices currently sounding or releasing, for tests and the audio demo. */
  get voiceCount(): number {
    return this.voices.length;
  }

  private when(atMs: number | undefined): number {
    return Math.max(this.context.currentTime, atMs === undefined ? 0 : atMs / MS_PER_SECOND);
  }

  private release(voice: Voice, when: number, timeConstant: number): void {
    voice.released = true;
    voice.endsAt = when;
    voice.gain.gain.setTargetAtTime(0, when, timeConstant);
    voice.source.stop(when + timeConstant * 8);
  }

  /** The nearest loaded sample, so a missing file only means a slightly bigger pitch shift; by `turn`, one of the `neighbours` nearest. */
  private pickSample(midi: number, turn = 0): number | null {
    const near = [...this.samples.keys()].sort((a, b) => Math.abs(midi - a) - Math.abs(midi - b) || a - b).slice(0, this.recordings.neighbours ?? 1);
    return near[turn % near.length] ?? null;
  }

  private async fetchAll(): Promise<void> {
    const fetchFn = this.options.fetchFn ?? ((input: RequestInfo | URL) => fetch(input));
    const { midis, names, strokes, stopped } = this.recordings;
    await Promise.all(
      midis.map(async (midi) => {
        try {
          const files = { strokes: (strokes ?? [Infinity]).map((_, stroke) => names(midi, stroke)), stopped: stopped?.names(midi) ?? [] };
          const bytes = await eachTake(files, async (name) => {
            const response = await fetchFn(`${this.options.baseUrl}${name}.mp3`);
            if (!response.ok) throw new Error(`HTTP ${response.status}`);
            return response.arrayBuffer();
          });
          this.encoded.set(midi, bytes); // `unpack` copies
          this.samples.set(midi, await eachTake(bytes, (take) => this.unpack(take)));
        } catch {
          this.failed++;
        }
      }),
    );
    this.loaded = this.failed === 0;
    this.fetched = true;
  }
}
