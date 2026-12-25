/**
 * Plays the voices of those present (ft_1_41) on Web Audio: a harp and a nylon guitar plucked, the others blown or bowed (`HELD`), from a few
 * recordings each, in a hall of their own. What keeps a held note from sounding like an organ is what a player does: a slurred note
 * slides out of the one before, a long note swells and gets a late vibrato, and a soft note is darker. Which notes, and whose turn
 * it is: `src/core/sound/sceneVoices.ts`.
 */
import { ringsOn, VOICE_SAMPLES, type RingingInstrument, type VoiceInstrument, type VoiceNote, type VoiceTurn } from '../../../core/sound/sceneVoices';
import type { Rng } from '../../../core/sound/music';
import { playbackRate } from '../mapping';
import { promptStart } from '../promptStart';
import { hallOf } from './hall';
import { holdOn, type Round } from './holdOn';

/** The voices beside the music's piano, and each instrument in them. `AX-3 provisional:` set by ear on the previews. */
const BUS = 0.78;
const LEVEL: Record<VoiceInstrument, number> = { harmonica: 0.76, accordion: 0.6, clarinet: 0.6, flute: 0.6, fiddle: 0.66, trumpet: 0.55, saxophone: 1.4, harp: 0.64, nylon: 1.75 };
/** A place's own hall; players who stand in a room already (the backing's band) have none. */
const HALL = { decay: 1.3, wet: 0.5 } as const;
/** The accordion stands nearer: its reeds have no attack to cut through a long hall, where the note before blurs the next. `AX-3 provisional:` */
const NEAR_HALL = { decay: 0.3, wet: 0.16 } as const;
const NEAR: ReadonlySet<VoiceInstrument> = new Set(['accordion']);
/** What a player does on an instrument that holds its notes, by ear like the levels. */
interface Held {
  /** Cents: how far below its pitch a new breath begins, how far at most a slurred note slides in, and how deep a long note's vibrato is (0 where the recording has its own or the instrument none). */
  readonly scoop: number;
  readonly slide: number;
  readonly vibrato: number;
  /** How open it sounds for how loud it is; 1 leaves a loud note as recorded. */
  readonly bright: number;
  /** Seconds a new note takes to speak. */
  readonly speaks: number;
  /** Seconds a bent note takes to come up to its pitch. */
  readonly bend?: number;
}
export type HeldInstrument = Exclude<VoiceInstrument, RingingInstrument>;
const HELD: Record<HeldInstrument, Held> = {
  harmonica: { scoop: 22, slide: 90, vibrato: 9, bright: 0.75, speaks: 0.09, bend: 0.16 },
  // each button has its own reeds: nothing between two pitches, and the bellows only swell
  accordion: { scoop: 0, slide: 0, vibrato: 0, bright: 0.9, speaks: 0.05 },
  clarinet: { scoop: 12, slide: 60, vibrato: 0, bright: 0.9, speaks: 0.06 },
  // these two were recorded with their vibrato
  flute: { scoop: 8, slide: 40, vibrato: 0, bright: 1.1, speaks: 0.08 },
  fiddle: { scoop: 15, slide: 90, vibrato: 0, bright: 0.9, speaks: 0.07 },
  // muted, so the edge is on the recording already; soft notes still darken
  trumpet: { scoop: 18, slide: 70, vibrato: 7, bright: 0.9, speaks: 0.06 },
  // the tongue starts it at once, the lip bends into it, and its late shake is wide
  saxophone: { scoop: 15, slide: 100, vibrato: 14, bright: 1, speaks: 0.02 },
};
/** Seconds: a slur's overlap, and where in the recording a slurred note begins, past its attack. */
const OVERLAP_S = 0.02;
const PAST_ATTACK_S = 0.16;
/** Seconds the voices take to fall silent when someone talks, and to come back. */
const HUSH_S = 0.8;
/** A figure this many seconds late, after a hidden tab held the timer back, is let go. */
const LATE_S = 0.2;

/** `round` is the stretch a held note goes round once it outlasts the recording. */
interface Recording { readonly midi: number; readonly buffer: AudioBuffer; readonly startS: number; readonly round: Round | null }

export class ScenePlayers {
  private readonly bus: GainNode;
  /** The same for those who stand nearer; without a hall of the place it is the one bus. */
  private readonly nearBus: GainNode;
  private readonly hallsOpen = new Set<GainNode>();
  private readonly recordings = new Map<VoiceInstrument, readonly Recording[]>();
  private readonly loading = new Map<VoiceInstrument, Promise<void>>();
  private readonly sources = new Set<AudioScheduledSourceNode>();
  private hushed = false;
  /** Whose figures are playing or still to come, and from when until when. */
  private figures: { readonly character: string; readonly from: number; readonly until: number }[] = [];
  /** Until when a stop fades: the voices come back only after it. */
  private stopping = 0;

  constructor(private readonly context: BaseAudioContext, private readonly output: AudioNode, private readonly fetchNote: (instrument: VoiceInstrument, midi: number) => Promise<ArrayBuffer>, private readonly rng: Rng, private readonly hall: { readonly decay: number; readonly wet: number } | null = HALL) {
    this.bus = context.createGain();
    this.nearBus = this.hall ? context.createGain() : this.bus;
    this.setLoud((loud) => { loud.value = BUS; });
  }

  /** Fetches an instrument's recordings once; a file that fails is left out, and its neighbours play its notes. Never rejects. */
  load(instrument: VoiceInstrument): Promise<void> {
    const known = this.loading.get(instrument);
    if (known) return known;
    const loading = Promise.all(VOICE_SAMPLES[instrument].map(async (midi): Promise<Recording | null> => {
      try {
        const buffer = await this.context.decodeAudioData(await this.fetchNote(instrument, midi));
        const channels = Array.from({ length: buffer.numberOfChannels }, (_, c) => buffer.getChannelData(c));
        return { midi, buffer, startS: promptStart(channels, buffer.sampleRate), round: ringsOn(instrument) ? null : holdOn(channels, buffer.sampleRate) };
      } catch {
        return null;
      }
    })).then((all) => void this.recordings.set(instrument, all.filter((r) => r !== null)));
    this.loading.set(instrument, loading);
    return loading;
  }

  /** Whether an instrument can sound yet. */
  has(instrument: VoiceInstrument): boolean {
    return (this.recordings.get(instrument)?.length ?? 0) > 0;
  }

  /** Whose figure sounds now; nobody while the voices are silent. */
  get sounding(): string | null {
    const now = this.context.currentTime;
    return this.hushed ? null : (this.figures.find((f) => f.from <= now && now < f.until)?.character ?? null);
  }

  /** Whether `character` is heard now, alone or with others. */
  sounds(character: string): boolean {
    const now = this.context.currentTime;
    return !this.hushed && this.figures.some((f) => f.character === character && f.from <= now && now < f.until);
  }

  /** Whether a figure sounds now or is still to come. */
  get busy(): boolean {
    return this.figures.some((f) => f.until > this.context.currentTime);
  }

  get silent(): boolean {
    return this.hushed;
  }

  /** Silent while someone talks (true), and back after. */
  hush(on: boolean): void {
    if (on === this.hushed) return;
    this.hushed = on;
    // a stop still fading ends first, so what it drops is never heard again
    if (!on && this.context.currentTime < this.stopping) this.setLoud((loud) => loud.setValueAtTime(BUS, this.stopping));
    else this.fade(on ? 0 : BUS, HUSH_S);
  }

  play(turn: VoiceTurn): boolean {
    // the whole figure goes: half of it, or all at once, would be no figure
    if (turn.notes[0]!.at < this.context.currentTime - LATE_S) return false;
    const { instrument, notes } = turn;
    const now = this.context.currentTime, until = Math.max(...notes.map((n) => n.at + n.length));
    this.figures = [...this.figures.filter((f) => f.until > now), { character: turn.character, from: notes[0]!.at, until }];
    notes.forEach((note, i) => {
      if (ringsOn(instrument)) this.pluck(instrument, note);
      else this.blow(instrument, note, note.slur ? notes[i - 1] : undefined, notes[i + 1]?.slur ? notes[i + 1] : undefined);
    });
    return true;
  }

  /** Fades out over `seconds` and drops every note, those still to come too; ready to play again at once after. */
  stop(seconds: number): void {
    const now = this.context.currentTime;
    for (const source of this.sources) source.stop(now + seconds);
    this.figures = [];
    this.fade(0, seconds);
    this.stopping = now + seconds + 0.05;
    if (!this.hushed) this.setLoud((loud) => loud.setValueAtTime(BUS, this.stopping));
  }

  private fade(to: number, seconds: number): void {
    const now = this.context.currentTime;
    this.setLoud((loud) => {
      loud.cancelScheduledValues(now);
      loud.setValueAtTime(loud.value, now);
      loud.linearRampToValueAtTime(to, now + seconds);
    });
  }

  private setLoud(set: (loud: AudioParam) => void): void {
    for (const bus of new Set([this.bus, this.nearBus])) set(bus.gain);
  }

  /** Where an instrument's notes go: its bus, whose hall is made the first time it is heard. */
  private busOf(instrument: VoiceInstrument): GainNode {
    const near = NEAR.has(instrument), bus = near ? this.nearBus : this.bus, hall = this.hall && near ? NEAR_HALL : this.hall;
    if (this.hallsOpen.has(bus)) return bus;
    this.hallsOpen.add(bus);
    bus.connect(this.output);
    if (!hall) return bus;
    const wet = this.context.createGain();
    wet.gain.value = hall.wet;
    const convolver = this.context.createConvolver();
    convolver.buffer = hallOf(this.context, hall.decay, this.rng);
    bus.connect(convolver).connect(wet).connect(this.output);
    return bus;
  }

  private source(instrument: VoiceInstrument, midi: number): { source: AudioBufferSourceNode; startS: number } | null {
    const all = this.recordings.get(instrument) ?? [];
    if (all.length === 0) return null;
    const recording = all.reduce((best, r) => (Math.abs(r.midi - midi) < Math.abs(best.midi - midi) ? r : best));
    const source = this.context.createBufferSource();
    source.buffer = recording.buffer;
    source.playbackRate.value = playbackRate(midi, recording.midi);
    if (recording.round) {
      source.loop = true;
      source.loopStart = recording.round.from;
      source.loopEnd = recording.round.to;
    }
    return { source, startS: recording.startS };
  }

  private pluck(instrument: RingingInstrument, note: VoiceNote): void {
    const string = this.source(instrument, note.midi);
    if (!string) return;
    const at = Math.max(note.at, this.context.currentTime);
    const gain = this.context.createGain();
    gain.gain.value = note.level * LEVEL[instrument];
    gain.gain.setTargetAtTime(0, at + note.length, 0.4);
    if (note.slide > 0) {
      // the finger comes up the string a moment after the pick
      string.source.detune.setValueAtTime(-100 * note.slide, at);
      string.source.detune.setValueAtTime(-100 * note.slide, at + 0.05);
      string.source.detune.linearRampToValueAtTime(0, at + 0.12);
    }
    const tone = this.context.createBiquadFilter();
    tone.type = 'lowpass';
    tone.Q.value = 0.4;
    // a soft pluck of the guitar is dark; the harp is soft as recorded
    tone.frequency.value = instrument === 'nylon' ? 720 + 3900 * note.level : 16000;
    string.source.connect(tone).connect(gain).connect(this.busOf(instrument));
    this.start(string.source, at, string.startS, at + note.length + 2, gain);
  }

  /** One note of a held instrument: `from` the note it is slurred out of and `into` the one slurred out of it, where there are any. */
  blow(instrument: HeldInstrument, note: VoiceNote, from: Pick<VoiceNote, 'midi'> | undefined, into: Pick<VoiceNote, 'at'> | undefined): void {
    const reed = this.source(instrument, note.midi);
    if (!reed) return;
    const { scoop, slide, vibrato, bright, speaks, bend = 0.05 } = HELD[instrument];
    const at = Math.max(note.at, this.context.currentTime + OVERLAP_S);
    const begin = from ? at - OVERLAP_S : at;
    const end = Math.max(at + 0.1, into ? into.at + OVERLAP_S : note.at + note.length);
    const top = note.level * LEVEL[instrument];
    const long = note.length > 0.6;

    const pitch = reed.source.detune;
    const own = (this.rng() - 0.5) * 8;
    pitch.setValueAtTime(from ? Math.max(-slide, Math.min(slide, (from.midi - note.midi) * 100)) : -scoop - 100 * note.slide, begin);
    pitch.linearRampToValueAtTime(own, at + (note.slide > 0 ? bend : 0.05));

    // a long note swells, and one with nothing joined to it tapers off
    const gain = this.context.createGain();
    const loud = gain.gain;
    loud.value = 0;
    loud.setValueAtTime(0, begin);
    loud.linearRampToValueAtTime(long && !from ? top * 0.82 : top, at + (from ? 0.04 : speaks));
    if (long) {
      loud.linearRampToValueAtTime(top, at + Math.min(0.45, note.length * 0.4));
      loud.linearRampToValueAtTime(top * (into ? 0.92 : 0.62), Math.max(at + 0.5, end - 0.05));
    }
    const letGo = into ? 0.016 : 0.06;
    loud.setTargetAtTime(0, end, letGo);

    const tone = this.context.createBiquadFilter();
    tone.type = 'lowpass';
    tone.Q.value = 0.4;
    tone.frequency.value = (900 + 7600 * note.level ** 1.35) * bright;

    if (vibrato > 0 && note.length >= 0.8) {
      const wave = this.context.createOscillator();
      const depth = this.context.createGain();
      const starts = at + Math.max(0.28, Math.min(0.7, note.length * 0.38));
      wave.frequency.value = 4.8 + this.rng() * 0.5;
      depth.gain.value = 0;
      depth.gain.setValueAtTime(0, starts);
      depth.gain.linearRampToValueAtTime(vibrato, Math.min(end, starts + 0.7));
      wave.connect(depth).connect(pitch);
      this.start(wave, starts, 0, end + letGo * 8, depth);
    }
    reed.source.connect(tone).connect(gain).connect(this.busOf(instrument));
    this.start(reed.source, begin, reed.startS + (from ? PAST_ATTACK_S : 0.03), end + letGo * 8, gain);
  }

  private start(source: AudioScheduledSourceNode, at: number, offset: number, stop: number, last: AudioNode): void {
    this.sources.add(source);
    source.onended = () => {
      this.sources.delete(source);
      last.disconnect();
    };
    if ('buffer' in source) (source as AudioBufferSourceNode).start(at, offset);
    else source.start(at);
    source.stop(stop);
  }
}
