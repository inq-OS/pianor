/**
 * The hours a character comes (ft_1_50.AC8, AC9): per weekday, windows of whole hours of the player's day, and a variance
 * that moves each window's edges by up to so many minutes, drawn per character, day and window so a day keeps its windows
 * all day. Presence (ft_1_25) still decides the day; these decide the time of it. Pure.
 */
import type { CharacterId, DayString } from '../contracts';
import { dayNumber } from '../curriculum/evaluate';
import { Random } from '../random';
import { ALL_WEEKDAYS, type CastSetting, type HourWindow, type ResolvedCastSetting } from './cast';
import { weekdayOf } from './teacher';

export const DAY_HOURS = 24;
/** A window the variance moves keeps at least this many minutes (or all of its own, when shorter). AX-3 provisional. */
export const SHORTEST_WINDOW = 30;
/** The variance's steps, in minutes. AX-3 provisional. */
export const JITTER_STEPS = [0, 15, 30, 60, 90, 120] as const;

/** The windows of a weekday: none when it is not one of its days, the whole day when it has no windows of its own. */
export function hoursOn(setting: Pick<ResolvedCastSetting, 'weekdays' | 'hours'>, weekday: number): HourWindow[] {
  if (!setting.weekdays.includes(weekday)) return [];
  return [...(setting.hours[String(weekday)] ?? [[0, DAY_HOURS]])];
}

/** Today's windows in minutes of the day, each edge moved by the variance's draw for this character, day and window. */
export function windowsToday(setting: Pick<ResolvedCastSetting, 'weekdays' | 'hours' | 'jitter'>, character: CharacterId, day: DayString): { from: number; to: number }[] {
  return hoursOn(setting, weekdayOf(day)).map(([fromHour, toHour], i) => {
    const from = fromHour * 60, to = toHour * 60;
    if (setting.jitter <= 0) return { from, to };
    const draw = Random.derive('presence-hours', character, dayNumber(day), i);
    const shortest = Math.min(SHORTEST_WINDOW, to - from);
    // an edge at the day's start or end stays there: a character that comes all day is not away at midnight
    const moveFrom = draw.int(-setting.jitter, setting.jitter), moveTo = draw.int(-setting.jitter, setting.jitter);
    const start = from === 0 ? 0 : Math.min(DAY_HOURS * 60 - shortest, Math.max(0, from + moveFrom));
    const end = to === DAY_HOURS * 60 ? to : Math.min(DAY_HOURS * 60, Math.max(start + shortest, to + moveTo));
    return { from: start, to: end };
  });
}

/** Whether the character is in its scene at `minute` of `day` (presence having put it there for the day). */
export function presentAt(setting: Pick<ResolvedCastSetting, 'weekdays' | 'hours' | 'jitter'>, character: CharacterId, day: DayString, minute: number): boolean {
  return windowsToday(setting, character, day).some((w) => minute >= w.from && minute < w.to);
}

/** Hours on as windows: runs of hours, sorted. */
function windowsOf(on: readonly boolean[]): HourWindow[] {
  const out: [number, number][] = [];
  on.forEach((hour, h) => {
    if (!hour) return;
    const last = out[out.length - 1];
    if (last && last[1] === h) last[1] = h + 1;
    else out.push([h, h + 1]);
  });
  return out;
}

/** Whether an hour of a weekday is on in the schedule grid (its day one of the days, the hour in one of its windows). */
export function hourOn(setting: CastSetting, weekday: number, hour: number): boolean {
  if (!(setting.weekdays ?? ALL_WEEKDAYS).includes(weekday)) return false;
  return (setting.hours?.[String(weekday)] ?? [[0, DAY_HOURS]]).some(([from, to]) => hour >= from && hour < to);
}

/**
 * The setting's weekdays and hours with one hour of a weekday set on or off (the schedule grid's press or drag): a day with
 * every hour on keeps no windows, a day with none is not one of its days, and fields that come to say nothing are dropped.
 */
export function setHour(setting: CastSetting, weekday: number, hour: number, value: boolean): CastSetting {
  const weekdays = new Set(setting.weekdays ?? ALL_WEEKDAYS);
  const day = String(weekday);
  const on = Array.from({ length: DAY_HOURS }, (_, h) => hourOn(setting, weekday, h));
  on[hour] = value;
  const hours: Partial<Record<string, readonly HourWindow[]>> = { ...(setting.hours ?? {}) };
  delete hours[day];
  const count = on.filter(Boolean).length;
  if (count === 0) weekdays.delete(weekday);
  else weekdays.add(weekday);
  if (count > 0 && count < DAY_HOURS) hours[day] = windowsOf(on);
  const days = [...weekdays].sort((a, b) => a - b);
  const next: Record<string, unknown> = { ...setting, weekdays: days, hours };
  if (days.length === ALL_WEEKDAYS.length) delete next['weekdays'];
  if (Object.keys(hours).length === 0) delete next['hours'];
  return next;
}
