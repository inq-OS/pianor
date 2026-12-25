import type { PieceId } from '../contracts';
import type { Hand } from '../learn/plan';
import type { BarPlay, PracticeLog } from './practiceLog';

/**
 * Whether the notes of a bar are still read, or played by heart (ft_1_51 rule 1). A piece played again and again is kept by the
 * hand and the ear: a right key then says nothing of the staff, so only a bar's first plays tell how well the student reads.
 * `AX-3 provisional:` how many, from simulated students (core_22 rule 14).
 */
export const TIMES_READ = 2;

const HANDS: readonly Hand[] = ['LH', 'RH'];

/**
 * By bar of `pieceId` as written, whether the hands with notes in it still read it: one of them has played it fewer than
 * `TIMES_READ` times by the student's own log. A hand that rests in the bar is never logged there, so it must not be asked
 * about. A play kept without its hands counts for both, and a run stopped in the bar by the share of its notes it got to, so
 * a hard note does not use up the notes after it. Pure.
 */
export function barsStillRead(log: PracticeLog, pieceId: PieceId): (bar: number, hands: readonly Hand[]) => boolean {
  const times = new Map<string, number>();
  const played = (bar: number, by: readonly Hand[], count: number) => {
    for (const hand of by) times.set(`${hand}${bar}`, (times.get(`${hand}${bar}`) ?? 0) + count);
  };
  for (const cold of log.coldBars ?? []) if (cold.pieceId === pieceId) played(cold.bar, cold.hand ? [cold.hand] : HANDS, cold.plays ?? 1);
  for (const play of log.bars) {
    if (play.pieceId !== pieceId || play.auto || play.notes === 0) continue;
    const by = HANDS.filter((hand) => play.hands?.[hand] !== undefined);
    played(play.bar, by.length > 0 ? by : HANDS, Math.min(1, (play.firstTry + play.misses.length) / play.notes));
  }
  return (bar, hands) => (hands.length > 0 ? hands : HANDS).some((hand) => (times.get(`${hand}${bar}`) ?? 0) < TIMES_READ);
}

/** Of one play's `bars`, already in the log, those the student still read when it began, by the hands that played them; the auto-player reads none. */
export function barsReadIn(log: PracticeLog, bars: readonly BarPlay[]): BarPlay[] {
  const began = Math.min(...bars.map((b) => Date.parse(b.at)));
  const first = bars[0];
  if (!first) return [];
  const reads = barsStillRead({ ...log, bars: log.bars.filter((b) => Date.parse(b.at) < began) }, first.pieceId);
  return bars.filter((b) => !b.auto && reads(b.bar, HANDS.filter((hand) => b.hands?.[hand] !== undefined)));
}
