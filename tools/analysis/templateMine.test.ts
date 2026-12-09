import { describe, expect, it } from 'vitest';
import { compilePiece } from '../../src/core/piece/compile';
import { templateProblems } from '../../src/core/templates';
import { MIN_PIECES, mineTemplates, shareByGroup } from './templateMine';

const piece = (id: string, abc: string, tags: string[] = []) => {
  const meta = JSON.stringify({ id, title: id, level: 7, status: 'draft', hands: ['RH'], phrases: [{ name: 'a', bars: [1, 1] }], tags, source: 'test', license: 'CC0-1.0', generator: { kind: 'manual' } });
  const r = compilePiece({ abc: `X:1\nT:${id}\nM:4/4\nL:1/4\nK:C\n${abc}`, meta });
  if (!r.chart) throw new Error(JSON.stringify(r.diagnostics));
  return { id, tags, chart: r.chart };
};

describe('mining templates from pieces (core_21.AC4)', () => {
  const pieces = [
    piece('a', 'C D E F | G4 | C D E F |]', ['book-a']),
    piece('b', 'G A B c | C4 |]', ['book-a']),
    piece('c', 'E F G A | E2 D2 |]'),
    piece('d', 'E2 D2 | C3 D |]'),
  ];

  it('core_21.AC4 keeps a shape met in at least MIN_PIECES pieces, with how many and its first places, most met first', () => {
    const mined = mineTemplates(pieces, 3);
    expect(mined.cells.map((c) => [c.id, c.from.pieces])).toEqual([['4-4-q-q-q-q', 3]]);
    expect(mined.cells[0]!.from.places).toEqual([{ piece: 'a', bar: 1 }, { piece: 'a', bar: 3 }, { piece: 'b', bar: 1 }, { piece: 'c', bar: 1 }]);
    expect(mined.figures.map((f) => [f.id, f.from.pieces])).toEqual([['fig-u1-u2-u3', 3]]);
    expect(MIN_PIECES).toBe(3);
  });

  it('core_21.AC4 writes only templates the repository rules accept', () => {
    const mined = mineTemplates(pieces, 2);
    expect(mined.cells.map((c) => c.id)).toEqual(['4-4-q-q-q-q', '4-4-h-h', '4-4-w']);
    expect(templateProblems({ schemaVersion: 1, kind: 'rhythm-cells', templates: mined.cells })).toEqual([]);
    expect(templateProblems({ schemaVersion: 1, kind: 'figures', templates: mined.figures })).toEqual([]);
  });

  it('core_21.AC4 prints the share of bars matched per group of pieces (a book by its tag, the rest together)', () => {
    const rows = shareByGroup(pieces, mineTemplates(pieces, 3), ['book-a']);
    expect(rows).toEqual([
      { group: 'book-a', pieces: 2, bars: 5, cells: 3 / 5, figures: 3 / 5 },
      { group: 'other', pieces: 2, bars: 4, cells: 1 / 4, figures: 1 / 4 },
    ]);
  });
});
