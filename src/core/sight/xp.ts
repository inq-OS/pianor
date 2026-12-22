/**
 * First sight's XP (ft_1_49 rule 12): a counted passage pays by its level, its length (`SHORT_BARS` bars as one, twice as many
 * as two), the notes right on time and the pulse kept, at least 1; past the first passages of a day it pays a share of that (consistency over one long sitting, AX-1; nothing
 * is ever taken away); and a new best median of the latest passages at a level pays a bonus once (improvement from
 * evidence, AX-2.2). The numbers are in content/curriculum/progression.json. Pure.
 */
import { median } from '../median';
import type { ProgressionConfig } from '../progression/config';
import { rightShare, type SightRecord } from './log';

export interface SightXp {
  /** What the passage itself pays, after the day's share. */
  passage: number;
  /** True when the passage was past the day's full ones. */
  later: boolean;
  /** The new-best bonus, 0 without one. */
  gain: number;
  total: number;
}

/** The best median of `window` passages that any earlier moment of `shares` reached, or null when there were never that many. */
function bestMedian(shares: readonly number[], window: number): number | null {
  let best: number | null = null;
  for (let end = window; end <= shares.length; end++) {
    const m = median(shares.slice(end - window, end))!;
    if (best === null || m > best) best = m;
  }
  return best;
}

/** The shortest passage, which pays its level once; a longer one pays by its bars, as it is that much more reading. */
const SHORT_BARS = 4;

/**
 * The XP of a counted passage of `bars` bars at its frame's `level` with these shares (0 to 1) on `day`, after the counted passages of `history`
 * (oldest first, this one not among them).
 */
export function sightXp(passage: { level: number; bars: number; rightOnTime: number; pulse: number; day: string }, history: readonly SightRecord[], rules: ProgressionConfig['sight']): SightXp {
  const full = Math.max(1, Math.round(rules.perLevel * passage.level * (passage.bars / SHORT_BARS) * passage.rightOnTime * passage.pulse));
  const later = history.filter((r) => r.day === passage.day).length >= rules.fullPerDay;
  const paid = later ? Math.max(1, Math.round(full * rules.laterShare)) : full;
  const before = history.filter((r) => r.frame.level === passage.level).map(rightShare);
  const now = [...before, passage.rightOnTime];
  let gain = 0;
  if (now.length >= rules.gainWindow) {
    const best = bestMedian(before, rules.gainWindow);
    const latest = median(now.slice(-rules.gainWindow))!;
    if (best === null || latest > best) gain = rules.gainPerLevel * passage.level;
  }
  return { passage: paid, later, gain, total: paid + gain };
}
