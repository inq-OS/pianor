/**
 * Practice time from the practice log (ft_1_25): the minutes a player has played, counted from the bars of the log
 * (core_10, d092), never from the time the game was open. AX-3 provisional.
 */
import type { DayString } from '../contracts';
import { dayNumber } from '../curriculum/evaluate';
import type { BarPlay, PracticeLog } from './practiceLog';

/** A gap between two bars longer than this starts a new session and counts nothing (AX-3 provisional). */
export const SESSION_GAP_MS = 120_000;

/**
 * The practice time of some bars by local day, in ms: each bar counts, on its own day, the time since the bar before it when
 * that is at most `SESSION_GAP_MS`; the first bar of a session counts 0.
 */
function msByDay(bars: readonly BarPlay[], dayOf: (iso: string) => DayString): Map<DayString, number> {
  const times = bars.map((b) => ({ ms: Date.parse(b.at), at: b.at })).filter((t) => Number.isFinite(t.ms)).sort((a, b) => a.ms - b.ms);
  const byDay = new Map<DayString, number>();
  for (let i = 1; i < times.length; i++) {
    const gap = times[i]!.ms - times[i - 1]!.ms;
    if (gap === 0 || gap > SESSION_GAP_MS) continue;
    const day = dayOf(times[i]!.at);
    byDay.set(day, (byDay.get(day) ?? 0) + gap);
  }
  return byDay;
}

/**
 * What `log.droppedMs` becomes when `gone` of the bars `all` leave the log, so that no day's minutes change with the
 * cap. Only the bars around the dropped ones are read: the time between two others is the same before and after.
 */
export function droppedMs(log: Pick<PracticeLog, 'droppedMs'>, all: readonly BarPlay[], gone: ReadonlySet<BarPlay>, dayOf: (iso: string) => DayString): NonNullable<PracticeLog['droppedMs']> {
  const times = [...gone].map((b) => Date.parse(b.at)).filter(Number.isFinite);
  const [from, to] = [times.reduce((a, b) => Math.min(a, b), Infinity) - SESSION_GAP_MS, times.reduce((a, b) => Math.max(a, b), -Infinity) + SESSION_GAP_MS];
  if (times.length === 0) return { ...log.droppedMs };
  // times as the game writes them compare as text: this runs after every bar, and reading tens of thousands of dates took longer than the rest
  const [first, last] = [new Date(from).toISOString(), new Date(to).toISOString()];
  const near = all.filter((b) => {
    if (b.at.length === first.length && b.at.endsWith('Z')) return b.at >= first && b.at <= last;
    const ms = Date.parse(b.at);
    return ms >= from && ms <= to;
  });
  const out = { ...log.droppedMs };
  const add = (byDay: ReadonlyMap<DayString, number>, sign: 1 | -1) => byDay.forEach((ms, day) => { out[day] = (out[day] ?? 0) + sign * ms; });
  add(msByDay(near, dayOf), 1);
  add(msByDay(near.filter((b) => !gone.has(b)), dayOf), -1);
  return Object.fromEntries(Object.entries(out).filter(([, ms]) => ms !== 0));
}

/** The practice time of the whole log by local day, in ms: its bars', and what those the cap dropped held. */
function logMs(log: PracticeLog, dayOf: (iso: string) => DayString): Map<DayString, number> {
  const byDay = msByDay(log.bars, dayOf);
  for (const [day, ms] of Object.entries(log.droppedMs ?? {})) byDay.set(day, (byDay.get(day) ?? 0) + ms);
  return byDay;
}

/** The practice minutes in the log, and those of `day` (by `dayOf`, the player's local calendar day of a bar's time). */
export function practiceMinutes(log: PracticeLog, day: DayString, dayOf: (iso: string) => DayString): { total: number; today: number } {
  const byDay = logMs(log, dayOf);
  return { total: [...byDay.values()].reduce((a, b) => a + b, 0) / 60_000, today: (byDay.get(day) ?? 0) / 60_000 };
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
  const byDay = logMs(log, dayOf);
  return days.map((day) => (byDay.get(day) ?? 0) / 60_000);
}
