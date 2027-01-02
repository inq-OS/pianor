/** The slurs and swells of a tune the game makes, as the player's settings have them (core_21 rule 44). */
import type { Chart } from '../core/chart';
import { madeSignsOn, type LearnSettings } from '../core/learn/progress';
import type { Passage } from '../core/sight/passage';
import { withSigns } from '../core/templates';

export const signed = (chart: Chart, settings: Pick<LearnSettings, 'madeSigns'>): Chart => (madeSignsOn(settings) ? withSigns(chart) : chart);

/** A passage of First sight with its signs; one in a style is phrased by its swing, not by slurs of two bars. */
export const signedPassage = (passage: Passage, settings: Pick<LearnSettings, 'madeSigns'>): Passage =>
  passage.derivation ? { ...passage, chart: signed(passage.chart, settings) } : passage;
