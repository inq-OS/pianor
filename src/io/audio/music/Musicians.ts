import { mulberry32 } from '../../../core/random';
import { MS_PER_SECOND } from '../../../core/chart';
import type { VoiceInstrument, VoiceNote } from '../../../core/sound/sceneVoices';
import type { MusiciansSound } from '../../audio';
import { ScenePlayers } from './ScenePlayers';

/** Seconds a part takes to fall silent when the band stops. */
const STOP_S = 0.15;

/**
 * The musicians of the student's band playing their parts in time (ft_1_83): the instruments of the scene's voices, on players of
 * their own, so the quiet music and its silences never touch them. Nothing is fetched before the first `load`.
 */
export class Musicians implements MusiciansSound {
  private readonly players: ScenePlayers;

  constructor(context: AudioContext, output: AudioNode, fetchNote: (instrument: VoiceInstrument, midi: number) => Promise<ArrayBuffer>) {
    this.players = new ScenePlayers(context, output, fetchNote, mulberry32(1));
  }

  load(instrument: VoiceInstrument): Promise<void> {
    return this.players.load(instrument);
  }

  has(instrument: VoiceInstrument): boolean {
    return this.players.has(instrument);
  }

  play(instrument: VoiceInstrument, notes: readonly VoiceNote[], atMs: number): void {
    if (notes.length > 0) this.players.play({ character: instrument, instrument, notes: notes.map((note) => ({ ...note, at: note.at + atMs / MS_PER_SECOND })) });
  }

  stop(): void {
    this.players.stop(STOP_S);
  }
}
