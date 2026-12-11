// Covers core_08.AC25.
import { describe, expect, it } from 'vitest';
import { chartWith } from '../../tests/helpers/charts';
import { PPQ } from '../../src/core/chart/time';
import { entropyOf, pitchEntropy } from './pitchEntropy';

const Q = PPQ;
const line = (midis: number[], track = 'rh') => midis.map((midi, i) => ({ tick: i * Q, dur: Q, midi, track }));

describe('pitch entropy (core_08.AC25)', () => {
  it('core_08.AC25 is 0 for one pitch, 1 bit for two used evenly, 2 for four, and 0 for nothing', () => {
    expect(entropyOf([60, 60, 60])).toBe(0);
    expect(entropyOf([60, 62, 60, 62])).toBeCloseTo(1);
    expect(entropyOf([60, 62, 64, 65])).toBeCloseTo(2);
    expect(entropyOf([])).toBe(0);
  });

  it('core_08.AC25 is higher for a tune that uses many pitches than for one that keeps to a few', () => {
    const few = pitchEntropy(chartWith(line([60, 62, 60, 62, 60, 62, 60, 62])));
    const many = pitchEntropy(chartWith(line([60, 62, 64, 65, 67, 69, 71, 72])));
    expect(few).toBeCloseTo(1);
    expect(many).toBeCloseTo(3);
  });

  it('core_08.AC25 reads each hand alone and averages them: a left hand on one pitch halves a right hand on four', () => {
    const both = pitchEntropy(chartWith([...line([60, 62, 64, 65]), ...line([48, 48, 48, 48], 'lh')]));
    expect(both).toBeCloseTo(1);
  });

  it('core_08.AC25 counts a tied-on note once, and ignores the accompaniment track', () => {
    const tied = pitchEntropy(chartWith([{ tick: 0, dur: Q, midi: 60, tieNext: true }, { tick: Q, dur: Q, midi: 60 }, { tick: 2 * Q, dur: Q, midi: 62 }, { tick: 3 * Q, dur: Q, midi: 62 }]));
    expect(tied).toBeCloseTo(0.918, 2); // 60, 62, 62: the tie is no second 60
    const withBacking = pitchEntropy(chartWith([...line([60, 60, 60, 60]), ...line([40, 41, 42, 43], 'bk')]));
    expect(withBacking).toBe(0);
  });
});
