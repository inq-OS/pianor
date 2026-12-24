import type { PracticeLog } from './practiceLog';

/**
 * On how many days the piece `pieceId` was practised (ft_1_62 rule 10): the days of its bar plays, and of the first plays and
 * whole plays the log keeps of those it dropped. `dayOf` turns a play's ISO time into the player's local day. Pure.
 */
export function practiceDays(log: PracticeLog, pieceId: string, dayOf: (at: string) => string): number {
  const plays: readonly { readonly at: string; readonly pieceId: string }[] = [...log.bars, ...(log.coldBars ?? []), ...(log.wholePlays ?? [])];
  return new Set(plays.filter((play) => play.pieceId === pieceId).map((play) => dayOf(play.at))).size;
}
