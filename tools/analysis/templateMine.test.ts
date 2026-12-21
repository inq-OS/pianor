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
      { group: 'book-a', pieces: 2, bars: 5, cells: 3 / 5, figures: 3 / 5, beats: 0, beatFigures: 0, pairs: 0, forms: 0, cadences: 0 },
      { group: 'other', pieces: 2, bars: 4, cells: 1 / 4, figures: 1 / 4, beats: 0, beatFigures: 0, pairs: 0, forms: 0, cadences: 0 },
    ]);
  });
});

describe('mining forms and cadences from the pairs (core_21.AC7)', () => {
  const auClair = (id: string) => piece(id, 'C C C D | E2 D2 | C E D D | C4 |]', ['book-a']);
  const pieces = [auClair('a'), auClair('b'), auClair('c'), piece('d', 'C D E F | G2 G2 | C D E F | E D C2 |]')];

  it('core_21.AC7 keeps a form and a cadence met in at least MIN_PIECES pieces, placed at the question\'s first bar and the phrase\'s last', () => {
    const mined = mineTemplates(pieces, 3);
    expect(mined.forms).toEqual([{ id: 'qa-2-new', bars: 2, opening: 'new', from: { pieces: 3, places: [{ piece: 'a', bar: 1 }, { piece: 'b', bar: 1 }, { piece: 'c', bar: 1 }] } }]);
    expect(mined.cadences.map((c) => [c.id, c.role, c.degrees, c.from.pieces])).toEqual([['cad-a-2-1', 'answer', [2, 1], 4], ['cad-q-3-2', 'question', [3, 2], 3]]);
    expect(mined.cadences[1]!.from.places[0]).toEqual({ piece: 'a', bar: 2 });
    expect(templateProblems({ schemaVersion: 1, kind: 'forms', templates: mined.forms })).toEqual([]);
    expect(templateProblems({ schemaVersion: 1, kind: 'cadences', templates: mined.cadences })).toEqual([]);
  });

  it('core_21.AC7 prints the share of pairs whose form and cadences matched, per group', () => {
    const [book, other] = shareByGroup(pieces, mineTemplates(pieces, 3), ['book-a']);
    expect(book).toMatchObject({ pairs: 3, forms: 1, cadences: 1 });
    expect(other).toMatchObject({ pairs: 1, forms: 0, cadences: 0.5 });
  });
});

describe('mining beat figures (core_21.AC8)', () => {
  const pieces = [piece('a', 'C/2 D/2 E F G | C4 |]'), piece('b', 'E F/2 G/2 A B | C4 |]'), piece('c', 'G A B c/2 d/2 | c4 |]'), piece('d', 'C/2 B,/2 C D E |]')];

  it('core_21.AC8 keeps a beat figure met in at least MIN_PIECES pieces and prints the share of beats it matches', () => {
    const mined = mineTemplates(pieces, 3);
    expect(mined.beatFigures).toEqual([{ id: 'fig-u1', steps: [0, 1], adds: ['interval 1'], from: { pieces: 3, places: [{ piece: 'a', bar: 1 }, { piece: 'b', bar: 1 }, { piece: 'c', bar: 1 }] } }]);
    expect(templateProblems({ schemaVersion: 1, kind: 'beat-figures', templates: mined.beatFigures })).toEqual([]);
    expect(shareByGroup(pieces, mined, [])[0]).toMatchObject({ beats: 4, beatFigures: 3 / 4 });
  });
});
