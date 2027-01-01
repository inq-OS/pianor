// Covers core_08.AC23, core_08.AC24, core_08.AC28, ft_1_59.AC8, ft_1_59.AC16.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { corpusLevels, listCorpus, readCorpusPiece } from '../../tools/corpus/corpus';
import type { PieceMeta } from '../../src/core/chart';
import { BOOK_INDEX_FILE, approvalProblems, readBookIndex } from '../../tools/corpus/bookCheck';
import { approvedNumbers } from '../../tools/corpus/gameNumber';
import { readLessonTies, tiesByPiece } from '../../tools/corpus/lessonTies';
import { bookPlace } from '../../src/core/books/place';
import { bareBars } from '../../tools/corpus/bookImport';
import { MACHINE_TAG, OPEN_LICENSES } from '../../tools/corpus/openImport';
import { listPieceFolders } from '../../tools/piece/folder';
import { loadLevelsFile } from '../../tools/piece/levels';
import { contentStyles } from '../../tools/piece/styles';

/**
 * The gate for everything in content/corpus/: a book piece that cannot be read (a typed one that does not compile, an
 * open score file the reader refuses), or whose meta does not say where in which book it stands, cannot be fitted on
 * or mined.
 */
const root = join(__dirname, '../..');
const levels = corpusLevels(loadLevelsFile(join(root, 'content/curriculum/levels.json')).levels);
const pieces = listCorpus(join(root, 'content/corpus'));
const reads = pieces.map((p) => ({ ...p, read: readCorpusPiece(p, levels) }));

describe('content/corpus (core_08.AC23)', () => {
  it('core_08.AC23 holds the old books, every piece under its own id', () => {
    expect(new Set(pieces.map((p) => p.book)).size).toBeGreaterThanOrEqual(4);
    expect(new Set(pieces.map((p) => p.folder)).size).toBe(pieces.length);
  });

  it('core_08.AC23 reads every piece with no error of any kind', () => {
    expect(reads.flatMap((c) => c.read.errors.map((e) => `${c.book}/${e}`))).toEqual([]);
    expect(reads.filter((c) => !c.read.chart || c.read.chart.notes.length === 0).map((c) => c.folder)).toEqual([]);
  });

  it('core_08.AC23 has every piece say its book and number, free to use', () => {
    const wrong = reads.flatMap((c) => {
      const meta = c.read.meta;
      if (!meta) return [`${c.book}/${c.folder}: no meta`];
      const params = meta.generator.params ?? {};
      const said = [
        meta.id === c.folder || 'the id is the folder',
        params['book'] === c.book || 'the book is the folder it is in',
        c.folder.startsWith(`${c.book}-`) || 'the id starts with its book',
        (Number.isInteger(params['number']) && (params['number'] as number) >= 1) || 'a number in the book',
        (Number.isInteger(params['part']) && (params['part'] as number) >= 1) || 'a part of 1 or more',
        (c.file === 'piece.abc' ? meta.license === 'public-domain' : (OPEN_LICENSES as readonly string[]).includes(meta.license)) || 'public domain, or given away when it is an open file',
        meta.source.length > 0 || 'a source',
        c.file === 'piece.abc' || (meta.generator.kind === 'import' && typeof params['file'] === 'string') || 'an open file names the file it came as',
      ];
      return said.filter((s): s is string => s !== true).map((s) => `${c.book}/${c.folder}: ${s}`);
    });
    expect(wrong).toEqual([]);
  });

  it('core_08.AC24 holds open score files beside the typed pieces, none with a repeat to play out', () => {
    const open = reads.filter((c) => c.file === 'score.chart.json');
    expect(open.length).toBeGreaterThanOrEqual(80);
    expect(open.filter((c) => c.read.chart?.repeats !== undefined).map((c) => c.folder)).toEqual([]);
    expect(reads.filter((c) => c.file === 'piece.abc').length).toBeGreaterThanOrEqual(155);
  });
});

describe('book numbers in the game (ft_1_59.AC8)', () => {
  const ctx = { levels: loadLevelsFile(join(root, 'content/curriculum/levels.json')).levels, styles: contentStyles };

  // playing every number again takes longer than one test may, so the numbers are shared out
  const PARTS = 8;
  it.each(Array.from({ length: PARTS }, (_, i) => i + 1))(`ft_1_59.AC8 approves a number only when its notes were compared with the print and the check of the books, run on these notes, plays it (part %i of ${PARTS})`, (part) => {
    const index = readBookIndex(join(root, 'content/corpus', BOOK_INDEX_FILE));
    const mine = approvedNumbers(join(root, 'content/corpus')).filter((_, i) => i % PARTS === part - 1);
    expect(mine.length).toBeGreaterThan(0);
    expect(mine.flatMap((piece) => approvalProblems(piece, index, ctx).map((p) => `${piece.folder}: ${p}`))).toEqual([]);
  });

  it('ft_1_59.AC8 has every piece of the piece book that is a number of a corpus book say which one, so no number comes twice', () => {
    const books = [...new Set(pieces.map((p) => p.book))], dir = join(root, 'content/pieces');
    const wrong = listPieceFolders(dir).flatMap((id) => {
      const meta = JSON.parse(readFileSync(join(dir, id, 'piece.meta.json'), 'utf-8')) as PieceMeta;
      // "Op. 82, No. 43", "Op. 100 (1851), No. 7", "Handstücke ..., first part, No. 11"
      const opus = /Op\. (\d+)(?: \(\d+\))?,? No\. (\d+)/.exec(meta.source), turk = /Handstücke.*(first|second) part, No\. (\d+)/.exec(meta.source);
      const book = turk ? `turk-handstuecke-${turk[1] === 'first' ? 1 : 2}` : books.find((b) => opus && b.endsWith(`-op${opus[1]}`) && id.startsWith(b.split('-')[0]!));
      if (!book) return [];
      const place = bookPlace(meta), number = Number((turk ?? opus)![2]);
      return place?.book === book && place.number === number ? [] : [`${id}: say it is ${book} No. ${number} in generator.params`];
    });
    expect(wrong).toEqual([]);
  });
});

describe('pieces read by machine (core_08.AC28)', () => {
  it('core_08.AC28 leave no hand without a note or rest for a while in any bar', () => {
    const machine = reads.filter((c) => c.read.chart && (c.read.meta?.tags ?? []).includes(MACHINE_TAG));
    const bare = machine.filter((c) => bareBars(c.read.chart!).length > 0).map((c) => c.folder);
    expect(bare).toEqual([]);
  });
});

describe('the lessons of the book numbers (ft_1_59.AC16)', () => {
  const read = reads.flatMap(({ read: { chart, meta } }) => (chart && meta ? [{ chart, meta }] : []));
  const ties = tiesByPiece(read, readLessonTies());
  const topics = (id: string) => ties.get(id)!.ties.map((x) => `${x.new ? 'new ' : ''}${x.topic}`);

  it('ft_1_59.AC16 leads every number of every book to one or two lessons', () => {
    expect(ties.size).toBe(read.length);
    expect([...ties].filter(([, x]) => x.ties.length < 1 || x.ties.length > 2 || new Set(x.ties.map((tie) => tie.topic)).size < x.ties.length).map(([id]) => id)).toEqual([]);
  });

  it.each([
    ['czerny-op599-32', 'B3', 'the bass clef'], ['czerny-op599-36', 'D3', 'sharps and flats'], ['czerny-op599-39', 'E3', 'a key with a sharp'], ['czerny-op599-73', 'J1', 'grace notes'],
    ['gurlitt-op82-26', 'B3', 'the bass clef'], ['gurlitt-op82-39', 'C12', 'a pick-up'], ['gurlitt-op82-47', 'C14', 'triplets'], ['beyer-op101-29', 'C6', 'ties'],
  ])('ft_1_59.AC16 has %s lead to %s, as the book first needs %s there', (id, topic) => {
    expect(topics(id)).toContain(`new ${topic}`);
  });
});
