// Covers core_08.AC23.
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { corpusLevels, listCorpus } from '../../tools/corpus/corpus';
import { checkPieceFolder } from '../../tools/piece/folder';
import { loadLevelsFile } from '../../tools/piece/levels';

/**
 * The gate for everything in content/corpus/: a typed book piece that does not compile, or whose meta does not say
 * where in which book it stands, cannot be fitted on or mined.
 */
const root = join(__dirname, '../..');
const levels = corpusLevels(loadLevelsFile(join(root, 'content/curriculum/levels.json')).levels);
const pieces = listCorpus(join(root, 'content/corpus'));
const checks = pieces.map((p) => ({ ...p, check: checkPieceFolder(p.dir, p.folder, levels) }));

describe('content/corpus (core_08.AC23)', () => {
  it('core_08.AC23 holds the old books, every piece under its own id', () => {
    expect(new Set(pieces.map((p) => p.book)).size).toBeGreaterThanOrEqual(4);
    expect(new Set(pieces.map((p) => p.folder)).size).toBe(pieces.length);
  });

  it('core_08.AC23 compiles every piece with no error of any kind', () => {
    const errors = checks.flatMap((c) => c.check.diagnostics.filter((d) => d.severity === 'error').map((d) => `${c.book}/${d.file}: ${d.message}`));
    expect(errors).toEqual([]);
  });

  it('core_08.AC23 has every piece say its book and number, as a public-domain draft', () => {
    const wrong = checks.flatMap((c) => {
      const meta = c.check.compiled?.meta;
      if (!meta) return [`${c.book}/${c.folder}: no meta`];
      const params = meta.generator.params ?? {};
      const said = [
        meta.id === c.folder || 'the id is the folder',
        params['book'] === c.book || 'the book is the folder it is in',
        c.folder.startsWith(`${c.book}-`) || 'the id starts with its book',
        (Number.isInteger(params['number']) && (params['number'] as number) >= 1) || 'a number in the book',
        (Number.isInteger(params['part']) && (params['part'] as number) >= 1) || 'a part of 1 or more',
        meta.status === 'draft' || 'a draft',
        meta.license === 'public-domain' || 'public domain',
        meta.source.length > 0 || 'a source',
      ];
      return said.filter((s): s is string => s !== true).map((s) => `${c.book}/${c.folder}: ${s}`);
    });
    expect(wrong).toEqual([]);
  });
});
