// Covers core_22.AC9.
import { describe, expect, it } from 'vitest';
import { chartFromAbc } from '../../../tests/helpers/charts';
import { parseLadder } from '../concepts';
import { difficultyOf, difficultyOfPassage } from '../piece/difficulty';
import { profileOf } from './index';

const source = { id: 'book', name: 'A teaching book', what: 'its order' };
const reading = parseLadder({
  schemaVersion: 1, id: 'reading', kind: 'reading', title: 'Reading', status: 'drafted', sources: [source],
  levels: [['C4', 'D4'], ['E4'], ['F4'], ['G4']].map((notes, i) => ({ level: i + 1, adds: notes.join(' '), sources: ['book'], rule: { kind: 'reading', clef: 'treble', notes } })),
});
const intervals = parseLadder({
  schemaVersion: 1, id: 'intervals', kind: 'intervals', title: 'Intervals', status: 'drafted', sources: [source],
  levels: [[0], [1], [2], [3]].map((steps, i) => ({ level: i + 1, adds: `${steps[0]}`, sources: ['book'], rule: { kind: 'intervals', steps } })),
});
const chart = chartFromAbc('C D C D | E D C D | F E D E | G F E F |');

describe('the profile of a passage (core_22.AC9)', () => {
  it('core_22.AC9 holds the demand on each ladder beside the load core_08 gives, not yet fitted', () => {
    const p = profileOf(chart, [reading, intervals]);
    const d = difficultyOf(chart);
    expect(p.demand).toEqual({ reading: 4, intervals: 3 });
    expect(p.why.reading).toEqual({ level: 4, thing: 'treble G4', bar: 3 });
    expect(p.beyond).toEqual([]);
    expect(p.load).toEqual(d.parts);
    expect(p.score).toBe(d.score);
    expect(p.points).toBe(d.points);
    expect(p.fitted).toBe(false);
  });

  it('core_22.AC9 of bar ranges, played one after the other: the demand of those bars only, with the bar numbers as written', () => {
    const p = profileOf(chart, [reading, intervals], [{ first: 0, last: 1 }]);
    expect(p.demand).toEqual({ reading: 2, intervals: 2 });
    expect(p.why.reading).toEqual({ level: 2, thing: 'treble E4', bar: 1 });
    expect(p.score).toBe(difficultyOfPassage(chart, [{ first: 0, last: 1 }]).score);
  });

  it('core_22.AC9 a jump across the seam of two ranges counts, in the bar where it lands as written', () => {
    const p = profileOf(chart, [intervals], [{ first: 0, last: 0 }, { first: 3, last: 3 }]);
    expect(p.why.intervals).toEqual({ level: 4, thing: 'interval 3', bar: 3 });
  });
});
