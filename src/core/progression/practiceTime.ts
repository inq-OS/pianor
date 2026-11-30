/**
 * Practice time from the practice log (ft_1_25, WP-08): the minutes a player has played, counted from the bars of the log
 * (core_10, d092), never from the time the game was open. AX-3 provisional.
 */
import type { DayString } from '../contracts';
import { dayNumber } from '../curriculum/evaluate';
import type { PracticeLog } from './practiceLog';

/** A gap between two bars longer than this starts a new session and counts nothing (AX-3 provisional). */
export const SESSION_GAP_MS = 120_000;

/**
 * The practice minutes in the log, and those of `day` (by `dayOf`, the player's local calendar day of a bar's time). Each
 * bar counts the time since the bar before it, when that is at most `SESSION_GAP_MS`; the first bar of a session counts 0.
 */
export function practiceMinutes(log: PracticeLog, day: DayString, dayOf: (iso: string) => DayString): { total: number; today: number } {
  const times = log.bars.map((b) => ({ ms: Date.parse(b.at), day: dayOf(b.at) })).filter((t) => Number.isFinite(t.ms)).sort((a, b) => a.ms - b.ms);
  let total = 0;
  let today = 0;
  for (let i = 1; i < times.length; i++) {
    const gap = times[i]!.ms - times[i - 1]!.ms;
    if (gap > SESSION_GAP_MS) continue;
    total += gap;
    if (times[i]!.day === day) today += gap;
  }
  return { total: total / 60_000, today: today / 60_000 };
}

/** The seven days of the week `day` is in, from Monday (the student's board, ft_Y_17 step 6). */
export function weekOf(day: DayString): DayString[] {
  const n = dayNumber(day);
  // day 0 of the Unix epoch was a Thursday: Monday is 3 days before it
  const monday = n - ((((n + 3) % 7) + 7) % 7);
  return Array.from({ length: 7 }, (_, i) => new Date((monday + i) * 86_400_000).toISOString().slice(0, 10));
}

/** The practice minutes of each of `days`, counted as `practiceMinutes` counts them (the bar's own day). */
export function practiceMinutesOn(log: PracticeLog, days: readonly DayString[], dayOf: (iso: string) => DayString): number[] {
  const times = log.bars.map((b) => ({ ms: Date.parse(b.at), day: dayOf(b.at) })).filter((t) => Number.isFinite(t.ms)).sort((a, b) => a.ms - b.ms);
  const ms = days.map(() => 0);
  for (let i = 1; i < times.length; i++) {
    const gap = times[i]!.ms - times[i - 1]!.ms;
    const at = days.indexOf(times[i]!.day);
    if (gap <= SESSION_GAP_MS && at >= 0) ms[at] = (ms[at] ?? 0) + gap;
  }
  return ms.map((m) => m / 60_000);
}
