/** The slurs and swells of a tune the game makes, as the player's settings have them (core_21 rule 44). */
import type { Chart } from '../core/chart';
import { madeSignsOn, type LearnSettings } from '../core/learn/progress';
import { withSigns } from '../core/templates';

export const signed = (chart: Chart, settings: Pick<LearnSettings, 'madeSigns'>): Chart => (madeSignsOn(settings) ? withSigns(chart) : chart);
