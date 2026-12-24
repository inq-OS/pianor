/**
 * The plays of the practice log as `PlayResult`s (core_12). Each hand's measure is summed from the bars' per-hand
 * shares (core_12.AC2); a play with a bar kept before those existed has no hands (`hands: {}`). The score is folded from the
 * bars' totals either way. Whole plays whose bars the log's cap dropped are read from their summaries (`wholePlays`).
 */
import { PLAYED_WELL } from '../analysis/sectionPlan';
import type { DayString, Hand, PieceId } from '../contracts';
import { barRuns, summarize } from '../progression/playRuns';
import type { BarPlay, HandBar, PlaySummary, PracticeLog } from '../progression/practiceLog';
import { foldScore, type EvaluationRules } from './evaluate';
import type { HandMeasure, PlayResult } from './play';

/**
 * The whole-piece plays of `piece` still in the log's bars, as runs of bars, oldest first (see `playResultsFromLog`). A play
 * that went back to an earlier bar and played on to the end is one play (`barRuns`).
 */
export function wholePiecePlays(log: PracticeLog, piece: PieceId, barCount: number): BarPlay[][] {
  return barRuns(log.bars, piece, barCount)
    .filter((run) => run.bars[0]!.bar === 0 && run.bars[run.bars.length - 1]!.bar === barCount - 1)
    .map((run) => [...run.bars]);
}

/**
 * Every whole play of `piece`, oldest first, as summaries: those whose bars the cap dropped (`wholePlays`) and those still
 * in the bars. A run in the bars that began before the cut is never read twice: its first bar is gone, so it is not whole.
 */
function wholePlays(log: PracticeLog, piece: PieceId, barCount: number): PlaySummary[] {
  const kept = (log.wholePlays ?? []).filter((s) => s.pieceId === piece && s.lastBar === barCount - 1);
  const inBars = barRuns(log.bars, piece, barCount)
    .filter((run) => run.bars[0]!.bar === 0 && run.bars[run.bars.length - 1]!.bar === barCount - 1)
    .map(summarize);
  return [...kept, ...inBars];
}

const HAND_OF = { RH: 'right', LH: 'left' } as const satisfies Record<'RH' | 'LH', Hand>;

/**
 * Each hand's measure of a play (A.11 `HandMeasure`) from its summed shares: notes and first tries; in Tempo mode the notes on
 * time and the mean and standard deviation of the onset deviations in ticks, in Wait mode those of the interval errors in ms,
 * exact from the count, sum and sum of squares. Empty when a bar had no per-hand shares.
 */
function handMeasures(hands: PlaySummary['hands']): PlayResult['hands'] {
  if (hands === undefined) return {};
  const out: Partial<Record<Hand, HandMeasure>> = {};
  for (const key of ['RH', 'LH'] as const) {
    const h: HandBar | undefined = hands[key];
    if (h === undefined) continue;
    const onsets = spreadOf(h.onsets);
    const intervals = spreadOf(h.intervals);
    out[HAND_OF[key]] = {
      notes: h.notes,
      firstTry: h.firstTry,
      ...(h.onTime !== undefined ? { onTime: h.onTime } : {}),
      ...(onsets ? { onsetMeanTicks: onsets.mean, onsetSpreadTicks: onsets.spread } : {}),
      ...(intervals ? { intervalMeanMs: intervals.mean, intervalSpreadMs: intervals.spread } : {}),
    };
  }
  return out;
}

/** Mean and standard deviation from a count, sum and sum of squares; null with no values. */
function spreadOf(s: { readonly n: number; readonly sum: number; readonly sumSq: number } | undefined): { mean: number; spread: number } | null {
  if (s === undefined || s.n <= 0) return null;
  const mean = s.sum / s.n;
  return { mean, spread: Math.sqrt(Math.max(0, s.sumSq / s.n - mean * mean)) };
}

/**
 * The clean plays of `piece` that ended after `since` (an ISO time): whole-piece plays with every note right the first time
 * (ft_1_25.AC3, ft_1_21.AC13: the cool-down after a lost tug); timing is not asked, as the judge is pitch first.
 */
export function cleanPlaysSince(log: PracticeLog, piece: PieceId, barCount: number, since: string): number {
  const from = Date.parse(since);
  return wholePlays(log, piece, barCount).filter((p) => Date.parse(p.at) > from && p.clean).length;
}

/** The local day of every whole clean play of `piece` (every note right first try, no wrong key), oldest first (ft_1_22.AC5). */
export function cleanPlayDays(log: PracticeLog, piece: PieceId, barCount: number, dayOf: (iso: string) => DayString): DayString[] {
  return wholePlays(log, piece, barCount).filter((p) => p.clean).map((p) => dayOf(p.at));
}

/**
 * The local day of every whole play of `piece` played well (d362): at least `PLAYED_WELL.accuracy` of its notes right the
 * first time and, in Tempo mode, as large a share on time as `PLAYED_WELL.timingScore` asks of a bar; the auto-player's
 * plays never count. Oldest first.
 */
export function wellPlayDays(log: PracticeLog, piece: PieceId, barCount: number, dayOf: (iso: string) => DayString): DayString[] {
  const well = (p: PlaySummary) =>
    p.auto !== true && p.notes > 0 && p.firstTry / p.notes >= PLAYED_WELL.accuracy && (p.mode === 'wait' || (p.onTime / p.notes) * 100 >= PLAYED_WELL.timingScore);
  return wholePlays(log, piece, barCount).filter(well).map((p) => dayOf(p.at));
}

/** The first whole play of `piece` on each day, with the share of its notes right first try, oldest first; never the auto-player's (ft_1_22.AC17). */
export function firstPlaysOfDays(log: PracticeLog, piece: PieceId, barCount: number, dayOf: (iso: string) => DayString): { day: DayString; share: number }[] {
  const shares = new Map<DayString, number>();
  for (const play of wholePlays(log, piece, barCount)) {
    const day = dayOf(play.at);
    if (play.auto !== true && play.notes > 0 && !shares.has(day)) shares.set(day, play.firstTry / play.notes);
  }
  return [...shares].map(([day, share]) => ({ day, share }));
}

/**
 * Every whole-piece play of `piece` that reached its last bar (`barCount - 1`), oldest first. A play is a run of bars with
 * the same mode and tempo and no section, starting at bar 0, each bar the next one or one played again (`barRuns`); a run
 * stopped early is not a play of the piece. A play that went back keeps how often as `restarts`, and its score counts every
 * bar played, the ones played again too (AX-1). `dayOf` turns a bar's ISO time into the player's local day.
 */
export function playResultsFromLog(
  log: PracticeLog,
  piece: PieceId,
  barCount: number,
  dayOf: (iso: string) => DayString,
  rules: EvaluationRules,
): PlayResult[] {
  return wholePlays(log, piece, barCount).map((p) => ({
    piece,
    day: dayOf(p.at),
    at: Date.parse(p.at),
    mode: p.mode,
    tempoPercent: p.tempoPercent,
    hands: handMeasures(p.hands),
    score: foldScore(p.mode, p.tempoPercent, p, rules),
    ...(p.restarts > 0 ? { restarts: p.restarts } : {}),
  }));
}

/**
 * The play score (core_12, 0 to 100) of one run of bars, folded from the bars' totals in the mode and tempo of its last bar;
 * timing is the notes on time (`barOnTime`), as in `playScore`.
 */
export function runScore(run: readonly BarPlay[], rules: EvaluationRules): number {
  const s = summarize({ bars: run, restarts: 0 });
  return foldScore(s.mode, s.tempoPercent, s, rules);
}
