import { describe, expect, it } from 'vitest';
import { chartWith } from '../../../tests/helpers/charts';
import { PPQ } from '../chart/time';
import { shapeChart } from '../trainer/shapeTrainer';
import { SHAPE_REWARD } from './trainerReward';
import { payPoints, payScore } from './payRuler';
import { lineXp } from './playXp';

const even = (notes: number[]) => lineXp({ notes, ms: notes.map((_, i) => i * 1000), misses: 0 });
const scale = (fifths: number) => Math.round(SHAPE_REWARD.perScore * payScore(shapeChart({ hand: 'RH', shape: 'scale', mode: 'major', fifths })));

describe('the pay ruler (ft_0_10.AC14)', () => {
  it('ft_0_10.AC14 scales pay what they were settled to pay, more for each sharp or flat', () => {
    expect([0, 1, 2, 3, 4, 5, 6, 7].map(scale)).toEqual([9, 11, 14, 16, 18, 20, 22, 25]);
    expect([-1, -4, -7].map(scale)).toEqual([11, 18, 25]);
  });

  it('ft_0_10.AC14 black keys never make a short line pay like a piece', () => {
    expect(even([60])).toBeLessThanOrEqual(1);
    expect(even([66])).toBeLessThanOrEqual(2);
    expect(even([60, 62, 64, 62])).toBeLessThanOrEqual(3);
    expect(even([60, 62, 66, 62])).toBeLessThanOrEqual(4);
    expect(even([61, 63, 66, 68])).toBeLessThanOrEqual(8);
  });

  it('a chart with more in it is worth more', () => {
    const run = (dur: number) => chartWith(Array.from({ length: 16 }, (_, i) => ({ tick: i * dur, dur, midi: 60 + (i % 5) })), { tempoMap: [{ tick: 0, bpm: 90 }] });
    expect(payPoints(run(PPQ / 2))).toBeGreaterThan(payPoints(run(PPQ)));
  });
});
