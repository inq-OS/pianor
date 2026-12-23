/**
 * Each concept ladder's row as the player's card draws it (ft_0_10.AC13, d361): a dot per level, the reached ones and the
 * next, under the skill the ladder belongs to (ft_1_79). Pure.
 */
import type { Ladder } from './ladder.ts';

/** One ladder's row: its id and kind, a branch's mark (`C5`), the level reached and how many levels it has. */
export interface LadderRow {
  readonly id: string;
  readonly kind: Ladder['kind'];
  readonly mark?: string;
  readonly reached: number;
  readonly top: number;
  /** Of the levels reached, those earned by playing; the rest the placing round found (ft_1_74). */
  readonly earned: number;
}

/** Each ladder's row from the levels held and those of them earned by playing (all, when not given); a level above the ladder's top counts as its top. */
export function ladderRows(ladders: readonly Ladder[], levels: Readonly<Record<string, number>> | undefined, earned: Readonly<Record<string, number>> | undefined = levels): LadderRow[] {
  return ladders.map((ladder) => {
    const top = ladder.levels.length;
    const within = (level: number | undefined) => Math.max(0, Math.min(top, Math.floor(level ?? 0)));
    return { id: ladder.id, kind: ladder.kind, ...(ladder.branch ? { mark: ladder.branch.mark } : {}), top, reached: within(levels?.[ladder.id]), earned: Math.min(within(levels?.[ladder.id]), within(earned?.[ladder.id])) };
  });
}
