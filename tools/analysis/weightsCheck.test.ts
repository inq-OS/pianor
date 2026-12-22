import { describe, expect, it } from 'vitest';
import type { BenchItem } from './bench';
import { difficultyOf, featureLoad } from '../../src/core/difficulty';
import { FIT_FEATURES, fitFeaturesOf, fitPrior } from './fitFeatures';
import { readScore, type Manifest } from './labelledSet';
import { candidatesSchema, checkWeights, weightsOf, weightsReport } from './weightsCheck';

const at = (f: (typeof FIT_FEATURES)[number]) => FIT_FEATURES.indexOf(f);
/** A piece whose leaps grow with its label and whose range runs backwards. */
const item = (label: number, book = 'a'): BenchItem => {
  const fit = FIT_FEATURES.map(() => 0);
  fit[at('leapPoints')] = label;
  fit[at('range')] = 10 - label;
  return { id: `${book}${label}`, book, label, fit, measures: { notes: label }, parts: { tempo: 0, rhythm: 0, pitch: 0, hands: 0, reading: 0, texture: 0, structure: 0, length: 0 }, warnings: 0, bpm: 100, tempoAssumed: false };
};
const manifest = (order?: Manifest['order']): Manifest => ({ schemaVersion: 1, name: 'synthetic', licence: 'CC0', publishable: true, label: { name: 'place', min: 1, max: 9 }, ...(order ? { order } : {}), items: [] });
const candidates = { leaps: { weights: { leapPoints: 1, range: 0 } }, range: { weights: { leapPoints: 0, range: 1 } } };

describe('candidate weights side by side (core_08.AC29)', () => {
  it('core_08.AC29 a candidate names only what differs from the weights in the game', () => {
    const w = weightsOf({ weights: { leapPoints: 0.9 } });
    expect(w[at('leapPoints')]).toBe(0.9);
    expect(w.filter((_, i) => i !== at('leapPoints'))).toEqual(fitPrior().filter((_, i) => i !== at('leapPoints')));
    expect(candidatesSchema.safeParse({ a: { weights: { leapPoint: 1 } } }).success).toBe(false);
    expect(candidatesSchema.safeParse({ a: { weights: { leapPoints: -1 } } }).success).toBe(false);
  });

  it('core_08.AC29 says of each candidate whether it orders the set better than the reference, and where it clearly loses', () => {
    const items = Array.from({ length: 24 }, (_, n) => item(n + 1));
    const read = (reference: string) => checkWeights(manifest('within-book'), () => items, candidates, { reference, graded: false });
    const check = read('leaps');
    expect(check.rows[0]!.measures['leaps']!.accuracy).toBe(1);
    expect(check.rows[0]!.measures['range']!.accuracy).toBe(0);
    expect(check.verdicts['range']!.accepted).toBe(false);
    expect(check.verdicts['leaps']).toBeUndefined();
    expect(check.tails).toEqual({});
    expect(weightsReport('synthetic', check, 'leaps').join('\n')).toContain('range: does not pass, clearly worse in a (-100.0); a, first half (-100.0); a, second half (-100.0)');
    expect(weightsReport('synthetic', read('range'), 'range').join('\n')).toContain('leaps: PASSES, better. Pairs in order against range: +100.0 points in a (+100.0 to +100.0)');
  });

  it('core_08.AC29 scores each candidate on the set read with its own way of joining bars and its own weights', () => {
    // read with the bars joined half way to the hardest, the leaps run backwards
    const read = (peak: number, weights: readonly number[]) => [1, 2, 3, 4].map((n) => (peak === 0.5 && weights[at('range')] === 0 ? { ...item(n), fit: item(5 - n).fit } : item(n)));
    const check = checkWeights(manifest('within-book'), read, { ...candidates, peaked: { peak: 0.5, weights: { leapPoints: 1, range: 0 } } }, { reference: 'leaps', graded: false });
    expect(check.rows[0]!.measures['leaps']!.accuracy).toBe(1);
    expect(check.rows[0]!.measures['peaked']!.accuracy).toBe(0);
  });

  it('core_08.AC29 fits each tail on a set of grades only, and names the pieces that could not be read', () => {
    const items = [1, 3, 5, 7, 9].map((n) => item(n));
    const graded = checkWeights(manifest(), () => items, { ...candidates, low: { beginnerEnd: 2 } }, { reference: 'today', graded: true });
    expect(graded.tails['leaps']!.items).toBe(5);
    expect(graded.tails['low']!.used).toBeGreaterThan(0);
    const pages = checkWeights(manifest(), () => items, candidates, { reference: 'today', graded: false });
    expect(pages.tails).toEqual({});
    expect(weightsReport('synthetic', pages, 'today', [{ id: 'x', reason: 'no such file' }])).toContain('  x: no such file');
  });

  it('core_08.AC29 the hardest bar is found with the weights given', () => {
    const chart = readScore('content/pieces/both-hands');
    if (!chart.ok) throw new Error(chart.reason);
    const d = difficultyOf(chart.chart);
    const only = (f: (typeof FIT_FEATURES)[number]) => FIT_FEATURES.map((g) => (g === f ? 1 : 0));
    const most = (f: 'onsetsPerSecond' | 'leapPoints') => Math.max(...d.bars.filter((b) => b.features.presses > 0).map((b) => featureLoad(b.features[f])));
    expect(fitFeaturesOf(d, 1, only('leapPoints'))[at('leapPoints')]).toBe(most('leapPoints'));
    expect(fitFeaturesOf(d, 1, only('onsetsPerSecond'))[at('onsetsPerSecond')]).toBe(most('onsetsPerSecond'));
  });
});
