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
    expect(fit).toEqual({ chart, octaves: 0, folded: 0, broken: 0 });
  });

  it('ft_1_59.AC1 leaves a number with no notes as it is', () => {
    const chart = { ...chartFromAbc('C4 |', { length: '1/4' }), notes: [] };
    expect(fitToKeyboard(chart)).toEqual({ chart, octaves: 0, folded: 0, broken: 0 });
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

  it('ft_1_59.AC1 counts a grace below the keys when it moves a whole number, and moves it with the notes', () => {
    const chart = chartFromAbc('{B,,,}C,, E,, G,, C, | C4 |', { length: '1/4' });
    const fit = fitToKeyboard(chart);
    expect(fit.octaves).toBe(1);
    expect(fit.chart.graces![0]!.pitch.midi).toBe(chart.graces![0]!.pitch.midi + 12);
    expect(parseChart(fit.chart).ok).toBe(true);
  });

  it('ft_1_59.AC1 moves a grace and an ornament note with their folded main note, so they stay beside it', () => {
    const chart = chartFromAbc("{D,,,}C,,, !trill!E,, G,, C, | d''4 |", { length: '1/4' });
    const fit = fitToKeyboard(chart);
    expect(fit.octaves).toBe(0);
    const c = fit.chart.notes[0]!.midi;
    expect(c).toBe(36);
    expect(fit.chart.graces![0]!.pitch.midi).toBe(38);
    expect(fit.chart.ornaments![0]!.upper!.midi - fit.chart.notes[1]!.midi).toBe(chart.ornaments![0]!.upper!.midi - chart.notes[1]!.midi);
    expect(parseChart(fit.chart).ok).toBe(true);
  });

  it('ft_1_59.AC1 folds a grace alone when only it is outside the keys', () => {
    const chart = chartFromAbc("{B,,,}C,, E,, G,, C, | d''4 |", { length: '1/4' });
    const fit = fitToKeyboard(chart);
    expect(fit.chart.notes[0]!.midi).toBe(36);
    expect(fit.chart.graces![0]!.pitch.midi).toBe(47);
    expect(parseChart(fit.chart).ok).toBe(true);
  });

  it('ft_1_59.AC1 keeps one key where folding lays two notes of a chord on it', () => {
    // C1 and C2 under a B6, too wide to move together: C1 folds onto C2, which is one key pressed once
    const chart = chartFromAbc("[C,,,C,,b'] E,, G,, C, | d''4 |", { length: '1/4' });
    const fit = fitToKeyboard(chart);
    expect(fit.chart.notes.filter((n) => n.tick === 0).map((n) => n.midi)).toEqual([36, 95]);
    expect(parseChart(fit.chart).ok).toBe(true);
  });

  it('ft_1_59.AC1 moves the whole run over the top key down, cut at the rest and the bar line beside it, so no step of it breaks', () => {
    // a low C2 in the left hand's place keeps the number from moving whole; the run climbs to E7 and back
    const chart = chartFromAbc("C,, C E z | c'' d'' e'' d'' | c'' b' a' g' | z C E C |", { length: '1/4' });
    const low = { ...chart, notes: chart.notes.map((n, i) => (i === 0 ? { ...n, midi: 36, spelling: { step: 'C' as const, alter: 0 as const, octave: 2 } } : n)) };
    const run = (c: typeof chart) => pitches(c).slice(3, 11);
    const fit = fitToKeyboard(low);
    expect(fit.octaves).toBe(0);
    expect(run(fit.chart)).toEqual(run(low).map((m) => m - 12));
    expect(pitches(fit.chart).slice(0, 3)).toEqual(pitches(low).slice(0, 3));
    expect(fit.folded).toBe(8);
    expect(fit.broken).toBe(0);
  });
});
