import { describe, expect, it } from 'vitest';
import { compilePiece } from '../piece/compile';
import { layoutInRect } from '../layout/staffSettings';
import { pairsForPlay } from '../phrases';
import { turnCharts } from './exchangePlay';
import { bookSpreads, pairLines, wholeBook } from './bookPages';

const abcs = import.meta.glob<string>('../../../content/pieces/*/piece.abc', { eager: true, query: '?raw', import: 'default' });
const metas = import.meta.glob<string>('../../../content/pieces/*/piece.meta.json', { eager: true, query: '?raw', import: 'default' });
const characters = import.meta.glob<{ phrases: Record<string, string[]> }>('../../../content/characters/*.json', { eager: true, import: 'default' });

const entry = (pair: string, piece: string, state: 'heard' | 'mine') => ({ pair, piece, state });

describe('the phrase book\'s pages (ft_1_22.AC13)', () => {
  it('ft_1_22.AC13 puts heard pairs on the left page and mine on the right, by piece, a few to a page', () => {
    const spreads = bookSpreads([
      entry('a@1', 'a', 'mine'), entry('b@1', 'b', 'heard'), entry('a@2', 'a', 'mine'), entry('c@1', 'c', 'mine'), entry('b@2', 'b', 'heard'),
    ], 3);
    expect(spreads).toEqual([
      { heard: [{ piece: 'b', pairs: ['b@1', 'b@2'] }], mine: [{ piece: 'a', pairs: ['a@1', 'a@2'] }] },
      { heard: [], mine: [{ piece: 'c', pairs: ['c@1'] }] },
    ]);
  });

  it('ft_1_22.AC13 a two-hand pair takes two rows, and a pair too tall for a page still gets one', () => {
    const tall = (pair: string, piece: string) => ({ ...entry(pair, piece, 'mine'), rows: 2 });
    expect(bookSpreads([tall('a@1', 'a'), tall('a@2', 'a'), tall('b@1', 'b')], 3).map((s) => s.mine)).toEqual([
      [{ piece: 'a', pairs: ['a@1'] }], [{ piece: 'a', pairs: ['a@2'] }], [{ piece: 'b', pairs: ['b@1'] }],
    ]);
    expect(bookSpreads([tall('a@1', 'a')], 1)[0]!.mine).toEqual([{ piece: 'a', pairs: ['a@1'] }]);
  });

  it('ft_1_22.AC13 an empty book has one empty spread', () => {
    expect(bookSpreads([], 3)).toEqual([{ heard: [], mine: [] }]);
  });
});

describe('the taught tunes in the phrase book (ft_1_22.AC18)', () => {
  const tune = (id: string, state: 'heard' | 'mine') => ({ ...entry(id, id, state), rows: 2, head: 1 });

  it('ft_1_22.AC18 the taught tunes come before the pairs, on spreads of their own, heard and mine apart', () => {
    const spreads = wholeBook([tune('t1', 'heard'), tune('t2', 'mine')], [entry('a@1', 'a', 'mine')], 6);
    expect(spreads).toEqual([
      { heard: [{ piece: 't1', pairs: ['t1'] }], mine: [{ piece: 't2', pairs: ['t2'] }] },
      { heard: [], mine: [{ piece: 'a', pairs: ['a@1'] }] },
    ]);
  });

  it('ft_1_22.AC18 a page holds as many tunes as fit with their faces, the rest on the next', () => {
    const spreads = wholeBook([tune('t1', 'mine'), tune('t2', 'mine'), tune('t3', 'mine')], [], 6);
    expect(spreads.map((s) => s.mine.map((g) => g.piece))).toEqual([['t1', 't2'], ['t3']]);
  });

  it('ft_1_22.AC18 a book of one kind has no empty spread of the other, and an empty book one spread', () => {
    expect(wholeBook([], [entry('a@1', 'a', 'mine')], 6)).toHaveLength(1);
    expect(wholeBook([], [], 6)).toEqual([{ heard: [], mine: [] }]);
  });
});

describe('the size of the phrase book\'s notes (ft_1_22.AC20)', () => {
  const turns = Object.entries(abcs).flatMap(([path, abc]) => {
    const { chart } = compilePiece({ abc, meta: metas[path.replace('piece.abc', 'piece.meta.json')]! }), id = path.split('/').at(-2)!;
    return chart ? pairsForPlay(chart, id).map((pair) => ({ id: pair.id, turn: turnCharts(chart, pair) })) : [];
  });
  // a page's width less the play button, and a row's height, on a 1920 wide screen
  const laid = turns.map(({ id, turn }) => {
    const { rows, perLine } = pairLines(turn);
    return { id, own: turn.answerBars.from, rows, layout: layoutInRect(turn.staff, { viewport: { width: 784, height: rows * 170 } }, perLine) };
  });

  it('ft_1_22.AC20 a pair\'s question stands over its answer, each on a line of its own, where its notes fit so', () => {
    const plain = laid.filter((l) => l.own < 4);
    expect(plain.length).toBeGreaterThan(200);
    for (const { id, layout } of plain) expect([id, layout.systems.length]).toEqual([id, 2]);
  });

  it('ft_1_22.AC20 no pair takes more than a page, and every one of a tune a character teaches or of a level up to 5 fits its paper with notes to read', () => {
    expect(laid.filter((l) => l.rows > 4)).toEqual([]);
    const taught = new Set(Object.values(characters).flatMap(({ phrases }) => Object.values(phrases).flat())), theirs = laid.filter(({ id }) => taught.has(id.split('@')[0]!));
    expect(theirs.length).toBeGreaterThan(8);
    expect(theirs.filter((l) => !l.layout.fits).map((l) => l.id)).toEqual([]);
    const easy = laid.filter(({ id }) => (JSON.parse(metas[`../../../content/pieces/${id.split('@')[0]!}/piece.meta.json`]!) as { level: number }).level <= 5);
    expect(easy.length).toBeGreaterThan(100);
    expect(easy.filter((l) => !l.layout.fits).map((l) => l.id)).toEqual([]);
    // the ones left are eight thick bars of two hands, in classics and dances of levels 6 and 7
    const sizes = laid.map((l) => l.layout.staffSpace).sort((a, b) => a - b);
    expect(sizes[Math.floor(sizes.length / 2)]).toBeGreaterThanOrEqual(12);
  });
});
