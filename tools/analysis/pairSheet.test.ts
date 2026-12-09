import { describe, expect, it } from 'vitest';
import { compilePiece } from '../../src/core/piece/compile';
import { chartToAbc } from '../../src/core/import/toAbc';
import { pairSheetData, renderPairSheet, spanChart } from './pairSheet';

const chartOf = (abc: string, parts: [number, number][] = [[1, 1]]) => {
  const meta = JSON.stringify({ id: 't', title: 'T', level: 7, status: 'draft', hands: ['RH'], phrases: parts.map((bars, i) => ({ name: `p${i}`, bars })), source: 'test', license: 'CC0-1.0', generator: { kind: 'manual' } });
  const r = compilePiece({ abc: `X:1\nT:T\nM:4/4\nL:1/4\nK:G\n${abc}`, meta });
  if (!r.chart) throw new Error(JSON.stringify(r.diagnostics));
  return r.chart;
};
const AU_CLAIR = 'G G G A | B2 A2 | G B A A | G4 |]';

describe('the pair sheet (core_18.AC7)', () => {
  it('core_18.AC7 cuts a span of bars out of a chart as a chart of its own, which writes as ABC', () => {
    const part = spanChart(chartOf(AU_CLAIR), { from: 2, to: 3 });
    expect(part.bars.map((b) => [b.index, b.startTick])).toEqual([[0, 0], [1, 1920]]);
    expect(part.notes.map((n) => n.spelling.step)).toEqual(['G', 'B', 'A', 'A', 'G']);
    const abc = chartToAbc(part);
    expect(abc.ok).toBe(true);
    if (abc.ok) expect(abc.abc).toContain('K:G');
  });

  it('core_18.AC7 keeps a pick-up when the span starts with it', () => {
    const part = spanChart(chartOf('D | G G G A | B2 A2 | G B A A | G3 |]', [[0, 4]]), { from: 0, to: 2 });
    expect(part.bars.map((b) => b.endTick - b.startTick)).toEqual([480, 1920, 1920]);
  });

  it('core_18.AC7 lists every pair of a piece with its letters, bars as printed, reasons, confidence and each phrase on the staff', () => {
    const [piece] = pairSheetData([{ id: 'au-clair', title: 'Au clair', chart: chartOf(AU_CLAIR) }]);
    expect(piece).toMatchObject({ id: 'au-clair', title: 'Au clair', phrases: 2 });
    expect(piece!.pairs).toHaveLength(1);
    expect(piece!.pairs[0]).toMatchObject({
      confidence: 'sure',
      question: { letter: 'A', bars: '1-2', cut: 'longNote', endsHome: false },
      answer: { letter: 'B', bars: '3-4', cut: 'longNote', endsHome: true },
    });
    expect(piece!.pairs[0]!.question.abc).toContain('K:G');
  });

  it('core_18.AC7 renders one page that carries the data and loads abcjs', () => {
    const html = renderPairSheet(pairSheetData([{ id: 'au-clair', title: 'Au clair', chart: chartOf(AU_CLAIR) }]), 'abcjs.js');
    expect(html).toContain('<script src="abcjs.js"></script>');
    expect(html).toContain('"au-clair"');
  });
});
