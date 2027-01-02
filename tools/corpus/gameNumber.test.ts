// Covers ft_1_59.AC7, ft_1_59.AC8: a book number as the game holds it, and the approved ones in the build.
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { isBandPart } from '../../src/core/band/tune';
import { misfitBars, partedBars, printedNumbers, unrollRepeats, type Chart, type PieceMeta } from '../../src/core/chart';
import { loadLevelsFile } from '../piece/levels';
import { contentStyles } from '../piece/styles';
import { piecesPlugin } from '../vite-pieces';
import { readPiecesModule } from '../piecesModule.ts';
import { listCorpus } from './corpus';
import { bookPlace } from '../../src/core/books/place';
import { approvedNumbers, gameNumber, placedMeta } from './gameNumber';

const root = join(import.meta.dirname, '../..');
const ctx = { levels: loadLevelsFile(join(root, 'content/curriculum/levels.json')).levels, styles: contentStyles };
const tmp = mkdtempSync(join(tmpdir(), 'pianor-numbers-'));
afterAll(() => rmSync(tmp, { recursive: true, force: true }));

/** A number of the real corpus copied into the corpus `into`, its meta changed. */
function copied(into: string, id: string, change: Record<string, unknown> = {}, as = id): void {
  const book = id.replace(/-\d+$/, ''), dir = join(tmp, into, book, as);
  mkdirSync(dir, { recursive: true });
  cpSync(join(root, 'content/corpus', book, id), dir, { recursive: true });
  const path = join(dir, 'piece.meta.json'), meta = JSON.parse(readFileSync(path, 'utf-8')) as PieceMeta;
  writeFileSync(path, JSON.stringify({ ...meta, id: as, ...change }));
}
const real = (id: string) => gameNumber(listCorpus(join(root, 'content/corpus')).find((p) => p.folder === id)!, ctx);
const chartOf = (id: string): Chart => {
  const made = real(id);
  if (!made.ok) throw new Error(made.reasons.join());
  return made.check.compiled.chart!;
};

type Hook = (this: unknown, ...args: unknown[]) => unknown;
interface Shipped { meta: PieceMeta; chart: Chart; difficulty: number; drawn: boolean; lessons?: { topic: string; new: boolean }[] }
/** What a build of `pieces` and the corpus `corpus` (under the test's folder) gives the game. */
function build(corpus: string, pieces = 'no-pieces'): { pieces: Shipped[]; books: Shipped[] } {
  const plugin = piecesPlugin(join(tmp, pieces), join(root, 'content/curriculum/levels.json'), null, join(tmp, corpus));
  (plugin.configResolved as Hook)({ command: 'build', mode: 'production' });
  const context = { error: (text: string) => { throw new Error(text); }, warn: () => {}, addWatchFile: () => {} };
  const code = (plugin.load as Hook).call(context, (plugin.resolveId as Hook)('virtual:pieces')) as string;
  const made = readPiecesModule(code);
  return { // the parts of the band's tunes come with every build
    pieces: (made.pieces as Shipped[]).filter((p) => !isBandPart(p.meta)), books: made.bookNumbers as Shipped[] };
}

describe('a book number as the game holds it (ft_1_59 rule 2)', () => {
  it('ft_1_59.AC7 has its printed repeat signs again', () => {
    expect(chartOf('czerny-op599-11').repeats).toEqual([{ startBar: 0, endBar: 7 }, { startBar: 8, endBar: 15 }]);
  });

  it.each([[48, 8, 16], [53, 8, 16], [56, 16, 32], [66, 8, 16]])('ft_1_59.AC7 plays Czerny No. %i as printed: bars 1 to %i twice, on to bar %i, and from the start to the Fine once', (number, fine, last) => {
    const chart = chartOf(`czerny-op599-${number}`), to = (from: number, end: number) => Array.from({ length: end - from + 1 }, (_, i) => from + i);
    expect(chart.bars).toHaveLength(last);
    expect(unrollRepeats(chart).writtenBar.map((b) => b + 1)).toEqual([...to(1, fine), ...to(1, fine), ...to(fine + 1, last), ...to(1, fine)]);
  });

  it('ft_1_59.AC7 writes a hand in the clef its passage is read in: No. 57\'s left hand goes to the bass clef where it goes down', () => {
    const { tracks, clefChanges, bars } = chartOf('czerny-op599-57');
    expect(tracks.map((t) => t.clef)).toEqual(['treble', 'treble']);
    expect(clefChanges).toEqual([{ track: 'lh', tick: bars[6]!.startTick, clef: 'bass' }]);
  });

  it('ft_1_59.AC7 changes the right hand of No. 86 at its leaps, as the print does', () => {
    const { clefChanges, bars } = chartOf('czerny-op599-86');
    expect(clefChanges!.filter((c) => c.track === 'rh').slice(0, 4).map((c) => [bars.findIndex((b) => c.tick < b.endTick) + 1, (c.tick - bars.find((b) => c.tick < b.endTick)!.startTick) / 480, c.clef]))
      .toEqual([[1, 1, 'bass'], [2, 1, 'treble'], [3, 1, 'bass'], [4, 1, 'treble']]);
  });

  // the bars as the chart counts them from 0, a bar with a sign inside it being two
  it.each([[25, 4, 36], [26, 1, 16], [36, 1, 16]])('ft_1_59.AC7 plays Lemoine No. %i as printed: after its last bar from the sign, bar %i, to the Fine, bar %i', (number, sign, fine) => {
    const chart = chartOf(`lemoine-op37-${number}`), order = unrollRepeats(chart).writtenBar, last = chart.bars.length - 1;
    expect(order.slice(order.lastIndexOf(last) + 1)).toEqual(Array.from({ length: fine - sign + 1 }, (_, i) => sign + i));
  });

  it('ft_1_59.AC7 keeps the repeat signs inside a bar: the bar is cut in two there and has one number', () => {
    // a beat of pick-up, 16 printed bars in two halves, each played twice
    const chart = chartOf('czerny-op599-43');
    expect(chart.repeats).toEqual([{ startBar: 0, endBar: 8 }, { startBar: 9, endBar: 17 }]);
    expect(printedNumbers(chart)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 8, 9, 10, 11, 12, 13, 14, 15, 16]);
    expect(chart.phrases.at(-1)!.endBar).toBe(17);
  });

  it.each([['beyer-op101-64', 16], ['beyer-op101-67', 16], ['beyer-op101-82', 29], ['beyer-op101-103', 12], ['gurlitt-op82-45', 17]])('core_09.AC116 %s, whose score file cut a bar at its repeat signs, has them there and %i printed bars', (id, last) => {
    const made = real(id);
    if (!made.ok || !made.check.compiled.chart) throw new Error(made.ok ? JSON.stringify(made.check.diagnostics) : made.reasons.join());
    const { chart } = made.check.compiled;
    expect(printedNumbers(chart).at(-1)).toBe(last);
    expect(chart.phrases.at(-1)!.endBar).toBe(chart.bars.length - 1);
    expect(made.left.filter((w) => /shorter|pick-up/.test(w))).toEqual([]);
    expect(made.check.diagnostics.filter((d) => d.severity === 'error')).toEqual([]);
    // the beat goes on over every repeat
    expect(misfitBars(partedBars(chart))).toEqual([]);
  });

  it('ft_1_59.AC7 is refused with the reason when its meta names bars it does not have', () => {
    copied('odd', 'czerny-op599-11', { generator: { kind: 'manual', params: { book: 'czerny-op599', number: 11, part: 1, repeats: '1-99' } } });
    expect(gameNumber(listCorpus(join(tmp, 'odd'))[0]!, ctx)).toMatchObject({ ok: false, refusal: 'read', reasons: [expect.stringMatching(/^repeats: .*1-99/)] });
  });

  it('ft_1_59.AC20 moves the passages its meta names, and is refused with the reason when they do not fit its notes', () => {
    const params = { book: 'czerny-op599', number: 94, part: 1 };
    copied('moved', 'czerny-op599-94', { generator: { kind: 'manual', params: { ...params, moves: 'RH -1 13-16' } } });
    expect(gameNumber(listCorpus(join(tmp, 'moved'))[0]!, ctx)).toMatchObject({ ok: true, fit: { octaves: 0, folded: 29 } });
    copied('left', 'czerny-op599-94', { generator: { kind: 'manual', params: { ...params, moves: 'RH -1 13-14' } } });
    expect(gameNumber(listCorpus(join(tmp, 'left'))[0]!, ctx)).toMatchObject({ ok: false, refusal: 'read', reasons: [expect.stringMatching(/^moves: .*bar 15/)] });
  });

  it('ft_1_59.AC8 takes the lowest level that holds it, and its place from how hard it is', () => {
    const piece = listCorpus(join(root, 'content/corpus')).find((p) => p.folder === 'czerny-op599-90')!, made = gameNumber(piece, ctx);
    if (!made.ok) throw new Error(made.reasons.join());
    const meta = placedMeta(piece, made, ctx)!;
    expect(meta.unlockLevel).toBe(6);
    expect(ctx.levels.map((l) => l.level)).toContain(meta.level);
  });
});

describe('the approved numbers in the build (ft_1_59 rule 7)', () => {
  it('ft_1_59.AC8 gives the approved numbers beside the pieces, never among them, and no draft', () => {
    copied('some', 'czerny-op599-11', { status: 'approved' });
    copied('some', 'czerny-op599-12', { status: 'draft' });
    expect(approvedNumbers(join(tmp, 'some')).map((p) => p.folder)).toEqual(['czerny-op599-11']);
    mkdirSync(join(tmp, 'no-pieces'), { recursive: true });
    const { pieces, books } = build('some');
    expect(pieces.map((p) => p.meta.id)).not.toContain('czerny-op599-11');
    expect(books.map((p) => p.meta.id)).toEqual(['czerny-op599-11']);
    expect(books[0]).toMatchObject({ drawn: true, meta: { status: 'approved' }, chart: { id: 'czerny-op599-11' } });
    expect(books[0]!.difficulty).toBeGreaterThan(0);
  });

  it('ft_1_59.AC8 leaves out a number the piece book holds, under its id or another, so it is one piece with one progress', () => {
    copied('held', 'czerny-op599-01', { status: 'approved' });
    copied('held', 'czerny-op599-42', { status: 'approved' });
    copied('held', 'czerny-op599-11', { status: 'approved' });
    for (const id of ['czerny-op599-01', 'czerny-waltz-in-f']) cpSync(join(root, 'content/pieces', id), join(tmp, 'book-pieces', id), { recursive: true });
    const { pieces, books } = build('held', 'book-pieces');
    expect(pieces.map((p) => p.meta.id)).toEqual(['czerny-op599-01', 'czerny-waltz-in-f']);
    expect(pieces.map((p) => bookPlace(p.meta)?.number)).toEqual([1, 42]);
    expect(books.map((p) => p.meta.id)).toEqual(['czerny-op599-11']);
    // ft_1_59.AC16: the lessons of a number are the same thing in both lists, the book read as one
    expect(pieces.concat(books).map((p) => p.lessons!.length > 0)).toEqual([true, true, true]);
    expect(books[0]!.lessons!.map((x) => x.topic)).not.toContain('C2'); // No. 1 had it
  });

  it('ft_1_59.AC8 fails a production build on an approved number the game cannot hold, with its file', () => {
    copied('bad', 'lemoine-op37-18', { status: 'approved' });
    expect(() => build('bad')).toThrow(/lemoine-op37\/lemoine-op37-18.*not written as the game's ABC/);
  });
});
