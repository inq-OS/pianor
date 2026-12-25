import { MS_PER_SECOND } from '../../core/chart';
import { TAP_SOUNDS, type TapSound } from '../../core/backing/figures';
import type { TapPlayer } from '../audio';
import { velocityToGain } from './mapping';

/** How many takes there are of each (`public/audio/taps/<sound>-<take>.mp3`): struck again it takes the next, so no two beats in a row are one sound copied. */
export const TAKES: Readonly<Record<TapSound, number>> = { clap: 6, shaker: 6, box: 6, sticks: 4 };
/** How loud each is beside the guitar. `AX-3 provisional:` */
const VOLUME: Readonly<Record<TapSound, number>> = { clap: 0.32, shaker: 0.16, box: 0.6, sticks: 0.16 };
/** A stroke is heard where it first comes to this share of its loudest: a shaker takes about 30 to 45 ms to get there, a clap 3. */
const HEARD_SHARE = 0.7;
/** Seconds the loudness is taken over, and a stop's fade. */
const WINDOW_S = 0.004;
const STOP_S = 0.02;

/** Seconds from a recording's beginning to the moment the ear takes for its beat. */
export function beatIn(data: Float32Array, sampleRate: number): number {
  const window = Math.max(1, Math.round(WINDOW_S * sampleRate));
  const levels: number[] = [];
  for (let from = 0; from < data.length; from += window) levels.push(data.subarray(from, from + window).reduce((most, x) => Math.max(most, Math.abs(x)), 0));
  const loudest = levels.reduce((a, b) => Math.max(a, b), 0);
  return loudest === 0 ? 0 : (levels.findIndex((level) => level >= loudest * HEARD_SHARE) * window) / sampleRate;
}

interface Take { readonly buffer: AudioBuffer; readonly beatS: number }

/** The hands beside the backing band (ft_1_94): claps, a shaker, a box drum and sticks, from recordings. */
export class Taps implements TapPlayer {
  private readonly takes = new Map<TapSound, readonly Take[]>();
  private readonly turns = new Map<TapSound, number>();
  private readonly sounding = new Set<{ source: AudioBufferSourceNode; gain: GainNode }>();
  private loading: Promise<void> | null = null;

  constructor(private readonly context: AudioContext, private readonly output: AudioNode, private readonly baseUrl: string, private readonly fetchFn: typeof fetch) {}

  load(): Promise<void> {
    return (this.loading ??= Promise.all(TAP_SOUNDS.map(async (sound) => {
      const takes = await Promise.all(Array.from({ length: TAKES[sound] }, (_, i) => this.fetchTake(`${this.baseUrl}${sound}-${i + 1}.mp3`)));
      this.takes.set(sound, takes.filter((take) => take !== null));
    })).then(() => undefined));
  }

  private async fetchTake(url: string): Promise<Take | null> {
    try {
      const answer = await this.fetchFn(url);
      if (!answer.ok) return null;
      const buffer = await this.context.decodeAudioData(await answer.arrayBuffer());
      return { buffer, beatS: beatIn(buffer.getChannelData(0), buffer.sampleRate) };
    } catch {
      return null;
    }
  }

  tap(sound: TapSound, velocity: number, atMs: number): void {
    const takes = this.takes.get(sound) ?? [];
    if (takes.length === 0) return;
    const turn = this.turns.get(sound) ?? 0;
    this.turns.set(sound, turn + 1);
    const { buffer, beatS } = takes[turn % takes.length]!;
    const starts = atMs / MS_PER_SECOND - beatS;
    // too late for its whole rise: it begins inside the recording, and its beat stays where it belongs
    const missed = Math.max(0, this.context.currentTime - starts);
    if (missed >= buffer.duration) return;
    const source = this.context.createBufferSource();
    const gain = this.context.createGain();
    source.buffer = buffer;
    gain.gain.value = velocityToGain(velocity) * VOLUME[sound];
    source.connect(gain);
    gain.connect(this.output);
    const voice = { source, gain };
    this.sounding.add(voice);
    source.onended = () => {
      this.sounding.delete(voice);
      gain.disconnect();
    };
    source.start(starts + missed, missed);
  }

  allNotesOff(): void {
    const now = this.context.currentTime;
    for (const { source, gain } of this.sounding) {
      gain.gain.setTargetAtTime(0, now, STOP_S / 3);
      source.stop(now + STOP_S);
    }
  }
}
