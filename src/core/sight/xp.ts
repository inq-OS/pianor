/**
<<<<<<< HEAD
 * First sight's XP (ft_1_49 rule 12): a counted passage pays by its level, its length (`SHORT_BARS` bars as one, twice as many
 * as two), the notes right on time and the pulse kept, at least 1; past the first passages of a day it pays a share of that (consistency over one long sitting, AX-1; nothing
=======
 * First sight's XP (ft_1_49 rule 12): a counted passage pays by its level (a passage like a piece by what its own music
 * asks, `readLevel`), the notes right on time and the pulse kept,
 * at least 1; past the first passages of a day it pays a share of that (consistency over one long sitting, AX-1; nothing
>>>>>>> origin/main
 * is ever taken away); and a new best median of the latest passages at a level pays a bonus once (improvement from
 * evidence, AX-2.2). The numbers are in content/curriculum/progression.json. Pure.
 */
import type { Chart } from '../chart';
import { median } from '../median';
import type { ProgressionConfig } from '../progression/config';
import { PAY_RULER, payScore } from '../progression/payRuler';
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

/**
 * The level a passage's music is worth: its score on the pay ruler, without its length, set against what the levels' own
 * passages score (`levelScores`), between two levels in proportion. A passage like a piece is paid by this: its frame says
 * nothing of the music, and the piece's level is a tag.
 */
export function readLevel(chart: Chart, levelScores: readonly number[]): number {
  const score = payScore(chart) - PAY_RULER.piece.length * Math.log2(Math.max(1, chart.bars.length / 4));
  const above = levelScores.findIndex((s) => s >= score);
  if (above === 0) return 1;
  if (above < 0) return levelScores.length;
  const [low, high] = [levelScores[above - 1]!, levelScores[above]!];
  return above + (score - low) / (high - low);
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
<<<<<<< HEAD
 * The XP of a counted passage of `bars` bars at its frame's `level` with these shares (0 to 1) on `day`, after the counted passages of `history`
 * (oldest first, this one not among them).
 */
export function sightXp(passage: { level: number; bars: number; rightOnTime: number; pulse: number; day: string }, history: readonly SightRecord[], rules: ProgressionConfig['sight']): SightXp {
  const full = Math.max(1, Math.round(rules.perLevel * passage.level * (passage.bars / SHORT_BARS) * passage.rightOnTime * passage.pulse));
=======
 * The XP of a counted passage at its frame's `level` with these shares (0 to 1) on `day`, after the counted passages of `history`
 * (oldest first, this one not among them). `worth` is the level it pays as, the frame's where it is left out.
 */
export function sightXp(passage: { level: number; worth?: number; rightOnTime: number; pulse: number; day: string }, history: readonly SightRecord[], rules: ProgressionConfig['sight']): SightXp {
  const worth = passage.worth ?? passage.level;
  const full = Math.max(1, Math.round(rules.perLevel * worth * passage.rightOnTime * passage.pulse));
>>>>>>> origin/main
  const later = history.filter((r) => r.day === passage.day).length >= rules.fullPerDay;
  const paid = later ? Math.max(1, Math.round(full * rules.laterShare)) : full;
  const before = history.filter((r) => r.frame.level === passage.level).map(rightShare);
  const now = [...before, passage.rightOnTime];
  let gain = 0;
  if (now.length >= rules.gainWindow) {
    const best = bestMedian(before, rules.gainWindow);
    const latest = median(now.slice(-rules.gainWindow))!;
    if (best === null || latest > best) gain = Math.round(rules.gainPerLevel * Math.min(worth, passage.level));
  }
  return { passage: paid, later, gain, total: paid + gain };
}
