import { describe, expect, it } from 'vitest';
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

  it('ft_1_14.AC10 dry and wet days follow each other in no pattern: no week a year is wet through more than now and then', () => {
    let run = 0, longest = 0;
    for (const day of days) longest = Math.max(longest, run = weatherOfDay(day, windOfDay(day)) === 'rain' ? run + 1 : 0);
    expect(longest).toBeGreaterThan(2);
    expect(longest).toBeLessThan(10);
  });

  it('ft_1_14.AC10 the dev switch reads its two names and nothing else', () => {
    expect(['clear', 'rain', 'hail', null].map(weatherFrom)).toEqual(['clear', 'rain', null, null]);
  });
});
