/**
 * The features the fit on page order sees (core_08 rule 18): all of the score, not only the bars' means. A piece's
 * score is the mean of its bars plus `peak` of the way to its hardest bar (none since the fit of ft_1_59 slice 2), plus
 * terms of the piece (its range, key signature, length, clefs, changes); so each bar feature enters as the load the score
 * counts for it (`featureLoad`), that blend of its mean and the hardest bar's value, and each piece term as the number it is multiplied by. Today's weights over these features give today's score, so the fit starts from
 * the score as it is and only moves a weight where the books say so. The hardest bar is the one today's weights find, unless others are given.
 */
import { DIFFICULTY_WEIGHTS, featureLoad, type BarFeatures, type Difficulty } from '../../src/core/difficulty';

const BAR = Object.keys(DIFFICULTY_WEIGHTS.bar) as (keyof typeof DIFFICULTY_WEIGHTS.bar & keyof BarFeatures)[];

/** The bar features, then the piece terms: how far the range goes past a five-finger span, sharps or flats, doublings of length past 4 bars, both clefs, and the meter, key and tempo changes together. */
export const FIT_FEATURES = [...BAR, 'range', 'keySignature', 'length', 'bothClefs', 'changes'] as const;

/** Today's weights, one for each of `FIT_FEATURES`; the three kinds of change are one feature, weighted as today's mix of them. */
export function fitPrior(): number[] {
  return [...BAR.map((f) => DIFFICULTY_WEIGHTS.bar[f]), DIFFICULTY_WEIGHTS.piece.range, DIFFICULTY_WEIGHTS.piece.keySignature, DIFFICULTY_WEIGHTS.piece.length, DIFFICULTY_WEIGHTS.piece.bothClefs, 1];
}

/**
 * A scored piece as the fit sees it; `peak` is how far the bar features go from their mean to the hardest bar's (today's by
 * default), and `weights` (one for each of `FIT_FEATURES`, today's by default) are those the hardest bar is found with.
 */
export function fitFeaturesOf(d: Difficulty, peak: number = DIFFICULTY_WEIGHTS.piece.peak, weights: readonly number[] = fitPrior()): number[] {
  const w = DIFFICULTY_WEIGHTS;
  const presses = d.bars.reduce((sum, b) => sum + b.features.presses, 0);
  // the bar the score counts as the hardest: the first at the largest raw score under these weights (a bar with nothing to play scores 0)
  const raw = (b: Difficulty['bars'][number]) => (b.features.presses > 0 ? BAR.reduce((s, f, i) => s + weights[i]! * featureLoad(b.features[f]), 0) : 0);
  const hardest = d.bars.reduce<Difficulty['bars'][number] | null>((best, b) => (best === null || raw(b) > raw(best) ? b : best), null);
  const bar = BAR.map((f) => {
    const mean = presses > 0 ? d.bars.reduce((s, b) => s + featureLoad(b.features[f]) * b.features.presses, 0) / presses : 0;
    return (1 - peak) * mean + peak * (hardest && hardest.features.presses > 0 ? featureLoad(hardest.features[f]) : 0);
  });
  const p = d.piece;
  const changes = w.piece.meterChanges * p.meterChanges + w.piece.keyChanges * p.keyChanges + w.piece.tempoChanges * p.tempoChanges;
  return [...bar, Math.max(0, p.range - 4), p.keySignature, Math.log2(Math.max(1, p.bars / 4)), p.bothClefs ? 1 : 0, changes];
}
