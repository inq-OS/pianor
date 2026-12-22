import type { DayString } from '../contracts';
import { MAX_COLD_BARS_PER_PIECE, type BarPlay, type ColdBar, type PracticeLog } from './practiceLog';

/**
 * Each bar's first play of a day, its cold play (core_22 rule 22, program-difficulty 4.2), from the practice log. Pure.
 * `dayOf` turns a play's ISO time into the player's local day.
 */

const keyOf = (play: { at: string; pieceId: string; bar: number }, dayOf: (iso: string) => DayString): string => `${dayOf(play.at)}|${play.bar}|${play.pieceId}`;

function coldBarOf(play: BarPlay): ColdBar {
  const hands = (['LH', 'RH'] as const).filter((hand) => play.hands?.[hand] !== undefined);
  return { at: play.at, pieceId: play.pieceId, bar: play.bar, notes: play.notes, firstTry: play.firstTry, ...(hands.length === 1 ? { hand: hands[0]! } : {}) };
}

/** The first plays of a day among `bars`, a bar already in `known` that day left out. The auto-player's plays and empty bars are none. */
function firstsOf(bars: readonly BarPlay[], known: readonly ColdBar[], dayOf: (iso: string) => DayString): ColdBar[] {
  const seen = new Set(known.map((cold) => keyOf(cold, dayOf)));
  return bars.flatMap((play) => {
    const key = keyOf(play, dayOf);
    if (play.auto || play.notes === 0 || seen.has(key)) return [];
    seen.add(key);
    return [coldBarOf(play)];
  });
}

/** The first plays kept in `log` with those among `dropped` (the bar plays the cap takes out, oldest first), the newest `MAX_COLD_BARS_PER_PIECE` a piece. */
export function keepColdBars(log: PracticeLog, dropped: readonly BarPlay[], dayOf: (iso: string) => DayString): ColdBar[] {
  const before = log.coldBars ?? [];
  const all = [...before, ...firstsOf(dropped, before, dayOf)];
  const perPiece = new Map<string, number>();
  return all.reverse().filter((cold) => {
    const kept = perPiece.get(cold.pieceId) ?? 0;
    perPiece.set(cold.pieceId, kept + 1);
    return kept < MAX_COLD_BARS_PER_PIECE;
  }).reverse();
}

/** Every bar's first play of each day of one piece, oldest first: those the cap dropped and those still among the bars. */
export function coldBarsOf(log: PracticeLog, pieceId: string, dayOf: (iso: string) => DayString): ColdBar[] {
  const kept = (log.coldBars ?? []).filter((cold) => cold.pieceId === pieceId);
  return [...kept, ...firstsOf(log.bars.filter((play) => play.pieceId === pieceId), kept, dayOf)];
}
