/**
 * What the teacher's statistics page shows of one curriculum piece (ft_1_26.AC5): the plays in the window she chose with
 * their mean, median, spread and histogram, how each hand does in them, and the trend with its band to the deadline. The
 * trend and the level are the Homework list's own (`pieceStatus`), so the two pages never say different things: the window
 * of plays or days narrows the numbers only, the mode and the tempo narrow the trend too.
 */
import type { DayString, Hand } from '../contracts';
import type { Curriculum, CurriculumPiece } from './curriculum';
import { dailyTrend, dayNumber, levelMode, pieceStatus, scoreStats, selectPlays, type EvaluationRules, type PlayWindow, type ScoreStats } from './evaluate';
import type { LevelMode, PieceStatus, PlayResult } from './play';

/** The windows offered: the last plays a level is measured from, the last two weeks, or every play kept. */
export const STATS_WINDOWS = ['plays10', 'days14', 'all'] as const;
export const STATS_MODES = ['both', 'wait', 'tempo'] as const satisfies readonly LevelMode[];
/** The least tempo a play counts at, percent of the written one; 0 for every play. AX-3 provisional. */
export const STATS_TEMPOS = [0, 75, 100] as const;

export interface StatsChoice {
  readonly window: (typeof STATS_WINDOWS)[number];
  readonly mode: LevelMode;
  readonly minTempo: (typeof STATS_TEMPOS)[number];
}

const WINDOW: Readonly<Record<StatsChoice['window'], PlayWindow>> = {
  plays10: { lastPlays: 10 },
  days14: { lastDays: 14 },
  all: {},
};

/** What the page opens on: the last ten plays in the mode the piece's level is measured in, at any tempo. */
export function firstChoice(plays: readonly PlayResult[], piece: string): StatsChoice {
  return { window: 'plays10', mode: levelMode(plays, piece) ?? 'both', minTempo: 0 };
}

export interface HandShare {
  /** Notes right the first time, percent. */
  readonly right: number;
  /** Notes on time, percent; null without a play in Tempo mode. */
  readonly onTime: number | null;
}

export interface PieceStatistics {
  readonly status: PieceStatus;
  /** Every play the mode and tempo keep, oldest first, and whether the window counts it. */
  readonly plays: readonly { readonly day: number; readonly score: number; readonly counted: boolean }[];
  readonly stats: ScoreStats;
  readonly hands: Readonly<Partial<Record<Hand, HandShare>>>;
  readonly today: number;
  readonly deadline: number;
  /** The trend from its first practice day to the deadline (to today when that is past), with its band after the last play. */
  readonly trend: { readonly from: number; readonly to: number; readonly start: number; readonly end: number; readonly bandFrom: number; readonly spread: number } | null;
}

function handShare(plays: readonly PlayResult[], hand: Hand): HandShare | null {
  let notes = 0, first = 0, timed = 0, onTime = 0;
  for (const play of plays) {
    const h = play.hands[hand];
    if (h === undefined) continue;
    notes += h.notes;
    first += h.firstTry;
    if (play.mode !== 'tempo') continue;
    timed += h.notes;
    onTime += h.onTime ?? 0;
  }
  if (notes === 0) return null;
  return { right: Math.round((100 * first) / notes), onTime: timed === 0 ? null : Math.round((100 * onTime) / timed) };
}

export function pieceStatistics(
  cp: CurriculumPiece,
  plays: readonly PlayResult[],
  today: DayString,
  curriculum: Pick<Curriculum, 'base'>,
  rules: EvaluationRules,
  choice: StatsChoice,
): PieceStatistics {
  const kept: PlayWindow = { mode: choice.mode, ...(choice.minTempo > 0 ? { minTempoPercent: choice.minTempo } : {}) };
  const all = selectPlays(plays, cp.piece, kept);
  const counted = selectPlays(plays, cp.piece, { ...kept, ...WINDOW[choice.window], today });
  const inWindow = new Set(counted);
  const status = pieceStatus(cp, plays, today, curriculum, rules, kept);
  const now = dayNumber(today), deadline = dayNumber(cp.deadline);
  // the trend stands wherever the list shows a prediction, and only there
  const fit = status.predicted === null ? null : dailyTrend(all, rules);
  const to = Math.max(now, deadline);
  const hands: Partial<Record<Hand, HandShare>> = {};
  for (const hand of ['right', 'left'] as const) {
    const share = handShare(counted, hand);
    if (share !== null) hands[hand] = share;
  }
  return {
    status,
    plays: all.map((p) => ({ day: dayNumber(p.day), score: p.score, counted: inWindow.has(p) })),
    stats: scoreStats(counted.map((p) => p.score)),
    hands,
    today: now,
    deadline,
    trend: fit === null ? null : {
      from: fit.firstDay, to, start: fit.intercept + fit.slope * fit.firstDay, end: fit.intercept + fit.slope * to,
      bandFrom: fit.lastDay, spread: status.spread ?? 0,
    },
  };
}
