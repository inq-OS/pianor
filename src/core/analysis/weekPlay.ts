import type { DayString, PieceId } from '../contracts';
import { dayNumber } from '../curriculum/evaluate';
import type { BarRange } from '../difficulty';
import type { BarPlay, PracticeLog } from '../progression/practiceLog';
import { HEAT, pieceHeat, weakestSections } from './barHeat';

/**
 * What a player played in the last days and how each bar went (ft_1_26.AC12): the first question of a lesson. Pure: a
 * function of the practice log.
 */

/** How a bar went: right the first time (nearly) always, missed, or missed about every other note or more. */
export type BarMark = 'right' | 'missed' | 'often';

/** From this heat on a bar was missed often. AX-3 provisional. */
const OFTEN = 0.5;

export interface PlayedPiece {
  readonly piece: PieceId;
  /** On how many of the days it was played. */
  readonly days: number;
  /** A mark for each of its bars, null for one not played in the days; empty for a piece this build does not hold. */
  readonly bars: readonly (BarMark | null)[];
  /** The bars missed most among them, the worst first (`weakestSections`). */
  readonly missed: readonly BarRange[];
}

/** `count` days up to and with `day`, oldest first. */
export function lastDays(day: DayString, count: number): DayString[] {
  const end = dayNumber(day);
  return Array.from({ length: count }, (_, i) => new Date((end - count + 1 + i) * 86_400_000).toISOString().slice(0, 10));
}

const markOf = (heat: number): BarMark => (heat < HEAT.minHeat ? 'right' : heat < OFTEN ? 'missed' : 'often');

/**
 * The pieces played on `days`, the one played on most of them first, then the one played last. A bar played in the days is
 * marked by the heat of all its plays, as the Analyze screen tints it; `barsOf` gives a piece's bars.
 */
export function playedLately(log: Pick<PracticeLog, 'bars'>, days: readonly DayString[], dayOf: (iso: string) => DayString, barsOf: (piece: PieceId) => number | undefined): PlayedPiece[] {
  const wanted = new Set(days);
  const pieces = new Map<PieceId, { plays: BarPlay[]; days: Set<DayString>; bars: Set<number>; last: number }>();
  log.bars.forEach((play, at) => {
    const piece = pieces.get(play.pieceId) ?? { plays: [], days: new Set(), bars: new Set(), last: -1 };
    pieces.set(play.pieceId, piece);
    piece.plays.push(play);
    const day = dayOf(play.at);
    if (!wanted.has(day)) return;
    piece.days.add(day);
    piece.bars.add(play.bar);
    piece.last = at;
  });
  return [...pieces]
    .filter(([, p]) => p.days.size > 0)
    .sort(([, a], [, b]) => b.days.size - a.days.size || b.last - a.last)
    .map(([piece, p]) => {
      const heat = pieceHeat(p.plays, barsOf(piece) ?? 0).map((h, bar) => (p.bars.has(bar) ? h : null));
      return { piece, days: p.days.size, bars: heat.map((h) => (h === null ? null : markOf(h))), missed: weakestSections(heat).map(({ first, last }) => ({ first, last })) };
    });
}
