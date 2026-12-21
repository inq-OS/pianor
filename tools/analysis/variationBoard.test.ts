// Covers core_19.AC5: the variation board prints variations of a change over a band of levels, plain and changed.
import { describe, expect, it } from 'vitest';
import levelsJson from '../../content/curriculum/levels.json';
import stylesJson from '../../content/pieces/styles.json';
import readingJson from '../../content/ladders/reading.json';
import valuesJson from '../../content/ladders/values.json';
import intervalsJson from '../../content/ladders/intervals.json';
import { levelsFileSchema, type Chart } from '../../src/core/chart';
import { parseLadder } from '../../src/core/concepts';
import { compilePiece } from '../../src/core/piece/compile';
import { parseStyleList } from '../../src/core/properties/styles';
import { BOARD_SIZE, renderVariationBoard, variationBoardData } from './variationBoard';

const { levels } = levelsFileSchema.parse(levelsJson);
const content = { ladders: [readingJson, valuesJson, intervalsJson].map(parseLadder), levels, styles: parseStyleList(stylesJson) };
const meta = JSON.stringify({ id: 't', title: 'T', level: 7, status: 'draft', hands: ['RH'], phrases: [], source: 'test', license: 'CC0-1.0', generator: { kind: 'manual' } });
function chartOf(abc: string): Chart {
  const r = compilePiece({ abc: `X:1\nT:T\nM:4/4\nL:1/4\nK:C\n${abc}`, meta });
  if (!r.chart) throw new Error(JSON.stringify(r.diagnostics));
  return r.chart;
}
/** Question-and-answer pieces: each asks in two bars, ending away, and answers in two, ending home. */
const pieces = [
  { id: 'one', chart: chartOf('C D C E | D4 | E D E C | C4 |]') },
  { id: 'two', chart: chartOf('E D E G | D4 | E F E D | C4 |]') },
  { id: 'three', chart: chartOf('G F G E | D4 | E D E F | C4 |]') },
];

describe('the variation board (core_19 rule 5)', () => {
  it('core_19.AC5 writes each variation of a change plain and changed, with its level, piece, bars and the notes moved', () => {
    const board = variationBoardData('octave', 1, pieces, content, { seed: 'b' });
    expect(board.entries.length).toBeGreaterThan(0);
    expect(board.entries.length).toBeLessThanOrEqual(BOARD_SIZE);
    for (const entry of board.entries) {
      expect(entry.level).toBeGreaterThanOrEqual(board.band.low);
      expect(entry.level).toBeLessThanOrEqual(board.band.high);
      expect(entry.plain).toMatch(/K:C/);
      expect(entry.changed).not.toBe(entry.plain);
      expect(entry.moved).toMatch(/\d+->\d+/);
    }
    expect(new Set(board.entries.map((e) => e.piece)).size).toBe(Math.min(board.entries.length, pieces.length));
    expect(board.short).toContain(board.band.high);
  });

  it('core_19.AC5 gives the same board for the same pieces and seed, and keeps an asked argument', () => {
    expect(variationBoardData('widen', 1, pieces, content, { seed: 'b' })).toEqual(variationBoardData('widen', 1, pieces, content, { seed: 'b' }));
    const down = variationBoardData('octave', 1, pieces, content, { seed: 'b', arg: -1 });
    expect(down.entries.every((e) => e.change.arg === -1)).toBe(true);
    expect(down.refused.length).toBeGreaterThan(0);
  });

  it('core_19.AC5 renders a page whose data holds the board for the reviewer', () => {
    const board = variationBoardData('octave', 1, pieces, content, { seed: 'b' });
    const html = renderVariationBoard(board, 'https://example.invalid/abcjs.js');
    const data = JSON.parse(html.match(/id="data">([\s\S]*?)<\/script>/)![1]!.replace(/\\u003c/g, '<')) as { entries: unknown[]; maxRefused: number };
    expect(data.entries).toHaveLength(board.entries.length);
    expect(data.maxRefused).toBe(4);
    expect(html).not.toContain('integrity=');
  });
});
