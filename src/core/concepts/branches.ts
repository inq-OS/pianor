/**
 * The reading ladder as branches (core_22 rule 19, d374): a short ladder per hand position, each a ladder of its own of kind
 * `reading`, so a passage's demand and the student's level are kept per branch and one high note raises only its own. What
 * holds over all of them together is read here. Pure.
 */
import { levelItems, itemDemand } from './studentLevel.ts';
import type { Ladder } from './ladder.ts';

/** The reading branches among the ladders, in the order they are taught. */
export function readingBranches(ladders: readonly Ladder[]): Ladder[] {
  return ladders.filter((l) => l.kind === 'reading').sort((a, b) => (a.branch?.order ?? 0) - (b.branch?.order ?? 0));
}

/** Whether the levels hold all a branch grows from. */
export function branchOpen(ladder: Ladder, levels: Readonly<Record<string, number>>): boolean {
  return Object.entries(ladder.branch?.after ?? {}).every(([id, level]) => (levels[id] ?? 0) >= level);
}

/** The branch and level that read both staves at once; null where none does. */
export function bothStavesAt(ladders: readonly Ladder[]): { readonly ladder: string; readonly level: number } | null {
  for (const ladder of readingBranches(ladders)) {
    const at = ladder.levels.find((l) => l.rule.kind === 'reading' && l.rule.bothStaves === true);
    if (at) return { ladder: ladder.id, level: at.level };
  }
  return null;
}

/** The practice record's items a student at these levels has met on the branches. */
export function branchItems(branches: readonly Ladder[], levels: Readonly<Record<string, number>>): Set<string> {
  return new Set(branches.flatMap((l) => [...levelItems(l, levels[l.id] ?? 0)]));
}

/** The first branch, in teaching order, that adds an item (`note:60`), and its level there; null when none does. */
export function branchDemand(branches: readonly Ladder[], item: string): { readonly ladder: string; readonly level: number } | null {
  for (const ladder of readingBranches(branches)) {
    const level = itemDemand(ladder, item);
    if (level !== null) return { ladder: ladder.id, level };
  }
  return null;
}

/**
 * What the gap rule weighs a note by (ft_0_10.AC12): the level it needs on its branch and how far the student is. A note
 * above the student counts its own branch only; a note already read counts every level reached after it in teaching order,
 * so an easy note pays less the more the student reads, on whatever branch.
 */
export function readingGap(branches: readonly Ladder[], levels: Readonly<Record<string, number>>, item: string): { readonly student: number; readonly demand: number } | null {
  const at = branchDemand(branches, item);
  if (!at) return null;
  const student = levels[at.ladder] ?? 0;
  if (student < at.level) return { student, demand: at.level };
  const order = readingBranches(branches);
  const later = order.slice(order.findIndex((l) => l.id === at.ladder) + 1);
  return { student: student + later.reduce((sum, l) => sum + (levels[l.id] ?? 0), 0), demand: at.level };
}

/**
 * Where a demand lies on the branches taken as one line in teaching order: the furthest branch it asks for, its level there
 * and that level's place on the line (0 levels before the first); null for a passage that reads nothing.
 */
export function furthestReading(ladders: readonly Ladder[], demand: Readonly<Record<string, number>>): { readonly ladder: Ladder; readonly level: number; readonly place: number } | null {
  let before = 0;
  let furthest: { ladder: Ladder; level: number; place: number } | null = null;
  for (const ladder of readingBranches(ladders)) {
    const level = demand[ladder.id] ?? 0;
    if (level > 0) furthest = { ladder, level, place: before + level };
    before += ladder.levels.length;
  }
  return furthest;
}
