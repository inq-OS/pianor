// Covers core_21.AC47: the slurs and swells of a made tune.
import { describe, expect, it } from 'vitest';
import { chartSchema } from '../chart';
import { compilePiece } from '../piece/compile';
import { withSigns } from './phrasing';

const chartOf = (abc: string, { meter = '4/4', bars = 4, hands = ['RH'] } = {}) => {
  const meta = JSON.stringify({ id: 't', title: 'T', level: 7, status: 'draft', hands, phrases: [{ name: 'a', bars: [1, bars] }], source: 'test', license: 'CC0-1.0', generator: { kind: 'manual' } });
  const { chart, diagnostics } = compilePiece({ abc: `X:1\nT:T\nM:${meter}\nL:1/4\nK:C\n${abc}`, meta });
  if (!chart) throw new Error(JSON.stringify(diagnostics));
  return chart;
};
const Q = 480;
const slursOf = (abc: string, options?: Parameters<typeof chartOf>[1]) => (withSigns(chartOf(abc, options)).slurs ?? []).map((s) => [s.startTick / Q, s.endTick / Q]);
const swellsOf = (abc: string, options?: Parameters<typeof chartOf>[1]) => (withSigns(chartOf(abc, options)).directions ?? []).map((d) => [d.kind, d.startTick / Q, d.endTick / Q]);

describe('the slurs of a made tune (core_21 rule 44)', () => {
  it('core_21.AC47 stand over every two bars, so the question and its answer are breathed apart', () => {
    expect(slursOf('C D E F | G2 E2 | F E D B, | C4 |]')).toEqual([[0, 6], [8, 12]]);
  });

  it('core_21.AC47 end at a rest and before a note struck again, and never stand over one note', () => {
    expect(slursOf('C D z E | F2 G2 | G4 | C4 |]')).toEqual([[0, 1], [3, 6], [8, 12]]);
    expect(slursOf('C C C C | D2 E2 | F2 F2 | C4 |]')).toEqual([[3, 6], [10, 12]]);
  });

  it('core_21.AC47 take a tied note in whole, and give way where the tie runs into the next two bars', () => {
    expect(slursOf('C D E F- | F2 G2 | A G F D | C4 |]')).toEqual([[0, 6], [8, 12]]);
    expect(slursOf('C D E F | E2 G2- | G2 E2 | C4 |]')).toEqual([[0, 8], [10, 12]]);
  });

  it('core_21.AC47 follow the tune to the left hand where the right one rests, and leave an accompaniment alone', () => {
    const turns = withSigns(chartOf('V:RH clef=treble\nV:LH clef=bass\nV:RH\nE F G E | F2 D2 | z4 | z4 |]\nV:LH\nz4 | z4 | E, F, E, D, | C,4 |]', { hands: ['RH', 'LH'] }));
    expect(turns.slurs!.map((s) => s.startTick / Q)).toEqual([0, 8]);
    expect(new Set(turns.slurs!.map((s) => s.track)).size).toBe(2);
    const resting = withSigns(chartOf('V:RH clef=treble\nV:LH clef=bass\nV:RH\nE F G E | F2 D2 | z4 | C4 |]\nV:LH\nC,2 E,2 | D,2 F,2 | E, F, E, D, | C,4 |]', { hands: ['RH', 'LH'] }));
    expect(resting.slurs).toHaveLength(1); // the left hand alone in bar 3 goes on accompanying
    const under = withSigns(chartOf('V:RH clef=treble\nV:LH clef=bass\nV:RH\nE F G E | F2 D2 | E F E D | C4 |]\nV:LH\nC, G, E, G, | G,4 | C, G, E, G, | C,4 |]', { hands: ['RH', 'LH'] }));
    expect(new Set(under.slurs!.map((s) => s.track)).size).toBe(1);
  });
});

describe('the swells of a made tune (core_21 rule 44)', () => {
  it('core_21.AC47 grow to the highest note and fade from it', () => {
    expect(swellsOf('C E G c | B G E2 | D E D B, | C4 |]')).toEqual([['crescendo', 0, 3], ['diminuendo', 3, 8]]);
  });

  it('core_21.AC47 take the highest note in where nothing fades after it', () => {
    expect(swellsOf('C E G c | c2 G2 | D E D B, | C4 |]')).toEqual([['crescendo', 0, 4]]);
  });

  it('core_21.AC47 never cross from one slur to the next, nor mark a small or a short way', () => {
    expect(swellsOf('D C D C | E2 G2 | c B G2 | C4 |]')).toEqual([['diminuendo', 8, 12]]); // the climb E, G is under the slur before
    expect(swellsOf('C D E D | C2 D2 | E D C B, | C4 |]')).toEqual([]);
    expect(swellsOf('G4 | c2 G2 | E D C B, | C4 |]')).toEqual([]);
  });

  it('core_21.AC47 change no note and leave a chart that reads as before', () => {
    const plain = chartOf('C E G c | B G E2 | D E D B, | C4 |]');
    const { slurs, directions, ...rest } = withSigns(plain);
    expect([slurs?.length, directions?.length]).toEqual([2, 2]);
    expect(rest).toEqual(plain);
    expect(chartSchema.safeParse(withSigns(plain)).success).toBe(true);
  });
});
