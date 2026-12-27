// Covers ft_1_58.AC9: a beginner arrangement of a tab's melody.
import { describe, expect, it } from 'vitest';
import { chartFromAbc } from '../../../tests/helpers/charts';
import { beginnerArrangement, chordRoots, chordsToKeep } from './beginner';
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

  it('ft_1_58.AC9 keeps an eighth pick-up on the quarter grid, and gives the chords to the full bars only, the short last bar its own length', () => {
    const lead = chartFromAbc('G/ | c2 B2 | c3 z/ |', { length: '1/4' });
    const { chart, warnings } = beginnerArrangement(lead, { chords: 'C G | C' });
    expect(rh(chart)[0]).toMatchObject({ tick: 0, dur: 240, midi: 67 });
    expect(lh(chart).map((n) => [n.tick - chart.bars[1]!.startTick, n.dur])).toEqual([[0, 960], [960, 960], [1920, 1680]]);
    expect(warnings).toEqual([]);
  });

  it('ft_1_58.AC9 holds a chord on with % inside a bar and strikes it again in a new bar', () => {
    const lead = chartFromAbc('c4 | c4 |', { length: '1/4' });
    const { chart } = beginnerArrangement(lead, { chords: 'D % | %' });
    expect(lh(chart).map((n) => [n.tick, n.dur, n.spelling.step])).toEqual([[0, 1920, 'D'], [1920, 1920, 'D']]);
  });

  it('ft_1_58.AC9 spells a bass note in its own octave: C flat above B, B sharp below C', () => {
    const lead = chartFromAbc('c4 | c4 |', { length: '1/4' });
    const { chart } = beginnerArrangement(lead, { chords: 'Cb | B#' });
    expect(lh(chart).map((n) => [n.midi, n.spelling.step, n.spelling.alter, n.spelling.octave])).toEqual([[47, 'C', -1, 3], [48, 'B', 1, 2]]);
  });

  it('ft_1_58.AC9 ties a tune note held over a bar line, and strikes a run\'s last note again on the beat it is held into', () => {
    const tied = beginnerArrangement(chartFromAbc('C2 D2- | D2 E2 |', { length: '1/4' })).chart;
    expect(rh(tied).map((n) => [n.tick, n.dur, n.midi, n.tieNext ?? false])).toEqual([[0, 960, 60, false], [960, 960, 62, true], [1920, 960, 62, false], [2880, 960, 64, false]]);
    // C and E struck inside beat 1, E held over beat 2: the tune is C on beat 1 and E on beat 2
    const run = beginnerArrangement(chartFromAbc('z/ C/4 E/4- E C2 |', { length: '1/4' })).chart;
    expect(rh(run).map((n) => [n.tick, n.midi])).toEqual([[0, 60], [480, 64], [960, 60]]);
  });

  it('ft_1_58.AC9 keeps the tune in one band: a note more than a sixth from the one before moves by octaves to the nearest, and the tune stays in G3 to C6', () => {
    // a guitar line: a bass note and high notes in the tune
    const lead = chartFromAbc('c F,, c\' g | c\'\'4 |', { length: '1/4' });
    const { chart } = beginnerArrangement(lead);
    expect(rh(chart).map((n) => n.midi)).toEqual([72, 77, 84, 79, 84]);
    expect(rh(chart).map((n) => n.spelling.octave)).toEqual([5, 5, 6, 5, 6]);
    // a leap of a sixth stays
    expect(rh(beginnerArrangement(chartFromAbc('c a c a |', { length: '1/4' })).chart).map((n) => n.midi)).toEqual([72, 81, 72, 81]);
  });

  it('ft_1_58.AC9 takes the tune from several parts in order: the first that plays there', () => {
    const lead = chartFromAbc('V:RH\nc4 | z4 |\nV:LH\nE4 | G2 A2 |', { length: '1/4' });
    const [first, second] = lead.tracks.filter((t) => lead.notes.some((n) => n.track === t.id)).map((t) => t.id);
    const { chart } = beginnerArrangement(lead, { lead: [first!, second!] });
    expect(rh(chart).map((n) => [n.tick, n.midi])).toEqual([[0, 72], [1920, 67], [2880, 69]]);
    expect(() => beginnerArrangement(lead, { lead: ['nope'] })).toThrow('the score has no part nope');
  });
});

describe('the chords an arrangement keeps for its backing track (ft_1_81 rule 7)', () => {
  const four = chartFromAbc('c4 | c4 | c4 | c4 |', { length: '1/4' });

  it('ft_1_81.AC12 keeps each chord as long as its bass note, a repeated one held on', () => {
    expect(chordsToKeep(four, 'C | Am7 D7 | % | C F G7')).toEqual({ chords: 'C | Am7 D7 | D7 | C:1 F:1 G7:2' });
    expect(chordsToKeep(four, 'C % % F | C/E % | G | C')).toEqual({ chords: 'C:3 F:1 | C/E | G | C' });
  });

  it('ft_1_81.AC12 keeps those of the bars asked for, and none for a pick-up', () => {
    expect(chordsToKeep(four, 'C | F | % | G', { first: 2, last: 3 })).toEqual({ chords: 'F | G' });
    const pickup = chartFromAbc('G | c4 | c3 |', { length: '1/4' });
    expect(chordsToKeep(pickup, 'C | G')).toEqual({ chords: 'C | G' });
    expect(chordsToKeep(pickup, 'C | G', { first: 2 })).toEqual({ chords: 'G' });
    // written as a whole bar with rests before it, the pick-up takes the first chord
    expect(chordsToKeep(pickup, 'C G | G', { written: 3 })).toEqual({ chords: 'C | C G | G' });
    expect(chordsToKeep(four, 'C | F | G | C', { written: 5 })).toEqual({ reason: '4 bars of chords for 5 whole bars of music' });
  });

  it('ft_1_81.AC12 leaves two chords in a bar of three beats to the band\'s share', () => {
    expect(chordsToKeep(chartFromAbc('c3 | c3 |', { meter: '3/4', length: '1/4' }), 'C G | C')).toEqual({ chords: 'C G | C' });
  });

  it('ft_1_81.AC12 says why chords cannot be kept', () => {
    expect(chordsToKeep(four, 'C | F | G')).toEqual({ reason: 'bar 4 has none' });
    expect(chordsToKeep(four, 'C | F | G7sus4 | C')).toEqual({ reason: 'the band cannot play bar 3 (G7sus4)' });
    expect(chordsToKeep(four, '% | F | G | C')).toEqual({ reason: 'bar 1 repeats a chord before the first one' });
  });
});
