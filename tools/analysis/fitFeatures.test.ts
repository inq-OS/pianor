// Covers core_08.AC26, ft_1_59.AC4.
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

describe('the ways of joining bars the acceptance compares (ft_1_59 slice 2)', () => {
  it('ft_1_59.AC4 joins the bar features by their mean, half way to the hardest bar, or by the hardest bar alone', () => {
    const d = difficultyOf(charts['a hard bar among easy ones']);
    const bars = FIT_FEATURES.length - 5;
    const mean = fitFeaturesOf(d, 0).slice(0, bars);
    const hardest = fitFeaturesOf(d, 1).slice(0, bars);
    const half = fitFeaturesOf(d, 0.5).slice(0, bars);
    half.forEach((v, i) => expect(v).toBeCloseTo((mean[i]! + hardest[i]!) / 2, 9));
    expect(hardest.some((v, i) => v > mean[i]!)).toBe(true);
    expect(fitFeaturesOf(d, 0).slice(bars)).toEqual(fitFeaturesOf(d, 1).slice(bars));
  });
});
