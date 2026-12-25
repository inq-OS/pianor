import { describe, expect, it } from 'vitest';
import { climateDay, DAY_MS, WEATHER_RULES, WEATHER_SOURCES } from './climate';
import { KERI_CLIMATE } from './keriClimate';
import { weatherOfDay } from './weather';
import { windOfDay } from './wind';

/** Sixty years of days from one source, each with its month, wind and rain as the game asks for them. */
function daysFrom(source: number) {
  WEATHER_RULES.source = source;
  const days = Array.from({ length: 21_915 }, (_, day) => ({ month: new Date(day * DAY_MS).getUTCMonth(), wind: windOfDay(day * DAY_MS), wet: weatherOfDay(day * DAY_MS, windOfDay(day * DAY_MS)) === 'rain' }));
  WEATHER_RULES.source = WEATHER_SOURCES.even;
  return days;
}
const DAYS = daysFrom(WEATHER_SOURCES.records), EVEN = daysFrom(WEATHER_SOURCES.even);
type Day = (typeof DAYS)[number];
const share = (among: readonly Day[], of: (d: Day) => boolean): number => among.filter(of).length / among.length;
const inMonth = (month: number): Day[] => DAYS.filter((d) => d.month === month);
const JULY = 6, OCTOBER = 9, DECEMBER = 11, FEBRUARY = 1;

describe('the weather drawn by chance (ft_1_14.AC11)', () => {
  it('ft_1_14.AC11 unless a grown-up chose otherwise, no month has more storms, rain or calm than another', () => {
    expect(WEATHER_RULES.source).toBe(WEATHER_SOURCES.even);
    for (let month = 0; month < 12; month++) {
      const days = EVEN.filter((d) => d.month === month);
      [0.28, 0.4, 0.24, 0.08].forEach((given, wind) => expect(Math.abs(share(days, (d) => d.wind === wind) - given), `month ${month + 1}, wind ${wind}`).toBeLessThan(0.05));
      expect(Math.abs(share(days, (d) => d.wet) - 0.264), `month ${month + 1}`).toBeLessThan(0.05);
    }
  });

  it('ft_1_14.AC11 the day before says nothing of a day', () => {
    const after = EVEN.slice(1).map((day, i) => ({ ...day, before: EVEN[i]! }));
    const wet = (of: (d: Day) => boolean): number => share(after.filter((d) => of(d.before)), (d) => d.wet), storm = (of: (d: Day) => boolean): number => share(after.filter((d) => of(d.before)), (d) => d.wind === 3);
    expect(Math.abs(wet((d) => d.wet) - wet((d) => !d.wet))).toBeLessThan(0.03);
    expect(Math.abs(storm((d) => d.wind >= 2) - storm((d) => d.wind === 0))).toBeLessThan(0.02);
  });
});

describe('the weather follows the records of the sea by Keri (ft_1_14.AC11)', () => {
  it('ft_1_14.AC11 each table has a row for every month and every day before, and its days add up to a thousand', () => {
    expect([KERI_CLIMATE.wind.length, KERI_CLIMATE.wet.length]).toEqual([12, 12]);
    for (const month of KERI_CLIMATE.wind) for (const row of month) expect(row.reduce((a, b) => a + b, 0)).toBe(1000);
    for (const month of KERI_CLIMATE.wet) for (const row of month) for (const wet of row) expect(wet > 0 && wet < 1000).toBe(true);
  });

  it('ft_1_14.AC11 summers are calm and early winters blow, autumn is the wettest and the end of winter the driest', () => {
    const storms = (month: number): number => share(inMonth(month), (d) => d.wind === 3), wet = (month: number): number => share(inMonth(month), (d) => d.wet);
    expect(storms(DECEMBER)).toBeGreaterThan(0.12);
    expect(storms(JULY)).toBeLessThan(0.05);
    expect(share(inMonth(JULY), (d) => d.wind === 0)).toBeGreaterThan(2 * share(inMonth(DECEMBER), (d) => d.wind === 0));
    expect(wet(OCTOBER)).toBeGreaterThan(2 * wet(FEBRUARY));
  });

  it('ft_1_14.AC11 weather lasts: a wet day follows a wet one, and a storm a windy day, oftener than any other', () => {
    const after = DAYS.slice(1).map((day, i) => ({ ...day, before: DAYS[i]! }));
    expect(share(after.filter((d) => d.before.wet), (d) => d.wet)).toBeGreaterThan(1.5 * share(after.filter((d) => !d.before.wet), (d) => d.wet));
    expect(share(after.filter((d) => d.before.wind >= 2), (d) => d.wind === 3)).toBeGreaterThan(3 * share(after.filter((d) => d.before.wind === 0), (d) => d.wind === 3));
  });

  it('ft_1_14.AC11 every month leaves enough calm, dry evenings for the fire, and none is wet or stormy for weeks', () => {
    for (let month = 0; month < 12; month++) expect(share(inMonth(month), (d) => d.wind <= 1 && !d.wet), `month ${month + 1}`).toBeGreaterThan(0.3);
    const longest = (of: (d: Day) => boolean): number => { let run = 0; return Math.max(...DAYS.map((d) => (run = of(d) ? run + 1 : 0))); };
    expect(longest((d) => d.wet || d.wind === 3)).toBeLessThan(21);
    expect(longest((d) => d.wet)).toBeLessThan(16);
  });

  it('ft_1_14.AC11 a day is the same whichever day was asked for before it', () => {
    const at = [10_700, 3, 10_239, 10_240, 10_701, -5].map((day) => climateDay(KERI_CLIMATE, day));
    expect([10_700, 3, 10_239, 10_240, 10_701, -5].reverse().map((day) => climateDay(KERI_CLIMATE, day)).reverse()).toEqual(at);
  });
});
