/**
 * How much a play or an exercise is worth in XP (ft_0_10 AC9, AC10; ft_1_29.AC9): the features of core_08 under weights of
 * their own. The difficulty score is fitted to order whole pieces and changes whenever a better fit arrives; what a scale,
 * a line of four notes or a two-bar tune pays was settled by hand and must not move with it (a weight that is right for a
 * whole piece can triple the pay of a scale on black keys). So the pay has its own ruler and only a decision about pay
 * changes it. Pure.
 */
import type { Chart } from '../chart/index.ts';
import { difficultyOf, evenPointsWithin, type BarFeatures, type PointLimits } from '../difficulty/index.ts';

/** `AX-3 provisional:` the weights and limits XP was settled with. TODO(R2) in ft_0_10: settle them again after a playtest. */
export const PAY_RULER = {
  bar: {
    onsetsPerSecond: 1.08,
    rhythm: 1.11,
    leapPoints: 0.11,
    shifts: 1.59,
    accidentals: 0.97,
    chordNotes: 0.43,
    handsParallel: 0.66,
    handsOverHeld: 1.78,
    handsContrary: 2.45,
    handsTwoRhythms: 3.69,
    extraVoices: 2.47,
    graces: 1.23,
  } satisfies Partial<Record<keyof BarFeatures, number>>,
  piece: { meterChanges: 1.24, keyChanges: 1.86, tempoChanges: 0.62, keySignature: 0.73, range: 0.33, bothClefs: 1.34, length: 1.25 },
  limits: { scaleStarts: [1.8, 2.75, 3.9, 6.7, 10.4, 11.9, 13.6, 15.5, 17.8], beginnerEnd: 20.3, tail: 40.6 } satisfies PointLimits,
} as const;

/** What pay counts of a bar: a wide chord struck again counts as a shift here, as it did when XP was settled. */
const counted = (f: BarFeatures, key: keyof typeof PAY_RULER.bar): number => (key === 'shifts' ? f.shifts + f.wideAgain : f[key]);

const BAR = Object.entries(PAY_RULER.bar) as [keyof typeof PAY_RULER.bar, number][];

/** What the chart is worth as a score: the mean of its bars by their presses, plus the piece's own terms. */
export function payScore(chart: Chart): number {
  const d = difficultyOf(chart);
  const presses = d.bars.reduce((sum, b) => sum + b.features.presses, 0);
  const bars = d.bars.reduce((sum, b) => sum + b.features.presses * BAR.reduce((s, [key, weight]) => s + weight * counted(b.features, key), 0), 0);
  const w = PAY_RULER.piece;
  const p = d.piece;
  return (presses > 0 ? bars / presses : 0)
    + w.meterChanges * p.meterChanges + w.keyChanges * p.keyChanges + w.tempoChanges * p.tempoChanges
    + w.keySignature * p.keySignature + w.range * Math.max(0, p.range - 4) + (p.bothClefs ? w.bothClefs : 0)
    + w.length * Math.log2(Math.max(1, p.bars / 4));
}

/** The same in points, 1 to 100, not rounded: one XP each for a play (`PLAY_REWARD`), so a play a hair under the written tempo is paid a hair less. */
export const payPoints = (chart: Chart): number => evenPointsWithin(payScore(chart), PAY_RULER.limits);
