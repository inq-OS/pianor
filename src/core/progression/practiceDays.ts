import type { DayString } from '../contracts';
import type { BarPlay, PracticeLog } from './practiceLog';

/** The days on which the player practised a piece, by the log; the auto-player's plays (ft_1_57) are not theirs. Pure. */

type DayOf = (iso: string) => DayString;
type Kept = Pick<PracticeLog, 'coldBars' | 'wholePlays' | 'droppedDays'>;

/** The days of `pieceId` whose bars the log dropped: as kept, else (an older save) those its first plays and whole plays still tell. */
function droppedDaysOf(log: Kept, pieceId: string, dayOf: DayOf): readonly DayString[] {
  const kept = log.droppedDays?.[pieceId];
  if (kept) return kept;
  const plays = [...(log.coldBars ?? []), ...(log.wholePlays ?? []).filter((play) => !play.auto)];
  return [...new Set(plays.filter((play) => play.pieceId === pieceId).map((play) => dayOf(play.at)))];
}

/** What `log.droppedDays` becomes when the bars `gone` leave the log: each of their days once. */
export function droppedDays(log: Kept, gone: Iterable<BarPlay>, dayOf: DayOf): NonNullable<PracticeLog['droppedDays']> {
  const out: Record<string, DayString[]> = { ...log.droppedDays };
  for (const play of gone) {
    if (play.auto) continue;
    const days = droppedDaysOf({ ...log, droppedDays: out }, play.pieceId, dayOf), day = dayOf(play.at);
    out[play.pieceId] = days.includes(day) ? [...days] : [...days, day];
  }
  return out;
}

/** On how many days the player practised the piece `pieceId` (ft_1_62 rule 10): it never falls, whatever the log's caps drop. */
export function practiceDays(log: PracticeLog, pieceId: string, dayOf: DayOf): number {
  const kept = log.bars.filter((play) => play.pieceId === pieceId && !play.auto).map((play) => dayOf(play.at));
  return new Set([...droppedDaysOf(log, pieceId, dayOf), ...kept]).size;
}
