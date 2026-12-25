import { describe, expect, it } from 'vitest';
import { WEATHER_RULES, WEATHER_SOURCES, observe } from './climate';
import { sceneLook } from './sceneLook';
import { weatherFrom, weatherOfDay } from './weather';
import { windOfDay, type Wind } from './wind';

const DAY = 86_400_000, FROM = Date.UTC(1990, 0, 1);
const days = Array.from({ length: 3650 }, (_, i) => FROM + i * DAY);
const wetShare = (over: readonly number[], wind?: Wind) => over.filter((d) => weatherOfDay(d, wind ?? windOfDay(d)) === 'rain').length / over.length;

describe('the weather of the day (ft_1_14)', () => {
  it('ft_1_14.AC10 is the same the whole day, and it rains on about one day in four', () => {
    for (const day of days.slice(0, 200)) for (const hour of [5, 12, 23.9]) expect(weatherOfDay(day + hour * 3_600_000, 1)).toBe(weatherOfDay(day, 1));
    expect(wetShare(days)).toBeGreaterThan(0.18);
    expect(wetShare(days)).toBeLessThan(0.32);
  });

  it('ft_1_14.AC10 the harder it blows the oftener it rains, yet a calm day may be wet and a storm dry', () => {
    const shares = ([0, 1, 2, 3] as const).map((wind) => wetShare(days, wind));
    for (let i = 1; i < shares.length; i++) expect(shares[i]!).toBeGreaterThan(shares[i - 1]! + 0.05);
    expect(shares[0]!).toBeGreaterThan(0.05);
    expect(shares[3]!).toBeLessThan(0.85);
  });

  it('ft_1_14.AC13 a day with an event is dry with a breeze at most, from every source, and a calm one stays calm; the dev switches go first', () => {
    const looks = (fine: boolean) => days.slice(0, 730).map((day) => sceneLook(day, undefined, null, null, null, fine));
    observe(days.slice(0, 730).map((day) => [day / DAY, { wind: 3, wet: true }]));
    try {
      for (const source of Object.values(WEATHER_SOURCES)) {
        WEATHER_RULES.source = source;
        const own = looks(false);
        expect(own.some(({ wind, weather }) => wind > 1 && weather === 'rain')).toBe(true);
        looks(true).forEach(({ wind, weather }, i) => expect([wind, weather]).toEqual([Math.min(own[i]!.wind, 1), 'clear']));
      }
    } finally {
      WEATHER_RULES.source = WEATHER_SOURCES.even;
      observe([]);
    }
    expect(sceneLook(FROM, undefined, null, 3, 'rain', true)).toMatchObject({ wind: 3, weather: 'rain' });
  });

  it('ft_1_14.AC10 the dev switch reads its two names and nothing else', () => {
    expect(['clear', 'rain', 'hail', null].map(weatherFrom)).toEqual(['clear', 'rain', null, null]);
  });
});
