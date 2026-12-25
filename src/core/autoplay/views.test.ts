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

  it('ft_1_57.AC17 lists every answer the exchange asks, with both hands and each alone, and every short phrase a trainer asks', () => {
    // a question of two bars ending away from home, an answer of two ending home: one sure pair
    const qa = ['X:1', 'M:4/4', 'L:1/4', 'Q:1/4=90', 'K:C', 'V:RH clef=treble', 'V:LH clef=bass', 'V:RH', 'C D E F | G2 G2 | A G F E | D2 C2 |]', 'V:LH', 'C,4 | E,4 | F,4 | G,2 C,2 |]'].join('\n');
    const { charts, refused } = playedCharts('qa', compilePiece({ abc: qa, meta }).chart!);
    expect(refused).toEqual([]);
    const ids = charts.map((c) => c.id);
    // five bars with no sure pair: the phrases of two bars after the first, then those of one
    const five = compilePiece({ abc: ['X:1', 'M:4/4', 'L:1/4', 'Q:1/4=90', 'K:C', 'C D E F | G4 | E D C2 | D4 | C4 |]'].join('\n'), meta: meta.replace('"RH","LH"', '"RH"') }).chart!;
    expect(playedCharts('five', five).charts.map((c) => c.id).filter((i) => i.includes(' exchange '))).toEqual(['five exchange bars 3-4', 'five exchange bars 5-5', 'five exchange bars 2-2', 'five exchange bars 3-3', 'five exchange bars 4-4']);
    const exchange = ids.filter((i) => i.includes(' exchange '));
    expect(exchange).toEqual(['qa exchange bars 3-4', 'qa exchange bars 3-4 RH', 'qa exchange bars 3-4 LH', 'qa exchange bars 2-2', 'qa exchange bars 3-3', 'qa exchange bars 4-4']);
    for (const id of exchange) expect(sweep([charts.find((c) => c.id === id)!], { runs: 1, seed: 1, order: false }).findings.filter((f) => f.piece !== '*')).toEqual([]);
  });

  it('ft_1_57.AC17 finds exchange answers in the bundled pieces that have sure pairs', () => {
    const abcs = import.meta.glob<string>('../../../content/pieces/*/piece.abc', { eager: true, query: '?raw', import: 'default' });
    const metas = import.meta.glob<string>('../../../content/pieces/*/piece.meta.json', { eager: true, query: '?raw', import: 'default' });
    const answers = Object.entries(abcs).flatMap(([path, text]) => {
      const piece = compilePiece({ abc: text, meta: metas[path.replace('piece.abc', 'piece.meta.json')]! }).chart;
      return piece ? playedCharts(path.split('/').at(-2)!, piece).charts.filter((c) => c.id.includes(' exchange ')) : [];
    });
    expect(answers.length).toBeGreaterThan(30);
  });
});
