import { describe, expect, it } from 'vitest';
import { climateDay, DAY_MS } from './climate';
import { KERI_CLIMATE } from './keriClimate';
import { weatherOfDay } from './weather';
import { windOfDay } from './wind';

/** Sixty years of days, each with its month, wind and rain as the game asks for them. */
const DAYS = Array.from({ length: 21_915 }, (_, day) => ({ month: new Date(day * DAY_MS).getUTCMonth(), wind: windOfDay(day * DAY_MS), wet: weatherOfDay(day * DAY_MS, windOfDay(day * DAY_MS)) === 'rain' }));
type Day = (typeof DAYS)[number];
const share = (among: readonly Day[], of: (d: Day) => boolean): number => among.filter(of).length / among.length;
const inMonth = (month: number): Day[] => DAYS.filter((d) => d.month === month);
const JULY = 6, OCTOBER = 9, DECEMBER = 11, FEBRUARY = 1;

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
