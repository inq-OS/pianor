import type { Stars } from '../scoring/stars';
import type { ProgressionConfig } from './config';
import { loadModifierTable } from './modifiers';
import type { Attempt } from './profile';
import { applyHelpFactors, computeXp } from './xp';

/**
 * The rules in force for a piece's XP until each attempt saved its own (`pieceXp`, ft_0_10 reward signals): the numbers of
 * content/curriculum/progression.json, modifiers.json and the star limits then, frozen here so a later change to those files never lowers
 * a piece's XP (AX-1.1). Never edit these numbers.
 */
const FROZEN: Omit<ProgressionConfig, 'sight'> = {
  schemaVersion: 1,
  xp: { completion: 20, accuracy: 30, firstTimeBonus: 20, improvementPerStar: 15, replayFactor: 0.3, hintDiscount: { noteNames: 0.4, fingers: 0.4 }, bothHandsMaxBonus: 0.5, consistencyBonus: 0 },
  stats: { window: 60, goodAccuracy: 0.9, goodTimingScore: 70, allowHints: false },
  // first sight (ft_1_49) did not exist then and takes no part in a piece's XP; the field is here only because the config type requires it
  sight: { perLevel: 5, fullPerDay: 5, laterShare: 0.5, gainPerLevel: 5, gainWindow: 10 },
  levels: [0, 1],
  pieceLevels: [0, 1],
  modifiers: loadModifierTable({
    schemaVersion: 1,
    full: { factor: 1 },
    helps: { noteNames: { factor: 0.6 }, fingerNumbers: { factor: 0.8 }, litKey: { factor: 0.6 }, onScreenKeyboard: { factor: 0.95 }, metronome: { factor: 0.95 } },
  }),
};

/** The star limits then (three from 95 %, two from 75 %), frozen with the numbers. */
const frozenStars = (accuracy: number): Stars => (accuracy >= 0.95 ? 3 : accuracy >= 0.75 ? 2 : 1);

/** The XP an attempt saved without `pieceXp` earned its piece, by the frozen rules of its time on the history before it. Pure. */
export function legacyPieceXp(a: Pick<Attempt, 'result' | 'helps' | 'litKeyLate'>, previous: { completions: number; bestStars: 0 | Stars }): number {
  const xp = computeXp(a.result, previous, FROZEN, frozenStars);
  if (a.helps.length === 0) return xp.total;
  return applyHelpFactors(xp.total, a.helps, FROZEN.modifiers!, a.litKeyLate === true);
}
