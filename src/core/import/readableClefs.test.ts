// Covers ft_1_59.AC7: a hand of an old book's number is written in the clef each passage is read in.
import { describe, expect, it } from 'vitest';
import { compilePiece } from '../piece/compile.ts';
import type { Chart } from '../chart/schema.ts';
import { withReadableClefs } from './readableClefs.ts';

const chartOf = (lh: string): Chart => {
  const bars = lh.split('|').length;
  const abc = ['X:1', 'T:Test', 'M:4/4', 'L:1/4', 'Q:1/4=80', 'K:C', 'V:RH clef=treble', 'V:LH clef=bass', 'V:RH', `${Array(bars).fill('c4').join(' | ')} |]`, 'V:LH', `${lh} |]`].join('\n');
  const { chart, diagnostics } = compilePiece({ abc, meta: JSON.stringify({ id: 'test', title: 'Test', level: 7, status: 'draft', hands: ['RH', 'LH'], phrases: [{ name: 'All', bars: [1, bars] }], styles: ['exercise'], source: 'made for the test', license: 'public-domain', generator: { kind: 'manual', params: {} } }) });
  if (!chart) throw new Error(JSON.stringify(diagnostics));
  return chart;
};
const clefsOfLeft = (lh: string) => {
  const chart = withReadableClefs(chartOf(lh)), own = chart.tracks.find((t) => t.id === 'lh')!.clef;
  return [own, ...(chart.clefChanges ?? []).map((c) => `${c.clef} ${c.track} ${c.tick / 480}`)];
};
const LOW = 'C,, E,, G,, E,,'.replaceAll(',,', ','), HIGH = 'c e g e';

describe('the clef a passage is read in (ft_1_59.AC7)', () => {
  it('changes where the hand goes up for a passage, at the bar line, and back', () => {
    expect(clefsOfLeft(`${LOW} | ${LOW} | ${HIGH} | ${HIGH} | ${LOW} | ${LOW}`)).toEqual(['bass', 'treble lh 8', 'bass lh 16']);
  });

  it('starts in the clef of its first notes', () => {
    expect(clefsOfLeft(`${HIGH} | ${HIGH} | ${LOW} | ${LOW}`)).toEqual(['treble', 'bass lh 8']);
  });

  it('does not change for one high note', () => {
    expect(clefsOfLeft(`${LOW} | C, E, e E, | ${LOW}`)).toEqual(['bass']);
  });

  it('keeps the clef the book gives a hand that never goes far off its staff', () => {
    const chart = chartOf('C E G E | C E G E'), treble: Chart = { ...chart, tracks: chart.tracks.map((t) => ({ ...t, clef: 'treble' })) };
    expect(withReadableClefs(treble)).toEqual(treble);
  });

  it('changes inside a bar at a leap to the other staff, and not where the notes run on (as the right hand of Czerny Op. 599 No. 86)', () => {
    const G = 'G,, G,, G,, G,,';
    expect(clefsOfLeft(`${G} | G,, g g g | g g g g | g G,, G,, G,,`)).toEqual(['bass', 'treble lh 5', 'bass lh 13']);
    expect(clefsOfLeft(`${G} | C, G, C G | c e g e | ${HIGH}`)).toEqual(['bass', 'treble lh 8']);
  });

  it('changes at the first note after a rest at the bar line, not a passage earlier (as the left hand of Burgmüller Op. 100 No. 3)', () => {
    const B = 'G, D D D';
    expect(clefsOfLeft(`${LOW} | ${B} | z c e c | ${HIGH} | ${LOW}`)).toEqual(['bass', 'treble lh 9', 'bass lh 16']);
  });

  it('gives no clef of its own to a pick-up of a note (as the left hand of Gurlitt Op. 82 No. 65)', () => {
    expect(clefsOfLeft(`z3 A, | ${HIGH} | ${HIGH} | ${HIGH}`)).toEqual(['treble']);
  });

  it('keeps the changes a chart holds already, and every note', () => {
    const chart = chartOf(`${LOW} | ${HIGH} | ${HIGH}`), held: Chart = { ...chart, clefChanges: [{ track: 'lh', tick: 3840, clef: 'treble' }] };
    expect(withReadableClefs(held)).toBe(held);
    expect(withReadableClefs(chart).notes).toBe(chart.notes);
  });
});
