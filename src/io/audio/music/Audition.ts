/**
 * Lets a grown-up hear a character by the dials they are turning (ft_1_82 rule 3): a few phrases alone over the quiet
 * music's piano, on the instrument it has in a scene and at full level, whatever the music's own step is. A new one cuts
 * the one before. Which notes: `src/core/sound/audition.ts`.
 */
import type { Dials } from '../../../core/character/nature';
import { planAudition } from '../../../core/sound/audition';
import type { Rng, Tune } from '../../../core/sound/music';
import type { Hum, SceneVoice, VoiceInstrument } from '../../../core/sound/sceneVoices';
import type { AuditionSound } from '../../audio';
import { MASTER, TuneVoice } from './MusicPlayer';
import { ScenePlayers } from './ScenePlayers';

/** Seconds one takes to fall silent, and from a press to the first note, long enough for the one before to be gone. */
const CUT_S = 0.15;
const LEAD_S = 0.25;
/** Seconds the last notes ring on. */
const RING_S = 3;

export interface AuditionOptions {
  /** The tune it plays over. */
  tune: Tune | undefined;
  voices: readonly SceneVoice[];
  hum: Hum | undefined;
  /** The piano's samples, as the music has them. */
  piano: () => Promise<Map<number, AudioBuffer>>;
  voiceSample: (instrument: VoiceInstrument, midi: number) => Promise<ArrayBuffer>;
  rng?: Rng;
}

export class Audition implements AuditionSound {
  private readonly out: GainNode;
  private readonly players: ScenePlayers;
  private readonly rng: Rng;
  private current: { piano: TuneVoice; timer: ReturnType<typeof setTimeout> } | null = null;
  /** The press being answered: one overtaken while its recordings load never sounds. */
  private asked = 0;

  constructor(private readonly context: BaseAudioContext, private readonly options: AuditionOptions) {
    this.rng = options.rng ?? Math.random;
    this.out = context.createGain();
    this.out.gain.value = MASTER;
    this.out.connect(context.destination);
    this.players = new ScenePlayers(context, this.out, options.voiceSample, this.rng);
  }

  async play(character: string, dials: Dials, ended: () => void): Promise<void> {
    this.stop();
    const asked = this.asked;
    const { tune, voices, hum } = this.options;
    const voice = voices.find((v) => v.character === character);
    if (!tune || !hum || !voice) { ended(); return; }
    const [samples] = await Promise.all([this.options.piano(), this.players.load(voice.instrument)]);
    if (asked !== this.asked) return;
    const plan = planAudition(tune, voice, dials, hum);
    const start = this.context.currentTime + LEAD_S;
    const piano = new TuneVoice(this.context, plan.tune, samples, this.out, start, this.rng);
    piano.schedule(start + plan.seconds - plan.chordSeconds / 2, () => plan.chordSeconds);
    for (const turn of plan.turns) this.players.play({ ...turn, notes: turn.notes.map((n) => ({ ...n, at: n.at + start })) });
    const timer = setTimeout(() => {
      this.current = null;
      piano.dispose();
      ended();
    }, (LEAD_S + plan.seconds + RING_S) * 1000);
    this.current = { piano, timer };
  }

  stop(): void {
    this.asked++;
    if (!this.current) return;
    clearTimeout(this.current.timer);
    this.current.piano.fadeOut(CUT_S);
    this.players.stop(CUT_S);
    this.current = null;
  }
}
