/**
 * Plays the voices of those present (ft_1_41) on Web Audio: a harmonica blown, a harp and a nylon guitar plucked from a few recordings each,
 * in a hall of their own. What keeps the harmonica from sounding like an organ is what a player does: a slurred note slides
 * out of the one before, a long note swells and gets a late vibrato, and a soft note is darker. Which notes, and whose turn
 * it is: `src/core/sound/sceneVoices.ts`.
 */
import { VOICE_SAMPLES, type VoiceInstrument, type VoiceNote, type VoiceTurn } from '../../../core/sound/sceneVoices';
import type { Rng } from '../../../core/sound/music';
import { playbackRate } from '../mapping';
import { promptStart } from '../promptStart';
import { hallOf } from './hall';

/** The voices beside the music's piano, and each instrument in them. `AX-3 provisional:` set by ear on the previews. */
const BUS = 0.78;
const LEVEL: Record<VoiceInstrument, number> = { harmonica: 0.62, harp: 0.64, nylon: 1.75 };
const HALL = { decay: 1.3, wet: 0.5 } as const;
/** Cents: how far a slurred note slides in, and the vibrato's depth. */
const SLIDE = 90;
const VIBRATO = 9;
/** Seconds: a slur's overlap, and where in the recording a slurred note begins, past its attack. */
const OVERLAP_S = 0.02;
const PAST_ATTACK_S = 0.16;
/** Seconds the voices take to fall silent when someone talks, and to come back. */
const HUSH_S = 0.8;
/** A figure this many seconds late, after a hidden tab held the timer back, is let go. */
const LATE_S = 0.2;

interface Recording { readonly midi: number; readonly buffer: AudioBuffer; readonly startS: number }

export class ScenePlayers {
  private readonly bus: GainNode;
  private hallOpen = false;
  private readonly recordings = new Map<VoiceInstrument, readonly Recording[]>();
  private readonly loading = new Map<VoiceInstrument, Promise<void>>();
  private readonly sources = new Set<AudioScheduledSourceNode>();
  private hushed = false;
  /** Whose figures are playing or still to come, and from when until when. */
  private figures: { readonly character: string; readonly from: number; readonly until: number }[] = [];
  /** Until when a stop fades: the voices come back only after it. */
  private stopping = 0;

  constructor(private readonly context: BaseAudioContext, private readonly output: AudioNode, private readonly fetchNote: (instrument: VoiceInstrument, midi: number) => Promise<ArrayBuffer>, private readonly rng: Rng) {
    this.bus = context.createGain();
    this.bus.gain.value = BUS;
  }

  /** Fetches an instrument's recordings once; a file that fails is left out, and its neighbours play its notes. Never rejects. */
  load(instrument: VoiceInstrument): Promise<void> {
    const known = this.loading.get(instrument);
    if (known) return known;
    const loading = Promise.all(VOICE_SAMPLES[instrument].map(async (midi): Promise<Recording | null> => {
      try {
        const buffer = await this.context.decodeAudioData(await this.fetchNote(instrument, midi));
        const channels = Array.from({ length: buffer.numberOfChannels }, (_, c) => buffer.getChannelData(c));
        return { midi, buffer, startS: promptStart(channels, buffer.sampleRate) };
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

  get silent(): boolean {
    return this.hushed;
  }

  /** Silent while someone talks (true), and back after. */
  hush(on: boolean): void {
    if (on === this.hushed) return;
    this.hushed = on;
    // a stop still fading ends first, so what it drops is never heard again
    if (!on && this.context.currentTime < this.stopping) this.bus.gain.setValueAtTime(BUS, this.stopping);
    else this.fade(on ? 0 : BUS, HUSH_S);
  }

  play(turn: VoiceTurn): boolean {
    // the whole figure goes: half of it, or all at once, would be no figure
    if (turn.notes[0]!.at < this.context.currentTime - LATE_S) return false;
    this.openHall();
    const now = this.context.currentTime, until = Math.max(...turn.notes.map((n) => n.at + n.length));
    this.figures = [...this.figures.filter((f) => f.until > now), { character: turn.character, from: turn.notes[0]!.at, until }];
    turn.notes.forEach((note, i) => (turn.instrument === 'harmonica' ? this.blow(note, turn.notes[i - 1], turn.notes[i + 1]) : this.pluck(turn.instrument, note)));
    return true;
  }

  /** Fades out over `seconds` and drops every note, those still to come too; ready to play again at once after. */
  stop(seconds: number): void {
    const now = this.context.currentTime;
    for (const source of this.sources) source.stop(now + seconds);
    this.figures = [];
    this.fade(0, seconds);
    this.stopping = now + seconds + 0.05;
    if (!this.hushed) this.bus.gain.setValueAtTime(BUS, this.stopping);
  }

  private fade(to: number, seconds: number): void {
    const now = this.context.currentTime;
    this.bus.gain.cancelScheduledValues(now);
    this.bus.gain.setValueAtTime(this.bus.gain.value, now);
    this.bus.gain.linearRampToValueAtTime(to, now + seconds);
  }

  /** The hall, made the first time a voice is heard. */
  private openHall(): void {
    if (this.hallOpen) return;
    this.hallOpen = true;
    const wet = this.context.createGain();
    wet.gain.value = HALL.wet;
    const convolver = this.context.createConvolver();
    convolver.buffer = hallOf(this.context, HALL.decay, this.rng);
    this.bus.connect(this.output);
    this.bus.connect(convolver).connect(wet).connect(this.output);
  }

  private source(instrument: VoiceInstrument, midi: number): { source: AudioBufferSourceNode; startS: number } | null {
    const all = this.recordings.get(instrument) ?? [];
    if (all.length === 0) return null;
    const recording = all.reduce((best, r) => (Math.abs(r.midi - midi) < Math.abs(best.midi - midi) ? r : best));
    const source = this.context.createBufferSource();
    source.buffer = recording.buffer;
    source.playbackRate.value = playbackRate(midi, recording.midi);
    return { source, startS: recording.startS };
  }

  private pluck(instrument: VoiceInstrument, note: VoiceNote): void {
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
    string.source.connect(tone).connect(gain).connect(this.bus);
    this.start(string.source, at, string.startS, at + note.length + 2, gain);
  }

  private blow(note: VoiceNote, before: VoiceNote | undefined, after: VoiceNote | undefined): void {
    const reed = this.source('harmonica', note.midi);
    if (!reed) return;
    const from = note.slur ? before : undefined;
    const into = after?.slur ? after : undefined;
    const at = Math.max(note.at, this.context.currentTime + OVERLAP_S);
    const begin = from ? at - OVERLAP_S : at;
    const end = Math.max(at + 0.1, into ? into.at + OVERLAP_S : note.at + note.length);
    const top = note.level * LEVEL.harmonica;
    const long = note.length > 0.6;

    const pitch = reed.source.detune;
    const own = (this.rng() - 0.5) * 8;
    pitch.setValueAtTime(from ? Math.max(-SLIDE, Math.min(SLIDE, (from.midi - note.midi) * 100)) : -22, begin);
    pitch.linearRampToValueAtTime(own, at + 0.05);

    // a long note swells, and one with nothing joined to it tapers off
    const gain = this.context.createGain();
    const loud = gain.gain;
    loud.value = 0;
    loud.setValueAtTime(0, begin);
    loud.linearRampToValueAtTime(long && !from ? top * 0.82 : top, at + (from ? 0.04 : 0.09));
    if (long) {
      loud.linearRampToValueAtTime(top, at + Math.min(0.45, note.length * 0.4));
      loud.linearRampToValueAtTime(top * (into ? 0.92 : 0.62), Math.max(at + 0.5, end - 0.05));
    }
    const letGo = into ? 0.016 : 0.06;
    loud.setTargetAtTime(0, end, letGo);

    const tone = this.context.createBiquadFilter();
    tone.type = 'lowpass';
    tone.Q.value = 0.4;
    tone.frequency.value = (900 + 7600 * note.level ** 1.35) * 0.75;

    if (note.length >= 0.8) {
      const wave = this.context.createOscillator();
      const depth = this.context.createGain();
      const starts = at + Math.max(0.28, Math.min(0.7, note.length * 0.38));
      wave.frequency.value = 4.8 + this.rng() * 0.5;
      depth.gain.value = 0;
      depth.gain.setValueAtTime(0, starts);
      depth.gain.linearRampToValueAtTime(VIBRATO, Math.min(end, starts + 0.7));
      wave.connect(depth).connect(pitch);
      this.start(wave, starts, 0, end + letGo * 8, depth);
    }
    reed.source.connect(tone).connect(gain).connect(this.bus);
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
