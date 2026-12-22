import type { Chart } from '../chart';
import type { Medal } from '../learn/progress';
import { shareMedal } from './medal';
import type { TempoProgress } from './progress';
import type { AutotrainRules } from './rules';

/**
 * What the Tempo layer has painted on a piece (ft_1_35 rule 13), for the prize column, the book and the map: the piece's
 * metronome mark and each written bar's share of the target. Pure.
 */
export interface TempoRewards {
  /**
   * The metronome mark (♩ = N): at the tempo it was won at with its medal once won (`won`; a target below bronze wins it with
   * no medal), before that the target's, to earn.
   */
  mark: { bpm: number; medal: Medal | null; won: boolean };
  /** Per written bar: the share of the target it holds (0 to 1), and the medal of that share (gold at the target). */
  bars: { share: number; medal: Medal | null }[];
}

/** The rewards of `piece` from its Tempo progress (none: the layer not opened yet). */
export function tempoRewards(piece: Chart, progress: TempoProgress | undefined, rules: Pick<AutotrainRules, 'bronzeFrom' | 'silverFrom'>): TempoRewards {
  const target = progress?.target ?? 100;
  const written = piece.tempoMap[0]?.bpm ?? 120;
  const wonAt = progress?.wonAt;
  const won = wonAt !== undefined;
  const mark = { bpm: Math.max(1, Math.round((written * (wonAt ?? target)) / 100)), medal: won ? progress?.medal ?? null : null, won };
  const bars = piece.bars.map((_, b) => {
    const share = Math.min(1, (progress?.held[b] ?? 0) / target);
    return { share, medal: share > 0 ? shareMedal(share * 100, rules) : null };
  });
  return { mark, bars };
}
