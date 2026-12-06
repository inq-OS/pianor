import { describe, expect, it } from 'vitest';
import { daysBetween } from './presenceRules';
import { castSettingOf, type CastSetting } from './cast';
import { DEFAULT_PRESENCE_RULES } from './presenceRules';
import { hourOn, hoursOn, presentAt, setHour, windowsToday } from './castHours';

const toggleHour = (set: CastSetting, weekday: number, hour: number) => setHour(set, weekday, hour, !hourOn(set, weekday, hour));
import { weekdayOf } from './teacher';

const rules = DEFAULT_PRESENCE_RULES;
const resolved = (set: CastSetting) => castSettingOf({ cast: { characters: { puuvaim: set } } }, 'puuvaim', rules);
const month = daysBetween('1998-11-01', '1998-11-30');
const monday = month.find((d) => weekdayOf(d) === 1)!;
const saturday = month.find((d) => weekdayOf(d) === 6)!;

describe('hour windows per weekday (ft_1_50.AC8)', () => {
  it('a character with no hours comes the whole of each of its days, and none of the others', () => {
    expect(hoursOn(resolved({}), 1)).toEqual([[0, 24]]);
    expect(hoursOn(resolved({ weekdays: [6] }), 1)).toEqual([]);
    expect(presentAt(resolved({}), 'puuvaim', monday, 3 * 60)).toBe(true);
  });

  it('each weekday has its own windows, and the character is in its scene only inside them', () => {
    const set = resolved({ weekdays: [1, 6], hours: { 1: [[15, 18]], 6: [[10, 12], [16, 20]] } });
    expect(presentAt(set, 'puuvaim', monday, 14 * 60 + 59)).toBe(false);
    expect(presentAt(set, 'puuvaim', monday, 15 * 60)).toBe(true);
    expect(presentAt(set, 'puuvaim', monday, 18 * 60)).toBe(false);
    expect([9, 11, 13, 17, 21].map((h) => presentAt(set, 'puuvaim', saturday, h * 60))).toEqual([false, true, false, true, false]);
  });

  it('a press on an hour of the grid turns it on or off; a whole day is no window, an empty day is not one of its days', () => {
    let set: CastSetting = {};
    set = toggleHour(set, 1, 3);
    expect(set).toEqual({ hours: { 1: [[0, 3], [4, 24]] } });
    set = toggleHour(set, 1, 3);
    expect(set).toEqual({});
    for (let h = 0; h < 24; h++) set = toggleHour(set, 2, h);
    expect(set).toEqual({ weekdays: [0, 1, 3, 4, 5, 6] });
    set = toggleHour(set, 2, 9);
    expect(set).toEqual({ hours: { 2: [[9, 10]] } });
  });
});

describe('the variance of the windows (ft_1_50.AC9)', () => {
  it('moves each edge by at most the variance, drawn per character and day, the same all day', () => {
    const set = resolved({ hours: { 1: [[15, 18]] }, jitter: 30 });
    const days = month.filter((d) => weekdayOf(d) === 1);
    const windows = days.map((d) => windowsToday(set, 'puuvaim', d));
    for (const [w] of windows) {
      expect(Math.abs(w!.from - 15 * 60)).toBeLessThanOrEqual(30);
      expect(Math.abs(w!.to - 18 * 60)).toBeLessThanOrEqual(30);
    }
    expect(new Set(windows.map(([w]) => w!.from)).size).toBeGreaterThan(1);
    expect(windowsToday(set, 'puuvaim', days[0]!)).toEqual(windowsToday(set, 'puuvaim', days[0]!));
    expect(windowsToday(resolved({ hours: { 1: [[15, 18]] } }), 'puuvaim', days[0]!)).toEqual([{ from: 900, to: 1080 }]);
  });

  it('never moves a window past the day or shrinks it below half an hour', () => {
    const set = resolved({ hours: { 1: [[0, 1], [23, 24]] }, jitter: 120 });
    for (const d of month.filter((day) => weekdayOf(day) === 1)) {
      for (const w of windowsToday(set, 'puuvaim', d)) {
        expect(w.from).toBeGreaterThanOrEqual(0);
        expect(w.to).toBeLessThanOrEqual(24 * 60);
        expect(w.to - w.from).toBeGreaterThanOrEqual(30);
      }
    }
  });

  it('ft_1_50.AC9 keeps an edge at the day\'s start or end where it is: a character that comes all day is never away', () => {
    const allDay = resolved({ jitter: 120 });
    const evening = resolved({ hours: { 1: [[18, 24]] }, jitter: 120 });
    for (const d of month.filter((day) => weekdayOf(day) === 1)) {
      expect(windowsToday(allDay, 'puuvaim', d)).toEqual([{ from: 0, to: 24 * 60 }]);
      expect(windowsToday(evening, 'puuvaim', d)[0]?.to).toBe(24 * 60);
    }
  });
});
