// Covers core_08.AC23, core_08.AC24.
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { loadLevelsFile } from '../piece/levels';
import { corpusLevels, listCorpus, readCorpusPiece } from './corpus';

const tmp = mkdtempSync(join(tmpdir(), 'pianor-corpus-'));
const books = join(tmp, 'books');
afterAll(() => rmSync(tmp, { recursive: true, force: true }));

/** Two books of three broken pieces, a folder with no piece and a loose file, made for every test that reads them. */
beforeAll(() => {
  for (const path of ['b-book/b-02', 'b-book/b-01', 'a-book/a-01']) {
    mkdirSync(join(books, path), { recursive: true });
    writeFileSync(join(books, path, 'piece.abc'), 'X:1\n');
  }
  mkdirSync(join(books, 'a-book/notes'), { recursive: true });
  writeFileSync(join(books, 'README.md'), 'not a book');
});

describe('the corpus of old books as folders (core_08.AC23)', () => {
  it('core_08.AC23 lists the pieces by book and name, and only folders that hold a piece', () => {
    expect(listCorpus(books).map((p) => `${p.book}/${p.folder}`)).toEqual(['a-book/a-01', 'b-book/b-01', 'b-book/b-02']);
    expect(listCorpus(books)[0]!.dir).toBe(join(books, 'a-book'));
    expect(listCorpus(books)[0]!.file).toBe('piece.abc');
    expect(listCorpus(join(books, 'nowhere'))).toEqual([]);
  });

  it('core_08.AC24 lists an open score file kept in a book, and says why one cannot be read', () => {
    const dir = join(tmp, 'open');
    mkdirSync(join(dir, 'c-book/c-01'), { recursive: true });
    writeFileSync(join(dir, 'c-book/c-01/score.chart.json'), '{ "schemaVersion": 0 }');
    const [piece] = listCorpus(dir);
    expect(piece).toMatchObject({ book: 'c-book', folder: 'c-01', file: 'score.chart.json' });
    const { levels } = loadLevelsFile(join(import.meta.dirname, '../../content/curriculum/levels.json'));
    expect(readCorpusPiece(piece!, levels).errors).toContain('c-01/piece.meta.json: missing');
    writeFileSync(join(dir, 'c-book/c-01/piece.meta.json'), '{ "id": "c-01" }');
    const read = readCorpusPiece(piece!, levels);
    expect(read).toMatchObject({ chart: null, meta: null });
    expect(read.errors.some((e) => e.startsWith('c-01/score.chart.json: '))).toBe(true);
    expect(read.errors.some((e) => e.startsWith('c-01/piece.meta.json: '))).toBe(true);
  });

  it('core_08.AC23 reads a typed piece as its folder compiles, with its errors when it does not', () => {
    const { levels } = loadLevelsFile(join(import.meta.dirname, '../../content/curriculum/levels.json'));
    const corpus = join(import.meta.dirname, '../../content/corpus');
    const typed = listCorpus(corpus).find((p) => p.folder === 'gurlitt-op82-07')!;
    const read = readCorpusPiece(typed, corpusLevels(levels));
    expect(typed.file).toBe('piece.abc');
    expect(read.errors).toEqual([]);
    expect(read.meta).toMatchObject({ id: 'gurlitt-op82-07', generator: { params: { book: 'gurlitt-op82', number: 7 } } });
    expect(read.chart!.notes.length).toBeGreaterThan(0);
    const broken = listCorpus(books).find((p) => p.folder === 'a-01')!;
    expect(readCorpusPiece(broken, levels)).toMatchObject({ chart: null, meta: null });
    expect(readCorpusPiece(broken, levels).errors.length).toBeGreaterThan(0);
  });

  it("core_08.AC23 checks a book against the game's levels without their hand positions", () => {
    const { levels } = loadLevelsFile(join(import.meta.dirname, '../../content/curriculum/levels.json'));
    expect(levels.some((l) => Object.keys(l.fingerings).length > 0)).toBe(true);
    const forBooks = corpusLevels(levels);
    expect(forBooks.every((l) => Object.keys(l.fingerings).length === 0)).toBe(true);
    expect(forBooks.map((l) => l.level)).toEqual(levels.map((l) => l.level));
  });

  it('core_08.AC23 lets a book go below and above the 61 keys where a level reaches their end, and nowhere else', () => {
    const { levels } = loadLevelsFile(join(import.meta.dirname, '../../content/curriculum/levels.json'));
    const high = (from: typeof levels) => from.map((l) => l.range.high);
    expect(high(levels)).toContain(96);
    expect(high(corpusLevels(levels))).toEqual(high(levels).map((h) => (h === 96 ? 108 : h)));
    const low = (from: typeof levels) => from.map((l) => l.range.low);
    expect(low(levels)).toContain(36);
    expect(low(corpusLevels(levels))).toEqual(low(levels).map((l) => (l === 36 ? 21 : l)));
  });
});
