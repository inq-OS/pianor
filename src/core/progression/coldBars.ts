import type { DayString } from '../contracts';
import { MAX_COLD_BARS_PER_PIECE, type BarPlay, type ColdBar, type PracticeLog } from './practiceLog';

/**
 * Each bar's first play of a day, its cold play (core_22 rule 22, program-difficulty 4.2), from the practice log. Pure.
 * `dayOf` turns a play's ISO time into the player's local day.
 */

function coldBarOf(play: BarPlay): ColdBar {
  const hands = (['LH', 'RH'] as const).filter((hand) => play.hands?.[hand] !== undefined);
  return {
    at: play.at, pieceId: play.pieceId, bar: play.bar, notes: play.notes, firstTry: play.firstTry, ...(hands.length === 1 ? { hand: hands[0]! } : {}),
    mode: play.mode, tempoPercent: play.tempoPercent, ...(play.timing === null ? {} : { timing: play.timing }), plays: 1,
  };
}

/** Whose plays are read: the student's, or the auto-player's (ft_1_57) for a check of a tool. Never both. */
export type ColdPlayer = 'student' | 'auto';

/**
 * `known` with `bars` (oldest first) read into it: a bar's first play of a day is added, a later one counted on that day's
 * entry. Only a bar's newest known day is looked up. Empty bars and the other player's are left out. `known` itself when nothing changed.
 */
function readInto(known: readonly ColdBar[], bars: readonly BarPlay[], dayOf: (iso: string) => DayString, player: ColdPlayer): readonly ColdBar[] {
  const newest = new Map<string, { index: number; day: DayString }>();
  const out = [...known];
  let changed = false;
  for (const play of bars) {
    if ((play.auto === true) !== (player === 'auto') || play.notes === 0) continue;
    const key = `${play.bar}|${play.pieceId}`, day = dayOf(play.at);
    if (!newest.has(key)) {
      let index = out.length - 1;
      while (index >= 0 && (out[index]!.bar !== play.bar || out[index]!.pieceId !== play.pieceId)) index--;
      if (index >= 0) newest.set(key, { index, day: dayOf(out[index]!.at) });
    }
    const last = newest.get(key);
    if (last?.day === day) {
      const cold = out[last.index]!;
      if (cold.plays === undefined) continue; // kept before the plays were counted: a count from here on would be too low
      out[last.index] = { ...cold, plays: cold.plays + 1 };
    } else newest.set(key, { index: out.push(coldBarOf(play)) - 1, day });
    changed = true;
  }
  return changed ? out : known;
}

/**
 * The first plays kept in `log` with those among `dropped` (the bar plays the cap takes out, oldest first), the newest
 * `MAX_COLD_BARS_PER_PIECE` a piece. It runs after every bar played, so the cut is only looked for when a day was added.
 */
export function keepColdBars(log: PracticeLog, dropped: readonly BarPlay[], dayOf: (iso: string) => DayString): readonly ColdBar[] {
  const before = log.coldBars ?? [];
  const all = readInto(before, dropped, dayOf, 'student');
  if (all.length === before.length) return all;
  const over = new Map<string, number>();
  for (const { pieceId } of all) over.set(pieceId, (over.get(pieceId) ?? -MAX_COLD_BARS_PER_PIECE) + 1);
  return all.filter(({ pieceId }) => {
    const tooMany = over.get(pieceId)!;
    over.set(pieceId, tooMany - 1);
    return tooMany <= 0;
  });
}

/**
 * Every bar's first play of each day of one piece, oldest first: those the cap dropped and those still among the bars. The
 * auto-player's are kept nowhere past the cap, so a tool that asks for them gives a log that was not cut.
 */
export function coldBarsOf(log: PracticeLog, pieceId: string, dayOf: (iso: string) => DayString, player: ColdPlayer = 'student'): ColdBar[] {
  const kept = player === 'student' ? (log.coldBars ?? []).filter((cold) => cold.pieceId === pieceId) : [];
  return [...readInto(kept, log.bars.filter((play) => play.pieceId === pieceId), dayOf, player)];
}
