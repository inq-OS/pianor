// Covers ft_1_59.AC1: a book number is fitted to the 61 keys where it enters the game.
import { describe, expect, it } from 'vitest';
import { parseChart } from '../chart';
import { chartFromAbc } from '../../../tests/helpers/charts';
import { fitToKeyboard } from './keyboardFit';

const pitches = (chart: ReturnType<typeof chartFromAbc>) => chart.notes.map((n) => n.midi);

describe('fitting a printed number to the keyboard (ft_1_59 rule 2)', () => {
  it('ft_1_59.AC1 leaves a number that fits the 61 keys as it is', () => {
    const chart = chartFromAbc('C E G c | c4 |', { length: '1/4' });
    const fit = fitToKeyboard(chart);
    expect(fit).toEqual({ chart, octaves: 0, folded: 0 });
  });

  it('ft_1_59.AC1 moves a whole number that is too high down by octaves, so every interval stays', () => {
    const chart = chartFromAbc("c' e' g' d'' | c''4 |", { length: '1/4' });
    const fit = fitToKeyboard(chart);
    expect(fit.octaves).toBe(-1);
    expect(fit.folded).toBe(0);
    expect(pitches(fit.chart)).toEqual(pitches(chart).map((m) => m - 12));
    expect(fit.chart.notes[0]!.spelling).toEqual({ step: 'C', alter: 0, octave: 5 });
    expect(parseChart(fit.chart).ok).toBe(true);
  });

  it('ft_1_59.AC1 moves the fewest octaves, keeping the number as near its print as the keys allow', () => {
    const chart = chartFromAbc('C,,, E,, G,, C, | C4 |', { length: '1/4' });
    const fit = fitToKeyboard(chart);
    expect(fit.octaves).toBe(1);
    expect(Math.min(...pitches(fit.chart))).toBe(36);
  });

  it('ft_1_59.AC1 folds when the number spans few enough keys but no whole octave brings it onto them', () => {
    // F2 to F7: 60 keys, but one octave down puts F1 below the keys
    const chart = chartFromAbc("F,, c f c' | f''4 |", { length: '1/4' });
    const fit = fitToKeyboard(chart);
    expect(fit.octaves).toBe(0);
    expect(fit.folded).toBe(1);
    expect(pitches(fit.chart)).toEqual([41, 72, 77, 84, 89]);
  });

  it('ft_1_59.AC1 folds only the notes outside the keys when the number spans more than 61 of them', () => {
    const chart = chartFromAbc("C,,, E,, G,, C, | d''4 |", { length: '1/4' });
    const fit = fitToKeyboard(chart);
    expect(fit.octaves).toBe(0);
    expect(fit.folded).toBe(2);
    expect(pitches(fit.chart)).toEqual([36, 40, 43, 48, 86]);
    expect(fit.chart.range).toEqual({ low: 36, high: 86 });
    expect(parseChart(fit.chart).ok).toBe(true);
  });
});
