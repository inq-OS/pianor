/**
 * Where a passage is above a student (program-difficulty section 4.2, core_22 rule 12): for each ladder whose demand is
 * higher than the student's level on it, by how many levels. What the gap bonus of ft_0_10 reads (d356): a reward that
 * needs certainty reads the demand, never the load. Pure.
 */

/** One ladder a passage is above a student on. */
export interface Stretch {
  readonly ladder: string;
  /** Levels above the student's: at least 1. */
  readonly by: number;
}

/**
 * The ladders `demand` is above `levels` on, the widest gap first (equal gaps in the demand's order). A ladder the student
 * has no level on counts from 0; a ladder the passage holds nothing of (demand 0) never stretches.
 */
export function stretch(demand: Readonly<Record<string, number>>, levels: Readonly<Record<string, number>>): Stretch[] {
  return Object.entries(demand)
    .map(([ladder, level]) => ({ ladder, by: level - (levels[ladder] ?? 0) }))
    .filter((s) => s.by > 0)
    .sort((a, b) => b.by - a.by);
}
