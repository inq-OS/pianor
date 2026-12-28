// Covers core_08.AC23, core_08.AC24, core_08.AC28, ft_1_59.AC8.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { corpusLevels, listCorpus, readCorpusPiece } from '../../tools/corpus/corpus';
import { difficultyOf } from '../../src/core/difficulty';
import { parseStyleList } from '../../src/core/properties/styles';
import { BOOK_INDEX_FILE, readBookIndex } from '../../tools/corpus/bookCheck';
import { PRINT_CHECKED_TAG, approvedNumbers, gameNumber } from '../../tools/corpus/gameNumber';
import { bareBars } from '../../tools/corpus/bookImport';
import { MACHINE_TAG, OPEN_LICENSES } from '../../tools/corpus/openImport';
import { loadLevelsFile } from '../../tools/piece/levels';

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

describe('approved numbers (ft_1_59.AC8)', () => {
  const index = readBookIndex(join(root, 'content/corpus', BOOK_INDEX_FILE));
  const styles = parseStyleList(JSON.parse(readFileSync(join(root, 'content/pieces/styles.json'), 'utf-8')));

  it('ft_1_59.AC8 approves a number only when its notes were compared with the print and the check of the books, run on these notes, plays it', () => {
    const wrong = approvedNumbers(join(root, 'content/corpus')).flatMap((piece) => {
      const meta = readCorpusPiece(piece, levels).meta, checked = index.numbers.find((n) => n.id === piece.folder);
      const made = gameNumber(piece, { levels: loadLevelsFile(join(root, 'content/curriculum/levels.json')).levels, styles });
      const said = [
        meta?.tags.includes(PRINT_CHECKED_TAG) || `not tagged ${PRINT_CHECKED_TAG}`,
        checked?.verdict === 'plays' || 'refused by the check of the books',
        // the index keeps the score to three places: other notes give another one
        (made.ok && made.check.ok && made.scored && Math.abs(difficultyOf(made.scored).score - (checked?.profile?.score ?? 0)) < 0.001) || 'changed since the check: run `npm run books:check`',
      ];
      return said.filter((s): s is string => s !== true).map((s) => `${piece.folder}: ${s}`);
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
