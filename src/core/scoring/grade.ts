import { DEFAULT_EVALUATION_RULES, foldScore, type EvaluationRules } from '../curriculum/evaluate';
import type { PlayStats } from '../judge/types';

/**
 * The grade of a pass, 0 to 1, that its stars and the accuracy part of its XP read (ft_0_10 reward signals). A Wait-mode
 * pass (no `timing`) is graded on pitch only: the notes right the first time. A Tempo-mode pass is graded by core_12's play
 * score (pitch 60, timing 30, tempo 10 by default), so playing on time and at speed earns stars too (AX-0).
 */
export function passGrade(result: PlayStats, tempoPercent: number, weights: EvaluationRules['weights'] = DEFAULT_EVALUATION_RULES.weights): number {
  if (result.timing === undefined) return result.accuracy;
  const totals = { notes: result.notes, firstTry: result.firstTryCorrect, onTime: result.timing.onTime };
  const grade = foldScore('tempo', tempoPercent, totals, { ...DEFAULT_EVALUATION_RULES, weights }) / 100;
  // the whole percent may round up to 100 over a missed note; the full grade, five stars, means every note right the first time
  return totals.firstTry < totals.notes ? Math.min(0.99, grade) : grade;
}
