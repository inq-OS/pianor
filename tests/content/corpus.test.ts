// Covers core_08.AC23, core_08.AC24, core_08.AC28.
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { corpusLevels, listCorpus, readCorpusPiece } from '../../tools/corpus/corpus';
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

  it('core_08.AC23 has every piece say its book and number, as a draft that is free to use', () => {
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
        meta.status === 'draft' || 'a draft',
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

/**
 * Machine-read pieces read before the bare-bar hold (core_08 rule 22) that still have a hand with no note or rest for a
 * while in a bar: each is being checked against its print. The list only shrinks: a piece mended leaves it.
 */
const BARE_BEFORE_THE_HOLD: readonly string[] = ['czerny-op599-01', 'czerny-op599-02', 'czerny-op599-03', 'czerny-op599-04', 'czerny-op599-05', 'czerny-op599-08', 'czerny-op599-44', 'czerny-op599-45', 'czerny-op599-46', 'czerny-op599-48', 'czerny-op599-49', 'czerny-op599-50', 'czerny-op599-52', 'czerny-op599-53', 'czerny-op599-54', 'czerny-op599-56', 'czerny-op599-57', 'czerny-op599-58', 'czerny-op599-59', 'czerny-op599-60', 'czerny-op599-61', 'czerny-op599-64', 'czerny-op599-65', 'czerny-op599-66', 'czerny-op599-67', 'czerny-op599-68', 'czerny-op599-71', 'czerny-op599-72', 'czerny-op599-73', 'czerny-op599-77', 'czerny-op599-78', 'czerny-op599-79', 'czerny-op599-82', 'czerny-op599-83', 'czerny-op599-85', 'czerny-op599-86', 'czerny-op599-87', 'czerny-op599-88', 'czerny-op599-89', 'czerny-op599-90', 'czerny-op599-93', 'czerny-op599-94', 'czerny-op599-95', 'czerny-op599-96', 'czerny-op599-98'];

describe('pieces read by machine (core_08.AC28)', () => {
  it('core_08.AC28 leave no hand without a note or rest for a while in any bar', () => {
    const machine = reads.filter((c) => c.read.chart && (c.read.meta?.tags ?? []).includes(MACHINE_TAG));
    const bare = machine.filter((c) => bareBars(c.read.chart!).length > 0).map((c) => c.folder);
    expect(bare.filter((f) => !BARE_BEFORE_THE_HOLD.includes(f))).toEqual([]);
    // a listed piece that is whole now leaves the list
    expect(BARE_BEFORE_THE_HOLD.filter((f) => !bare.includes(f))).toEqual([]);
  });
});
