/**
 * The player level (ft_0_10.AC13, d361): the sum of the student's levels on the concept ladders, and each ladder's row as
 * the player's card draws it (a dot per level, the reached ones and the next). XP keeps its own rank (ft_1_09). Pure.
 */
import type { Ladder } from './ladder.ts';

/** One ladder's row: its id and kind, a branch's mark (`C5`), the level reached and how many levels it has. */
export interface LadderRow {
  readonly id: string;
  readonly kind: Ladder['kind'];
  readonly mark?: string;
  readonly reached: number;
  readonly top: number;
}

/** Each ladder's row from the profile's levels (`ladderLevels`); a level above the ladder's top counts as its top. */
export function ladderRows(ladders: readonly Ladder[], levels: Readonly<Record<string, number>> | undefined): LadderRow[] {
  return ladders.map((ladder) => {
    const top = ladder.levels.length;
    return { id: ladder.id, kind: ladder.kind, ...(ladder.branch ? { mark: ladder.branch.mark } : {}), top, reached: Math.max(0, Math.min(top, Math.floor(levels?.[ladder.id] ?? 0))) };
  });
}

/** The player level: the sum of the levels reached on the ladders' rows. */
export function playerLevel(rows: readonly LadderRow[]): number {
  return rows.reduce((sum, row) => sum + row.reached, 0);
}
