import { describe, expect, it } from 'vitest';
import type { WeatherDay } from '../../src/core/sky/climate';
import { climateOf, csvRows } from './climate';

describe('the climate read out of the records (ft_1_14.AC11)', () => {
  /** Synthetic years: calm and dry but for a storm with rain on every tenth day. */
  const days = new Map<string, WeatherDay>(Array.from({ length: 3650 }, (_, i) => [new Date(i * 86_400_000).toISOString().slice(0, 10), i % 10 === 0 ? { wind: 15, fall: 8, mean: 5 } : { wind: 2, fall: 0, mean: 5 }]));

  it('ft_1_14.AC11 counts what followed what: a storm after one calm day in nine, never two in a row, and rain with the storm', () => {
    const { wind, wet } = climateOf(days);
    for (const month of wind) {
      expect(month[0]![3]).toBeGreaterThan(90);
      expect(month[0]![3]).toBeLessThan(130);
      expect(month[3]![0]).toBeGreaterThan(900);
      for (const row of month) expect(row.reduce((a, b) => a + b, 0)).toBe(1000);
    }
    for (const month of wet) expect(month[0]![3]! - month[0]![0]!).toBeGreaterThan(700);
  });

  it('ft_1_14.AC11 a gap in the records joins no days across it, and snow is not rain', () => {
    const cold = climateOf(new Map([...days].map(([date, day]) => [date, { ...day, mean: -5 }])));
    for (const month of cold.wet) for (const row of month) for (const share of row) expect(share).toBe(0);
    const apart = climateOf(new Map([...days].filter((_, i) => i % 2 === 0)));
    expect(new Set(apart.wind.flat().map((row) => row.join())).size).toBe(1);
  });

  it('reads a table with and without quotes', () => {
    expect(csvRows('"DATE","WDSP"\n"1998-01-01","  12.5"\n')).toEqual([{ DATE: '1998-01-01', WDSP: '12.5' }]);
    expect(csvRows('A,B,C\n1,,3')).toEqual([{ A: '1', B: '', C: '3' }]);
  });
});
