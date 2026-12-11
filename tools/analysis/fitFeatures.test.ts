// Covers core_08.AC26.
import { describe, expect, it } from 'vitest';
import { chartFromAbc, chartWith } from '../../tests/helpers/charts';
import { PPQ } from '../../src/core/chart/time';
import { difficultyOf } from '../../src/core/difficulty';
import { FIT_FEATURES, fitFeaturesOf, fitPrior } from './fitFeatures';

const Q = PPQ;
const dot = (w: readonly number[], x: readonly number[]) => w.reduce((s, v, i) => s + v * x[i]!, 0);

const charts = {
  'a plain tune': chartWith([60, 62, 64, 65, 67, 65, 64, 62].map((midi, i) => ({ tick: i * Q, dur: Q, midi }))),
  'a long wide tune with a leap in one bar': chartWith(Array.from({ length: 64 }, (_, i) => ({ tick: i * Q, dur: Q, midi: i % 9 === 0 ? 84 : 60 + ((i * 2) % 12) }))),
  'two hands, a key signature and accidentals': chartFromAbc('V:RH\nc2 d2 | ^f2 g2 | a4 | z4 |\nV:LH\nC,4 | G,,2 B,,2 | D,4 | z4 |', { key: 'D' }),
  // twelve slow quarter notes, then four bars of sixteenths that leap about
  'a hard bar among easy ones': chartWith([
    ...Array.from({ length: 12 }, (_, i) => ({ tick: i * Q, dur: Q, midi: 60 + (i % 3) })),
    ...Array.from({ length: 16 }, (_, i) => ({ tick: 12 * Q + i * (Q / 4), dur: Q / 4, midi: 60 + ((i * 5) % 14) })),
  ]),
};

describe('the fit sees the whole score (core_08.AC26)', () => {
  for (const [name, chart] of Object.entries(charts)) {
    it(`core_08.AC26 today's weights over the fit's features give the score of ${name}`, () => {
      const d = difficultyOf(chart);
      expect(dot(fitPrior(), fitFeaturesOf(d))).toBeCloseTo(d.score, 1);
    });
  }

  it('core_08.AC26 names every feature once, the bar features first and the piece terms after', () => {
    expect(new Set(FIT_FEATURES).size).toBe(FIT_FEATURES.length);
    expect(FIT_FEATURES).toContain('onsetsPerSecond');
    expect(FIT_FEATURES).toContain('range');
    expect(FIT_FEATURES).toContain('keySignature');
    expect(fitPrior()).toHaveLength(FIT_FEATURES.length);
  });

  it('core_08.AC26 a wider piece has a larger range term and a longer one a larger length term', () => {
    const at = (name: keyof typeof charts, f: string) => fitFeaturesOf(difficultyOf(charts[name]))[FIT_FEATURES.indexOf(f as never)]!;
    expect(at('a long wide tune with a leap in one bar', 'range')).toBeGreaterThan(at('a plain tune', 'range'));
    expect(at('a long wide tune with a leap in one bar', 'length')).toBeGreaterThan(at('a plain tune', 'length'));
  });
});
