import { pieceHeat, weakestSections } from '../analysis/barHeat';
import type { Chart } from '../chart';
import { printedBar } from '../chart/time';
import type { LearnProgress } from '../learn/progress';
import type { BarPlay } from '../progression/practiceLog';
import { MIN_TEMPO_PERCENT, startTempo } from './director';
import { soreBars } from './spots';

/**
 * What the teacher sets and reads of a player's Tempo layer per piece (ft_1_35 rules 10, 12, 18): the target, kept in the
 * Tempo progress, and the bars missed most. Pure; the teacher's piece page draws it.
 */

/** The player's target for the piece, percent of the written tempo: 100 unless the teacher set a lower one (rule 12). */
export function tempoTargetOf(progress: Pick<LearnProgress, 'tempo'>): number {
  return progress.tempo?.target ?? 100;
}

/**
 * `progress` with the target `percent`, whole and kept from the slowest tempo to 100 (rule 12). 100 is left out of the save.
 * A piece whose layer never opened gets its Tempo progress opened as the layer would open it, at most at the target; at 100
 * it needs none and is returned as it is.
 */
export function withTempoTarget(progress: LearnProgress, piece: Chart, percent: number): LearnProgress {
  const target = Math.max(MIN_TEMPO_PERCENT, Math.min(100, Math.round(percent)));
  const tempo = progress.tempo;
  if (tempo === undefined) return target === 100 ? progress : { ...progress, tempo: startTempo(piece, progress, null, target) };
  const next = { ...tempo };
  delete next.target;
  return { ...progress, tempo: target === 100 ? next : { ...next, target } };
}

/**
 * The bars missed most lately (ft_1_26.AC11), as printed bar numbers in order: the weakest sections of the practice log, as on
 * the Analyze screen, and the sore bars of the shared mistake record (ft_1_35 rule 10); `plays` are the piece's own, oldest first.
 */
export function missedMost(progress: Pick<LearnProgress, 'spots'>, plays: readonly BarPlay[], piece: Chart): number[] {
  const hot = weakestSections(pieceHeat(plays, piece.bars.length)).flatMap((s) => Array.from({ length: s.last - s.first + 1 }, (_, i) => s.first + i));
  return [...new Set([...hot, ...soreBars(progress.spots)])].sort((a, b) => a - b).map((bar) => printedBar(piece, bar));
}

/** A target `by` percent from `target`, kept whole from the slowest tempo to 100 (the teacher's steps, rule 12). */
export function stepTempoTarget(target: number, by: number): number {
  return Math.max(MIN_TEMPO_PERCENT, Math.min(100, Math.round(target + by)));
}
