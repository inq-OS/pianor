// Covers ft_1_30.AC9 (where the hand moves along the keyboard, from the fingering).
import { describe, expect, it } from 'vitest';
import { chartWith } from '../../../tests/helpers/charts';
import type { Chart } from '../chart';
import { sliceChart } from '../chart/section';
import { handShiftMap, handShifts, sectionShiftMap } from './shifts';

/** One track of quarter notes; `fingers` are written where given. */
function chartOf(midis: number[], hand: 'RH' | 'LH' = 'RH', fingers: (number | undefined)[] = []): Chart {
  const chart = chartWith(midis.map((midi, i) => ({ tick: i * 480, dur: 480, midi, track: hand === 'RH' ? 'rh' : 'lh' })));
  return { ...chart, notes: chart.notes.map((n, i) => (fingers[i] ? { ...n, finger: fingers[i] } : n)) };
}

describe('the arrows of a practised section (ft_1_30.AC10)', () => {
  it('are the whole piece\'s, at the section\'s own notes, whichever bars are practised', () => {
    const whole = chartOf([60, 62, 64, 65, 67, 69, 71, 72, 74, 76, 77, 79, 77, 76, 74, 72, 71, 69, 67, 65, 64, 62, 60, 60]);
    const moves = [...handShiftMap(whole)];
    expect(moves.length).toBeGreaterThan(1);
    for (let bar = 0; bar < whole.bars.length; bar++) {
      const section = sliceChart(whole, bar, bar);
      const own = moves.filter(([n]) => whole.notes[n]!.bar === bar).map(([n, direction]) => [n - 4 * bar, direction]);
      expect([...sectionShiftMap(whole, section, bar)]).toEqual(own);
    }
  });
});

describe('hand shifts (ft_1_30.AC9)', () => {
  it('a piece in one hand position has none', () => {
    expect(handShifts(chartOf([60, 62, 64, 65, 67, 65, 64, 62]))).toEqual([]);
  });

  it('the thumb turning under in the C major scale moves the hand up at F, and back down at E', () => {
    const shifts = handShifts(chartOf([60, 62, 64, 65, 67, 69, 71, 72, 71, 69, 67, 65, 64, 62, 60, 60]));
    expect(shifts[0]).toEqual({ note: 3, direction: 'up', keys: 3 });
    expect(shifts.at(-1)!.direction).toBe('down');
  });

  it('the left hand mirrors: going down the keyboard is down', () => {
    const shifts = handShifts(chartOf([60, 59, 57, 55, 53, 52, 50, 48], 'LH'));
    expect(shifts).toEqual([{ note: 3, direction: 'down', keys: 3 }]);
  });

  it('a broken chord or an Alberti bass played from its chord position has none', () => {
    expect(handShifts(chartOf([60, 64, 67, 64, 60, 64, 67, 64], 'RH', [1, 2, 3, 2, 1, 2, 3, 2]))).toEqual([]);
    expect(handShifts(chartOf([60, 64, 67, 64, 60, 64, 67, 64]))).toEqual([]);
    expect(handShifts(chartOf([48, 55, 52, 55, 48, 55, 52, 55], 'LH', [5, 1, 3, 1, 5, 1, 3, 1]))).toEqual([]);
    expect(handShifts(chartOf([48, 55, 52, 55, 48, 55, 52, 55], 'LH'))).toEqual([]);
  });

  it('a thumb going under in a one-octave scale moves the hand once', () => {
    expect(handShifts(chartOf([60, 62, 64, 65, 67, 69, 71, 72]))).toEqual([{ note: 3, direction: 'up', keys: 3 }]);
  });

  it('the C arpeggio moves the hand where the thumb goes under, not on every note', () => {
    const shifts = handShifts(chartOf([60, 64, 67, 72, 76, 79], 'RH', [1, 2, 3, 1, 2, 3]));
    expect(shifts).toEqual([{ note: 3, direction: 'up', keys: 7 }]);
  });

  it('follows the fingers the author wrote', () => {
    // 1 on C, then 1 on G: the hand jumps up four keys
    const shifts = handShifts(chartOf([60, 67, 69, 71], 'RH', [1, 1]));
    expect(shifts[0]).toEqual({ note: 1, direction: 'up', keys: 4 });
  });

  it('prefers the level\u2019s hand position, so a tune that leaves it moves the hand once and comes back', () => {
    // Twinkle's first bars, C C G G A A G F F E E D D C, in the C position (C4 1 to G4 5)
    const tune = chartOf([60, 60, 67, 67, 69, 69, 67, 65, 65, 64, 64, 62, 62, 60]);
    const level = { fingerings: { RH: { C4: 1, D4: 2, E4: 3, F4: 4, G4: 5 } } };
    const shifts = handShifts(tune, level);
    expect(shifts.map((s) => s.direction)).toEqual(['up', 'down']);
    expect(handShiftMap(tune, level)).toEqual(new Map(shifts.map((s) => [s.note, s.direction])));
  });
});
