/**
 * Plays the quiet sounds of a place (ft_1_40) on Web Audio: wind, waves and gulls made from the samples of `sounds.ts`,
 * and the fire and the rain each from one recorded loop (`public/audio/ambience/`, CC0), timed by `plan.ts` a little ahead of the audio
 * clock. A change of place fades one set out and the next in.
 */
import { SILENCE, type AmbienceSet } from '../../../core/sound/ambience';
import type { AmbienceSound } from '../../audio';
import type { BirdNote } from '../../../core/sound/kiurSong';
import { BIRD_RATE, birdSong, gullCall, noise, type Rng } from './sounds';
import { GULL_CALLS, plan, startPlan, type AmbienceEvent, type PlanState } from './plan';

/** How the parts sit in the mix at full level, under the piano. AX-3 provisional: tuned by ear on the previews. */
const MIX = { wind: 0.45, windIndoors: 0.3, surf: 0.6, foam: 0.1, gull: 0.18, bird: 0.07 } as const;
/** The recorded fire at full level: the stove (the room's only sound) and the knoll's old embers, quieter and further off. */
const FIRE = { stove: 2.6, embers: 1 } as const;
/** The stove's glass door and the embers' distance: the top of the recording softened. */
const FIRE_TOP_HZ = { stove: 5000, embers: 3500 } as const;
/** The recorded rain at full level: falling in the open, and on the roof over one's head, where only its low half comes through. */
const RAIN = { open: { level: 0.4, topHz: 7000 }, roof: { level: 0.75, topHz: 1500 } } as const;
/** The loudness of all place sounds at the player's loudest step. */
const MASTER = 1;
/** Seconds a change of place takes to fade over, and a change of loudness. */
const CROSSFADE_S = 2;
const LEVEL_S = 0.4;
/** How far ahead of the audio clock events are placed, and how often the plan is topped up (live play). */
const AHEAD_S = 1.5;
const TOP_UP_MS = 500;

/** The samples, each kind made the first time a set needs it and then shared by every set. */
class Samples {
  private readonly made = new Map<string, AudioBuffer | AudioBuffer[]>();

  constructor(private readonly context: BaseAudioContext, private readonly rng: Rng) {}

  private one(key: string, make: () => Float32Array): AudioBuffer {
    let b = this.made.get(key) as AudioBuffer | undefined;
    if (!b) this.made.set(key, (b = buffer(this.context, make())));
    return b;
  }

  private many(key: string, count: number, make: () => Float32Array): AudioBuffer[] {
    let b = this.made.get(key) as AudioBuffer[] | undefined;
    if (!b) this.made.set(key, (b = Array.from({ length: count }, () => buffer(this.context, make()))));
    return b;
  }

  get pink(): AudioBuffer {
    return this.one('pink', () => noise(LOOP_S * this.context.sampleRate, 'pink', this.rng));
  }
  get brown(): AudioBuffer {
    return this.one('brown', () => noise(LOOP_S * this.context.sampleRate, 'brown', this.rng));
  }
  get white(): AudioBuffer {
    return this.one('white', () => noise(LOOP_S * this.context.sampleRate, 'white', this.rng));
  }
  get gulls(): AudioBuffer[] {
    return this.many('gulls', GULL_CALLS, () => gullCall(this.context.sampleRate, this.rng));
  }
}

/** Seconds of each noise loop (started at a random point, so the loop is never heard). */
const LOOP_S = 6;

function buffer(context: BaseAudioContext, samples: Float32Array, rate = context.sampleRate): AudioBuffer {
  const b = context.createBuffer(1, samples.length, rate);
  b.copyToChannel(samples as Float32Array<ArrayBuffer>, 0);
  return b;
}

/** One place's sound: its own nodes under one fader, and where its plan has got to. */
class PlaceSound {
  readonly fader: GainNode;
  private readonly state: PlanState;
  private readonly loops: AudioBufferSourceNode[] = [];
  private readonly wind: { gain: GainNode; band: BiquadFilterNode } | null = null;
  private readonly draught: GainNode | null = null;
  private readonly surf: { gain: GainNode; tone: BiquadFilterNode; foam: GainNode } | null = null;
  private glow: GainNode | null = null;

  private stopped = false;

  constructor(private readonly context: BaseAudioContext, private readonly samples: Samples, readonly set: AmbienceSet, output: AudioNode, private readonly rng: Rng, recordings: Recordings) {
    const now = context.currentTime;
    this.fader = context.createGain();
    this.fader.gain.value = 0;
    this.fader.connect(output);
    this.state = startPlan(now);
    if (set.wind > 0) {
      const band = this.filter('bandpass', 600, 0.9);
      const gain = this.gain(set.wind * MIX.wind * 0.5);
      this.loop(samples.pink, band);
      band.connect(gain).connect(this.fader);
      this.wind = { gain, band };
    }
    if (set.windIndoors > 0) {
      const dull = this.filter('lowpass', 260, 0.7);
      const gain = this.gain(set.windIndoors * MIX.windIndoors * 0.5);
      this.loop(samples.brown, dull);
      dull.connect(gain).connect(this.fader);
      this.draught = gain;
    }
    if (set.surf > 0) {
      const tone = this.filter('lowpass', 350, 0.5);
      const gain = this.gain(set.surf * MIX.surf * 0.25);
      this.loop(samples.brown, tone);
      tone.connect(gain).connect(this.fader);
      const hiss = this.filter('highpass', 2500, 0.5);
      const foam = this.gain(0);
      this.loop(samples.white, hiss);
      hiss.connect(foam).connect(this.fader);
      this.surf = { gain, tone, foam };
    }
    const kind = set.fire;
    if (kind) {
      // the recording joins as soon as it is decoded (the first visit of a session waits a moment for it)
      this.recorded(recordings.fire, (recording) => {
        const dull = this.filter('lowpass', FIRE_TOP_HZ[kind], 0.7);
        this.glow = this.gain(FIRE[kind] * 0.8);
        this.loop(recording, dull);
        dull.connect(this.glow).connect(this.fader);
      });
    }
    for (const [level, how] of [[set.rain, RAIN.open], [set.rainIndoors, RAIN.roof]] as const) {
      if (level > 0) this.recorded(recordings.rain, (recording) => {
        const dull = this.filter('lowpass', how.topHz, 0.5);
        this.loop(recording, dull);
        dull.connect(this.gain(level * how.level)).connect(this.fader);
      });
    }
  }

  /** Lays a recording as soon as it is there, unless the place was left meanwhile; one that cannot be had stays silent. */
  private recorded(recording: Promise<AudioBuffer | null> | undefined, lay: (recording: AudioBuffer) => void): void {
    void recording?.then((there) => { if (there && !this.stopped) lay(there); });
  }

  private gain(value: number): GainNode {
    const g = this.context.createGain();
    g.gain.value = value;
    return g;
  }

  private filter(type: BiquadFilterType, hz: number, q: number): BiquadFilterNode {
    const f = this.context.createBiquadFilter();
    f.type = type;
    f.frequency.value = hz;
    f.Q.value = q;
    return f;
  }

  /** A noise loop from a random point, so two layers of the same noise never line up. */
  private loop(samples: AudioBuffer, into: AudioNode): void {
    const source = this.context.createBufferSource();
    source.buffer = samples;
    source.loop = true;
    source.connect(into);
    source.start(this.context.currentTime, this.rng() * samples.duration);
    this.loops.push(source);
  }

  /** Places this set's events up to `until` on the audio clock. */
  schedule(until: number): void {
    for (const event of plan(this.set, this.state, until, this.rng)) this.play(event);
  }

  private play(event: AmbienceEvent): void {
    const at = Math.max(event.at, this.context.currentTime);
    switch (event.kind) {
      case 'gust':
        this.wind?.gain.gain.linearRampToValueAtTime(event.gain * MIX.wind, at);
        this.wind?.band.frequency.linearRampToValueAtTime(event.hz, at);
        return;
      case 'draught':
        this.draught?.gain.linearRampToValueAtTime(event.gain * MIX.windIndoors, at);
        return;
      case 'wave': {
        if (!this.surf) return;
        const { gain, tone, foam } = this.surf;
        const top = at + event.rise;
        const end = top + event.fall;
        const low = this.set.surf * MIX.surf * 0.25;
        gain.gain.setValueAtTime(low, at);
        gain.gain.linearRampToValueAtTime(event.peak * MIX.surf, top);
        gain.gain.linearRampToValueAtTime(low, end);
        tone.frequency.setValueAtTime(350, at);
        tone.frequency.exponentialRampToValueAtTime(900 + 500 * event.peak, top);
        tone.frequency.exponentialRampToValueAtTime(350, end);
        // the foam hisses as the wave breaks and runs back
        foam.gain.setValueAtTime(0, top - 0.3);
        foam.gain.linearRampToValueAtTime(event.peak * MIX.foam, top + 0.4);
        foam.gain.linearRampToValueAtTime(0, end);
        return;
      }
      case 'glow':
        // the fire breathes a little louder and softer, as its picture's glow does
        this.glow?.gain.linearRampToValueAtTime((0.75 + 0.25 * event.gain) * FIRE[this.set.fire ?? 'stove'], at);
        return;
      case 'gull':
        return this.oneShot(this.samples.gulls[event.call]!, at, event.gain * MIX.gull, event.pan, event.far ? 1800 : null);
    }
  }

  private oneShot(samples: AudioBuffer, at: number, level: number, pan: number, dullHz: number | null): void {
    const source = this.context.createBufferSource();
    source.buffer = samples;
    const gain = this.gain(level);
    const panner = this.context.createStereoPanner();
    panner.pan.value = pan;
    let head: AudioNode = source;
    if (dullHz !== null) {
      const dull = this.filter('lowpass', dullHz, 0.7);
      head.connect(dull);
      head = dull;
    }
    head.connect(gain).connect(panner).connect(this.fader);
    source.start(at);
    source.onended = () => panner.disconnect();
  }

  fadeTo(level: number, seconds: number): void {
    const now = this.context.currentTime;
    this.fader.gain.cancelScheduledValues(now);
    this.fader.gain.setValueAtTime(this.fader.gain.value, now);
    this.fader.gain.linearRampToValueAtTime(level, now + seconds);
  }

  stop(at: number): void {
    this.stopped = true;
    for (const source of this.loops) source.stop(at);
    setTimeout(() => this.fader.disconnect(), Math.max(0, (at - this.context.currentTime) * 1000) + 100);
  }
}

/** The recorded loops a place needs, each there once it is decoded; null when it cannot be had. */
interface Recordings {
  readonly fire?: Promise<AudioBuffer | null>;
  readonly rain?: Promise<AudioBuffer | null>;
}

export interface AmbiencePlayerOptions {
  /** Where the sounds go; the context's speakers by default (not the piano's bus, so they never press on its notes). */
  output?: AudioNode;
  rng?: Rng;
  /** Top the plan up on a timer (live play). Off for an offline render, which calls `scheduleUntil` itself. */
  live?: boolean;
  /** The fire's recording (an encoded audio file), fetched the first time a set with a fire plays; none, no fire. */
  fireRecording?: () => Promise<ArrayBuffer>;
  /** The rain's, as the fire's. */
  rainRecording?: () => Promise<ArrayBuffer>;
}

/** The place sounds of the whole game: one set plays at a time, and `setLevel` is the overall loudness (0 to 1). */
export class AmbiencePlayer implements AmbienceSound {
  private samples: Samples | null = null;
  private readonly master: GainNode;
  private current: PlaceSound | null = null;
  private timer: ReturnType<typeof setInterval> | null = null;
  private readonly rng: Rng;
  private readonly recordings: { -readonly [name in keyof Recordings]: Recordings[name] } = {};

  constructor(private readonly context: BaseAudioContext, private readonly options: AmbiencePlayerOptions = {}) {
    this.rng = options.rng ?? Math.random;
    this.master = context.createGain();
    this.master.gain.value = 0;
    this.master.connect(options.output ?? context.destination);
  }

  /** The set playing now; `SILENCE` when none. */
  get set(): AmbienceSet {
    return this.current?.set ?? SILENCE;
  }

  /** Fades over to set `set` (or to silence). The same set again changes nothing. */
  play(set: AmbienceSet): void {
    if (sameSet(set, this.set)) return;
    const old = this.current;
    if (old) {
      old.fadeTo(0, CROSSFADE_S);
      old.stop(this.context.currentTime + CROSSFADE_S + 0.1);
    }
    this.current = null;
    if (!sameSet(set, SILENCE)) {
      this.samples ??= new Samples(this.context, this.rng);
      this.current = new PlaceSound(this.context, this.samples, set, this.master, this.rng, {
        ...(set.fire ? { fire: this.recording('fire', this.options.fireRecording) } : {}),
        ...(set.rain > 0 || set.rainIndoors > 0 ? { rain: this.recording('rain', this.options.rainRecording) } : {}),
      });
      this.current.fadeTo(1, CROSSFADE_S);
      this.current.schedule(this.context.currentTime + AHEAD_S);
    }
    this.follow();
  }

  /** A recorded loop, fetched and decoded once; null when it cannot be had (the place then plays without it). */
  private recording(name: keyof Recordings, fetchIt?: () => Promise<ArrayBuffer>): Promise<AudioBuffer | null> {
    // a failed fetch is tried again on the next visit to a place that needs it
    return (this.recordings[name] ??= fetchIt ? fetchIt().then((bytes) => this.context.decodeAudioData(bytes)).catch(() => {
      delete this.recordings[name];
      return null;
    }) : Promise.resolve(null));
  }

  /** The overall loudness, 0 to 1, reached smoothly over `seconds`. */
  setLevel(level: number, seconds: number = LEVEL_S): void {
    const now = this.context.currentTime;
    this.master.gain.cancelScheduledValues(now);
    this.master.gain.setValueAtTime(this.master.gain.value, now);
    this.master.gain.linearRampToValueAtTime(Math.max(0, Math.min(1, level)) * MASTER, now + seconds);
  }

  /** Kiur sings (ft_1_66 rule 9): made afresh each time, in no place's set, since it is he who sounds and not the place. */
  sing(notes: readonly BirdNote[], pan: number): () => void {
    if (notes.length === 0) return () => undefined;
    const { context } = this;
    const source = context.createBufferSource(), gain = context.createGain(), panner = context.createStereoPanner();
    source.buffer = buffer(context, birdSong(notes, BIRD_RATE, this.rng), BIRD_RATE);
    gain.gain.value = MIX.bird;
    panner.pan.value = Math.max(-1, Math.min(1, pan));
    source.connect(gain).connect(panner).connect(this.master);
    source.start();
    source.onended = () => panner.disconnect();
    return () => {
      const now = context.currentTime;
      gain.gain.setValueAtTime(gain.gain.value, now);
      gain.gain.linearRampToValueAtTime(0, now + 0.08);
      source.stop(now + 0.1);
    };
  }

  /** Places the current set's events up to `until` (an offline render calls this once for its whole length). */
  scheduleUntil(until: number): void {
    this.current?.schedule(until);
  }

  private follow(): void {
    if (this.options.live === false) return;
    if (this.current && this.timer === null) {
      this.timer = setInterval(() => this.current?.schedule(this.context.currentTime + AHEAD_S), TOP_UP_MS);
    } else if (!this.current && this.timer !== null) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }
}

function sameSet(a: AmbienceSet, b: AmbienceSet): boolean {
  return a.wind === b.wind && a.windIndoors === b.windIndoors && a.surf === b.surf && a.gullsPerMinute === b.gullsPerMinute && a.rain === b.rain && a.rainIndoors === b.rainIndoors && a.fire === b.fire;
}
