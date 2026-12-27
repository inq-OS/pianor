// Covers core_10.AC11: the notes the student keeps stopping at, the heat they give a bar and the section to practise.
import { describe, expect, it } from 'vitest';
import type { BarPlay } from '../progression/practiceLog';
import { barPlaySchema } from '../progression/practiceLog';
import { pieceHeat, weakestSections } from './barHeat';
import { proposeStartPercent } from './sectionPlan';
import { heatWithStops, stoppedAt, withLeadIn } from './stoppedAt';

const play = (bar: number, stops?: number[]): BarPlay => ({
  at: '1998-10-30T10:00:00.000Z', pieceId: 'piece-a', bar, notes: 4, firstTry: 4, timing: null, mode: 'wait', tempoPercent: 100, section: null, misses: [],
  ...(stops ? { stops } : {}),
});
const sectionsOf = (plays: BarPlay[]) => {
  const stops = stoppedAt(plays);
  return weakestSections(heatWithStops(pieceHeat(plays, 4), stops)).map((s) => withLeadIn(s, stops, () => 0));
};

describe('stoppedAt (core_10.AC11)', () => {
  it('core_10.AC11 a note stopped at in two of the latest plays counts, one stop alone does not', () => {
    expect(stoppedAt([play(1, [480]), play(2, [0]), play(1, [480, 960]), play(1)])).toEqual([{ bar: 1, tick: 480, times: 2, of: 3 }]);
  });

  it('core_10.AC11 only the latest five plays of the bar are looked at, so clean plays take the mark away', () => {
    const stopped = [play(1, [480]), play(1, [480])];
    expect(stoppedAt([...stopped, play(1), play(1), play(1)])).toHaveLength(1);
    expect(stoppedAt([...stopped, play(1), play(1), play(1), play(1)])).toEqual([]);
  });

  it('core_10.AC11 a bar with every note right but a stop kept coming back is offered to practise, and a bar never played stays out', () => {
    expect(sectionsOf([play(1, [480]), play(1, [480])])).toMatchObject([{ first: 1, last: 1 }]);
    expect(sectionsOf([play(1), play(1)])).toEqual([]);
    expect(heatWithStops([null, 0.8], [{ bar: 0, tick: 0, times: 2, of: 2 }, { bar: 1, tick: 0, times: 2, of: 2 }])).toEqual([null, 0.8]);
  });

  it('core_10.AC11 a stop at a bar\'s first note takes the bar before with it, but for the piece\'s first bar', () => {
    expect(sectionsOf([play(2, [0]), play(2, [0])])).toMatchObject([{ first: 1, last: 2 }]);
    expect(sectionsOf([play(0, [0]), play(0, [0])])).toMatchObject([{ first: 0, last: 0 }]);
  });

  it('core_10.AC11 a bar that opens with a rest takes the bar before too when the stop is at its first note', () => {
    const stops = stoppedAt([play(2, [480]), play(2, [480])]);
    expect(withLeadIn({ first: 2 }, stops, () => 480)).toEqual({ first: 1 });
    expect(withLeadIn({ first: 2 }, stops, () => 0)).toEqual({ first: 2 });
  });

  it('core_10.AC11 a play with a stop is not played well, so the section starts below its speed', () => {
    const at = (percent: number, stops?: number[]) => ({ ...play(1, stops), tempoPercent: percent });
    expect(proposeStartPercent([at(60), at(100, [480])], 1, 1)).toBe(40);
  });

  it('core_10.AC10 a bar play keeps its stops in the save, and one without them loads as before', () => {
    expect(barPlaySchema.parse(play(1, [480])).stops).toEqual([480]);
    expect(barPlaySchema.parse(play(1))).not.toHaveProperty('stops');
  });
});
