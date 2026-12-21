import { describe, expect, it } from 'vitest';
import type { BenchItem } from './bench';
import { FIT_FEATURES, fitPrior } from './fitFeatures';
import type { Manifest } from './labelledSet';
import { candidatesSchema, checkWeights, weightsOf, weightsReport } from './weightsCheck';

const at = (f: (typeof FIT_FEATURES)[number]) => FIT_FEATURES.indexOf(f);
/** A piece whose leaps grow with its label and whose range runs backwards. */
const item = (label: number, book = 'a'): BenchItem => {
  const fit = FIT_FEATURES.map(() => 0);
  fit[at('leapPoints')] = label;
  fit[at('range')] = 10 - label;
  return { id: `${book}${label}`, book, label, fit, measures: { notes: label }, parts: { tempo: 0, rhythm: 0, pitch: 0, hands: 0, reading: 0, texture: 0, structure: 0, length: 0 }, warnings: 0, bpm: 100 };
};
const manifest = (order?: Manifest['order']): Manifest => ({ schemaVersion: 1, name: 'synthetic', licence: 'CC0', publishable: true, label: { name: 'place', min: 1, max: 9 }, ...(order ? { order } : {}), items: [] });
const candidates = { leaps: { weights: { leapPoints: 1, range: 0 } }, range: { weights: { leapPoints: 0, range: 1 } } };

describe('candidate weights side by side (core_08.AC22)', () => {
  it('core_08.AC22 a candidate names only what differs from the weights in the game', () => {
    const w = weightsOf({ weights: { leapPoints: 0.9 } });
    expect(w[at('leapPoints')]).toBe(0.9);
    expect(w.filter((_, i) => i !== at('leapPoints'))).toEqual(fitPrior().filter((_, i) => i !== at('leapPoints')));
    expect(candidatesSchema.safeParse({ a: { weights: { leapPoint: 1 } } }).success).toBe(false);
    expect(candidatesSchema.safeParse({ a: { weights: { leapPoints: -1 } } }).success).toBe(false);
  });

  it('core_08.AC22 names every stretch a candidate orders worse than the reference', () => {
    const items = [1, 2, 3, 4, 5, 6].map((n) => item(n));
    const check = checkWeights(manifest('within-book'), () => items, candidates, 'leaps');
    expect(check.rows[0]!.measures['leaps']!.accuracy).toBe(1);
    expect(check.rows[0]!.measures['range']!.accuracy).toBe(0);
    expect(check.worse['range']).toEqual(check.rows.map((r) => r.name));
    expect(check.worse['leaps']).toBeUndefined();
    expect(check.tails).toEqual({});
    expect(weightsReport('synthetic', check, 'leaps').join('\n')).toContain('range: worse than leaps in 3 of 3');
  });

  it('core_08.AC22 reads the bars joined the way a candidate asks, and fits the tail on a set of grades', () => {
    const peaks: number[] = [];
    const items = [1, 3, 5, 7, 9].map((n) => item(n));
    const check = checkWeights(manifest(), (peak) => (peaks.push(peak), items), { ...candidates, old: { peak: 0.5, beginnerEnd: 2 } }, 'today');
    expect(peaks.sort()).toEqual([0, 0.5]);
    expect(check.tails['leaps']!.items).toBe(5);
    expect(check.tails['old']!.used).toBeGreaterThan(0);
  });
});
