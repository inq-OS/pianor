import { performanceRewards } from '../../core/learn/performance';
import { autotrainRulesFor } from '../../core/autotrain/rules';
import { tempoRewards } from '../../core/autotrain/prizes';
import type { Medal } from '../../core/learn/progress';
import { pieceClef } from '../../core/learn/route';
import type { GameContext } from '../context';
import type { Piece } from '../pieceList';
import type { Bitmap } from '../ui/pixel/bitmap';
import { barlinePrize, clefPrize, eyePrize, foxPrize, mendPrize, metronomePrize, signaturePrize, touchPrize } from './rewardNotes';

/** A prize of a piece as its small sign, by the stage or quest it is of. */
export interface PrizeSign {
  bitmap: Bitmap;
  name: string;
  kind: 'mend' | 'ear' | 'touch' | 'eye' | 'barline' | 'mark' | 'signature' | 'clef';
}

/** A stage's prize still on its way to its sign, which shows `before` until it lands. */
export interface ComingPrize {
  kind: 'barline' | 'mark' | 'signature' | 'clef';
  before: Medal | null;
}

/**
 * What the student won on `piece`, one sign a stage and quest, the same on the piece book's card and an old book's page: last
 * the clef of learning it (ft_1_32.AC21), in its medal once learned, an empty placeholder before; the others stand before it
 * once begun. None with learning off.
 */
export function prizeSigns({ profiles, flags }: GameContext, piece: Piece, coming: ComingPrize | null = null): PrizeSign[] {
  if (!flags.learn) return [];
  const kept = profiles.learnProgressOf(piece.chart.id), kind = coming?.kind;
  const medal = kind === 'clef' ? coming!.before : pieceClef(piece.chart, kept, profiles.learnSettings, profiles.practiceFor(piece.chart.id));
  const signs: PrizeSign[] = [{ bitmap: clefPrize(medal), name: `clefPrize:${medal ?? 'empty'}`, kind: 'clef' }];
  // Pulse's time signature before the clef once Pulse was played on the piece (ft_1_64 rule 9): its outline, then its medal
  const meter = piece.chart.meterMap[0];
  if (kept.pulse && meter) {
    const sig = kind === 'signature' ? coming!.before : kept.pulse.signature ?? null;
    signs.unshift({ bitmap: signaturePrize(meter.num, meter.den, sig), name: `signaturePrize:${sig ?? 'empty'}`, kind: 'signature' });
  }
  // Tempo's metronome mark before them once the layer was opened on the piece (ft_1_35 rule 13): its outline, then its medal
  if (kept.tempo) {
    const mark = tempoRewards(piece.chart, kept.tempo, autotrainRulesFor(profiles.learnSettings)).mark;
    const shown = kind === 'mark' ? { ...mark, medal: coming!.before, won: coming!.before !== null } : mark;
    const state = shown.medal ?? (shown.won ? 'won' : 'empty');
    signs.unshift({ bitmap: metronomePrize(shown.bpm, shown.medal, shown.won), name: `metronomePrize:${state}`, kind: 'mark' });
  }
  // Performance's final barline before them once a run was played (ft_1_67 rule 8): its outline, then the stage's medal
  if (kept.performance) {
    const barline = kind === 'barline' ? coming!.before : performanceRewards(kept.performance).barline.medal;
    signs.unshift({ bitmap: barlinePrize(barline), name: `barlinePrize:${barline ?? 'empty'}`, kind: 'barline' });
  }
  return [...questSigns(profiles, piece), ...signs];
}

/** The side quests' prizes, outside the stages' (ft_1_68): the Mend quest's note, the Ear quest's fox, Touch's sign, then First sight's eye, each an outline once begun. */
function questSigns(profiles: GameContext['profiles'], piece: Piece): PrizeSign[] {
  const kept = profiles.learnProgressOf(piece.chart.id), signs: PrizeSign[] = [];
  const state = (won: boolean) => (won ? 'won' : 'empty');
  // the Mend quest's note once a round of it was played (ft_1_68 rule 6)
  if (kept.mend && kept.mend.rounds > 0) {
    const won = kept.quests?.mend !== undefined;
    signs.push({ bitmap: mendPrize(won), name: `mendPrize:${state(won)}`, kind: 'mend' });
  }
  // the Ear quest's fox once a round of it was played (rule 4)
  if (kept.ear && kept.ear.rounds > 0) {
    const won = kept.quests?.ear !== undefined;
    signs.push({ bitmap: foxPrize(won), name: `foxPrize:${state(won)}`, kind: 'ear' });
  }
  // the Touch quest's sign once a run of it was played (rule 3)
  if (kept.touch?.played) {
    const won = kept.quests?.touch !== undefined;
    signs.push({ bitmap: touchPrize(won, kept.touch.medal ?? null), name: `touchPrize:${state(won)}`, kind: 'touch' });
  }
  // the eye once a passage of the piece was counted (rule 2)
  const sightWon = kept.quests?.firstSight !== undefined;
  if (sightWon || profiles.sightLog.passages.some((r) => r.focus === `piece-${piece.chart.id}`)) {
    signs.push({ bitmap: eyePrize(sightWon), name: `eyePrize:${state(sightWon)}`, kind: 'eye' });
  }
  return signs;
}

/** Whether the student has played, begun to learn or read at sight any of `piece`: an old book's page shows no sign of one never touched. */
export function everPlayed(context: GameContext, piece: Piece): boolean {
  const { profiles } = context, { id } = piece.chart;
  return profiles.recordFor(id) != null || profiles.learnProgressOf(id).lastDay !== null || prizeSigns(context, piece).length > 1;
}
