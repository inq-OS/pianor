import { MS_PER_SECOND } from '../../core/chart';
import type { VoiceInstrument } from '../../core/sound/sceneVoices';
import type { MusiciansSound } from '../../io/audio';
import type { TuneSound } from '../preview/ChartPlayer';

const LOUDEST = 127;

/**
 * A musician of the island in the piano's place (ft_1_83), for whoever plays a tune key by key: a note is handed over once its end is
 * known, since a breath or a bow needs its length.
 */
export function musicianKeys(musicians: Pick<MusiciansSound, 'play' | 'stop'>, instrument: VoiceInstrument): TuneSound {
  const struck = new Map<number, { readonly velocity: number; readonly atMs: number }>();
  return {
    noteOn: (midi, velocity, atMs) => {
      if (atMs !== undefined) struck.set(midi, { velocity, atMs });
    },
    noteOff: (midi, atMs) => {
      const from = struck.get(midi);
      struck.delete(midi);
      if (from && atMs !== undefined) musicians.play(instrument, [{ midi, at: 0, length: (atMs - from.atMs) / MS_PER_SECOND, level: from.velocity / LOUDEST, slur: false, slide: 0 }], from.atMs);
    },
    allNotesOff: () => {
      struck.clear();
      musicians.stop();
    },
  };
}
