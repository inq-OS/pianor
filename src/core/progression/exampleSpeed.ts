/**
 * How fast the game's examples sound for a player (ft_1_20 rule on examples): one number for every character and trainer, in
 * percent of the tempo written. Pure.
 */
import type { SlideRange } from '../layout/slideBar.ts';

export const EXAMPLE_SPEED: SlideRange & { readonly normal: number } = { min: 50, max: 300, step: 25, normal: 100 };

/** One step quicker (1) or slower (-1), on the steps; the same at an end. */
export function nextExampleSpeed(percent: number, direction: 1 | -1): number {
  const { min, max, step } = EXAMPLE_SPEED;
  const next = direction > 0 ? (Math.floor(percent / step) + 1) * step : (Math.ceil(percent / step) - 1) * step;
  return Math.min(max, Math.max(min, next));
}

/** The speed as its button writes it: ×1.5, with the language's own decimal sign. */
export const exampleSpeedMark = (percent: number, language: string): string => `×${(percent / 100).toLocaleString(language, { maximumFractionDigits: 2 })}`;
