// Covers ft_1_58.AC9: a beginner arrangement of a tab's melody.
import { describe, expect, it } from 'vitest';
import { chartFromAbc } from '../../../tests/helpers/charts';
import { beginnerArrangement, chordRoots } from './beginner';
import { chartToAbc } from './toAbc';

const rh = (chart: ReturnType<typeof chartFromAbc>) => chart.notes.filter((n) => n.track === chart.tracks.find((t) => t.hand === 'RH')!.id);
const lh = (chart: ReturnType<typeof chartFromAbc>) => chart.notes.filter((n) => n.track === chart.tracks.find((t) => t.hand === 'LH')?.id);

describe('a beginner arrangement (ft_1_58 rule 8)', () => {
  it('ft_1_58.AC9 keeps the note on each beat, folds a run or triplet into it, and holds a long note whole', () => {
    const lead = chartFromAbc('(3C/D/E/ F G/A/ d | e4 |', { length: '1/4' });
    const { chart } = beginnerArrangement(lead);
    expect(rh(chart).map((n) => [n.tick, n.dur, n.midi])).toEqual([[0, 480, 60], [480, 480, 65], [960, 480, 67], [1440, 480, 74], [1920, 1920, 76]]);
  });

  it('ft_1_58.AC9 moves an anticipated note onto the beat it is held into', () => {
    // E is struck on the "and" of 2 and held over beat 3
    const lead = chartFromAbc('C C/E/- E D | C4 |', { length: '1/4' });
    const { chart } = beginnerArrangement(lead);
    expect(rh(chart).map((n) => [n.tick, n.midi])).toEqual([[0, 60], [480, 60], [960, 64], [1440, 62], [1920, 60]]);
  });

  it('ft_1_58.AC9 takes the top note of a chord as the tune, and keeps rests', () => {
    const lead = chartFromAbc('[CE] z [EG] z | z4 |', { length: '1/4' });
    const { chart } = beginnerArrangement(lead);
    expect(rh(chart).map((n) => [n.tick, n.dur, n.midi])).toEqual([[0, 480, 64], [960, 480, 67]]);
  });

  it('ft_1_58.AC9 plays eighths on the eighth grid when asked, a triplet keeping the notes that fall on it', () => {
    const lead = chartFromAbc('C/D/ (3E/F/G/ A2 |', { length: '1/4' });
    const { chart } = beginnerArrangement(lead, { grid: 240 });
    expect(rh(chart).map((n) => [n.tick, n.midi])).toEqual([[0, 60], [240, 62], [480, 64], [720, 65], [960, 69]]);
  });

  it('ft_1_58.AC9 gives the left hand each chord\'s root, low, for its share of the bar', () => {
    const lead = chartFromAbc('c4 | B4 | c4 |', { length: '1/4' });
    const { chart, warnings } = beginnerArrangement(lead, { chords: 'Am7b5 D7 | G6 | Eb9' });
    expect(lh(chart).map((n) => [n.tick, n.dur, n.spelling.step, n.spelling.alter])).toEqual([[0, 960, 'A', 0], [960, 960, 'D', 0], [1920, 1920, 'G', 0], [3840, 1920, 'E', -1]]);
    expect(lh(chart).every((n) => n.midi >= 40 && n.midi <= 52)).toBe(true);
    expect(warnings).toEqual([]);
  });

  it('ft_1_58.AC9 says when the chords and the bars do not match, and the arrangement still writes and reads back', () => {
    const lead = chartFromAbc('c4 | B4 |', { length: '1/4' });
    const { chart, warnings } = beginnerArrangement(lead, { chords: 'C | G | F' });
    expect(warnings).toEqual(['3 bars of chords for 2 bars of music: the extra chords are left out']);
    const written = chartToAbc(chart);
    expect(written.ok).toBe(true);
  });

  it('ft_1_58.AC9 reads chord symbols to the note under each (its root, or the bass after a slash), refusing one it cannot read', () => {
    expect(chordRoots('Am7b5 D7 | G6 | F#dim C/E').map((bar) => bar.map((r) => r && `${r.step}${r.alter}`))).toEqual([['A0', 'D0'], ['G0'], ['F1', 'E0']]);
    expect(() => chordRoots('H7')).toThrow('H7');
    expect(chordRoots('Gm6 % | %')).toEqual([[{ step: 'G', alter: 0 }, null], [null]]);
  });
});
