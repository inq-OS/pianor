import { describe, expect, it } from 'vitest';
import { compilePiece } from '../piece/compile';
import { sweep } from './sweep';
import { playedCharts } from './views';

const meta = JSON.stringify({ id: 'x', title: 'X', level: 3, status: 'draft', hands: ['RH', 'LH'], phrases: [], styles: [], tags: [], source: 'synthetic', license: 'CC0-1.0', generator: { kind: 'manual' } });
const abc = ['X:1', 'M:2/4', 'L:1/8', 'Q:1/4=100', 'K:C', 'V:RH clef=treble', 'V:LH clef=bass', 'V:RH', 'c d e f | g2 g2 | z4 | c4 |]', 'V:LH', 'C,4 | E,4 | G,2 G,2 | C,4 |]'].join('\n');

describe('the charts a piece is played as (ft_1_57 rule 9)', () => {
  const { chart } = compilePiece({ abc, meta });

  it('ft_1_57.AC8 lists the whole piece, each hand alone and every learning step once, each hand\'s step awaiting that hand only', () => {
    const { charts, refused } = playedCharts('p', chart!);
    expect(refused).toEqual([]);
    const ids = charts.map((c) => c.id);
    expect(ids.slice(0, 3)).toEqual(['p', 'p RH alone', 'p LH alone']);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids).toContain('p learn bars 1-1');
    expect(ids).toContain('p learn bars 1-2 LH');
    const lh = charts.find((c) => c.id === 'p learn bars 1-2 LH')!.chart;
    const played = new Set(lh.tracks.filter((t) => t.role === 'play').map((t) => t.hand));
    expect([...played]).toEqual(['LH']);
  });

  it('ft_1_57.AC8 plays every one of them to the end with nothing to report, bar 3 with the right hand resting too', () => {
    const report = sweep(playedCharts('p', chart!).charts, { runs: 2, seed: 1, order: false });
    expect(report.findings).toEqual([]);
  });
});
