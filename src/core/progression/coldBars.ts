import type { DayString } from '../contracts';
import { MAX_COLD_BARS_PER_PIECE, type BarPlay, type ColdBar, type PracticeLog } from './practiceLog';

/**
 * Each bar's first play of a day, its cold play (core_22 rule 22, program-difficulty 4.2), from the practice log. Pure.
 * `dayOf` turns a play's ISO time into the player's local day.
 */

function coldBarOf(play: BarPlay): ColdBar {
  const hands = (['LH', 'RH'] as const).filter((hand) => play.hands?.[hand] !== undefined);
  return { at: play.at, pieceId: play.pieceId, bar: play.bar, notes: play.notes, firstTry: play.firstTry, ...(hands.length === 1 ? { hand: hands[0]! } : {}) };
}

/**
 * The first plays of a day among `bars` (oldest first), after those in `known`. A bar's newest known day says whether a play is
 * another of that day, so only that one is looked up. The auto-player's plays and empty bars are none.
 */
function firstsOf(bars: readonly BarPlay[], known: readonly ColdBar[], dayOf: (iso: string) => DayString): ColdBar[] {
  const lastDay = new Map<string, DayString | null>();
  return bars.flatMap((play) => {
    if (play.auto || play.notes === 0) return [];
    const key = `${play.bar}|${play.pieceId}`, day = dayOf(play.at);
    if (!lastDay.has(key)) {
      let last = known.length - 1;
      while (last >= 0 && (known[last]!.bar !== play.bar || known[last]!.pieceId !== play.pieceId)) last--;
      lastDay.set(key, last < 0 ? null : dayOf(known[last]!.at));
    }
    if (lastDay.get(key) === day) return [];
    lastDay.set(key, day);
    return [coldBarOf(play)];
  });
}

/**
 * The first plays kept in `log` with those among `dropped` (the bar plays the cap takes out, oldest first), the newest
 * `MAX_COLD_BARS_PER_PIECE` a piece. It runs after every bar played, so nothing is read again when nothing new is kept.
 */
export function keepColdBars(log: PracticeLog, dropped: readonly BarPlay[], dayOf: (iso: string) => DayString): readonly ColdBar[] {
  const before = log.coldBars ?? [];
  const added = firstsOf(dropped, before, dayOf);
  if (added.length === 0) return before;
  const all = [...before, ...added];
  const over = new Map<string, number>();
  for (const { pieceId } of all) over.set(pieceId, (over.get(pieceId) ?? -MAX_COLD_BARS_PER_PIECE) + 1);
  return all.filter(({ pieceId }) => {
    const tooMany = over.get(pieceId)!;
    over.set(pieceId, tooMany - 1);
    return tooMany <= 0;
  });
}

/** Every bar's first play of each day of one piece, oldest first: those the cap dropped and those still among the bars. */
export function coldBarsOf(log: PracticeLog, pieceId: string, dayOf: (iso: string) => DayString): ColdBar[] {
  const kept = (log.coldBars ?? []).filter((cold) => cold.pieceId === pieceId);
  return [...kept, ...firstsOf(log.bars.filter((play) => play.pieceId === pieceId), kept, dayOf)];
}
