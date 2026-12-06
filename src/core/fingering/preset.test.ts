// Covers ft_1_44.AC4 (a chord placed with a preset gets the auto-fingering's fingers).
import { describe, expect, it } from 'vitest';
import { bestFingering } from './search';
import { presetFingers } from './preset';

describe('finger marks filled from the auto-fingering (ft_1_44 rule 2)', () => {
  it('ft_1_44.AC4 a chord gets the fingers the auto-fingering gives it, lowest key first, in the hand asked', () => {
    const marks = presetFingers([67, 60, 64], 'R');
    const searched = bestFingering('RH', [{ pitches: [60, 64, 67], start: 0, end: 1 }]).fingers[0]!;
    expect(marks).toEqual([60, 64, 67].map((midi, i) => ({ midi, finger: searched[i]!, hand: 'R' })));
    expect(marks.map((m) => m.finger)).toEqual([1, 3, 5]);
    expect(presetFingers([48, 52, 55], 'L').map((m) => m.finger)).toEqual([5, 3, 1]);
  });

  it('the chords before it are kept as written, so the move from the last one is weighed', () => {
    const alone = presetFingers([60, 65, 69], 'R');
    const after = presetFingers([60, 65, 69], 'R', [[{ midi: 60, finger: 1 }, { midi: 64, finger: 3 }, { midi: 67, finger: 5 }]]);
    const searched = bestFingering('RH', [{ pitches: [60, 64, 67], start: 0, end: 0.9, fixed: [1, 3, 5] }, { pitches: [60, 65, 69], start: 1, end: 1.9 }]).fingers[1]!;
    expect(after.map((m) => m.finger)).toEqual(searched);
    expect(alone).toHaveLength(3);
  });

  it('a repeated key is one mark, and more than five keys keep the first five with fingers 1 to 5 in order', () => {
    expect(presetFingers([60, 60, 64], 'R').map((m) => m.midi)).toEqual([60, 64]);
    expect(presetFingers([60, 62, 64, 65, 67, 69], 'R').map((m) => [m.midi, m.finger])).toEqual([[60, 1], [62, 2], [64, 3], [65, 4], [67, 5]]);
  });
});
