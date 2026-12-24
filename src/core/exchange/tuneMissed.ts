/**
 * When a character asks for a tune it taught again (ft_1_22.AC17): once nobody has played it whole for some days. The same
 * number of days for every tune, however it went: a piece is on no recall schedule (d327). Read from the day it was taught and
 * the practice log, so nothing is stored (d092) and a play in the room counts as much as one for the character. Pure.
 */
import type { DayString, PieceId } from '../contracts';
import { dayNumber } from '../curriculum/evaluate';

/** The numbers in force: tunables on the System config page (ft_1_63), read at call time. AX-3 provisional. */
export const TUNE_ASK_RULES = {
  /** Characters ask for their tunes again (1) or never (0). */
  asks: 1,
  /** The days without the tune from which it is asked for. */
  days: 7,
};

export interface TaughtTune {
  readonly piece: PieceId;
  readonly taughtOn: DayString;
  /** The day it was last played whole; null when never. */
  readonly playedOn: DayString | null;
}

/** Of a character's tunes the one it has missed the longest, or null when it asks for none `today`. */
export function tuneMissed(tunes: readonly TaughtTune[], today: DayString, rules: Readonly<typeof TUNE_ASK_RULES> = TUNE_ASK_RULES): PieceId | null {
  if (rules.asks === 0) return null;
  const without = ({ taughtOn, playedOn }: TaughtTune) => dayNumber(today) - Math.max(dayNumber(taughtOn), playedOn === null ? 0 : dayNumber(playedOn));
  const missed = tunes.filter((tune) => without(tune) >= rules.days);
  return missed.sort((a, b) => without(b) - without(a))[0]?.piece ?? null;
}
