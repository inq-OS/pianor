import { describe, expect, it } from 'vitest';
import { chartWith } from '../../../tests/helpers/charts';
import { PPQ } from '../chart/time';
import { evenPointsWithin, pointsWithin } from '../difficulty';
import { shapeChart } from '../trainer/shapeTrainer';
import { SHAPE_REWARD } from './trainerReward';
import { PAY_RULER, payPoints, payScore } from './payRuler';
import { lineXp, retimed } from './playXp';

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

  it('ft_0_10.AC14 a play a percent under the written tempo is paid nearly the same, at any tempo', () => {
    const eight = chartWith(Array.from({ length: 8 }, (_, i) => ({ tick: i * PPQ, dur: PPQ, midi: 60 + (i % 5) })), { tempoMap: [{ tick: 0, bpm: 90 }] });
    for (let ratio = 1; ratio > 0.3; ratio -= 0.01) {
      const [faster, slower] = [payPoints(retimed(eight, ratio)), payPoints(retimed(eight, ratio - 0.01))];
      expect(slower).toBeLessThanOrEqual(faster);
      expect(slower / faster).toBeGreaterThan(0.95);
    }
  });

  it('ft_0_10.AC14 the points paid climb without a jump and stay within one of the whole points', () => {
    let before = 1;
    for (let score = 0; score < 120; score += 0.01) {
      const points = evenPointsWithin(score, PAY_RULER.limits);
      expect(points).toBeGreaterThanOrEqual(before);
      expect(points - before).toBeLessThan(0.1);
      expect(Math.abs(points - pointsWithin(score, PAY_RULER.limits))).toBeLessThanOrEqual(1);
      before = points;
    }
  });

  it('ft_0_10.AC14 a wide chord struck again keeps the pay it was settled with, though the score counts no shift for it', () => {
    const octaves = (keys: number[]) => payScore(chartWith(keys.flatMap((low, i) => [low, low + 12].map((midi) => ({ tick: i * PPQ, dur: PPQ, midi })))));
    // the same keys four times: three shifts paid, as for an octave that moves a step each time, whose range is what it pays more
    expect(octaves([60, 62, 60, 62]) - octaves([60, 60, 60, 60])).toBeCloseTo(PAY_RULER.piece.range, 5);
  });

  it('a chart with more in it is worth more', () => {
    const run = (dur: number) => chartWith(Array.from({ length: 16 }, (_, i) => ({ tick: i * dur, dur, midi: 60 + (i % 5) })), { tempoMap: [{ tick: 0, bpm: 90 }] });
    expect(payPoints(run(PPQ / 2))).toBeGreaterThan(payPoints(run(PPQ)));
  });
});
