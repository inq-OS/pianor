// Covers core_08.AC23.
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { loadLevelsFile } from '../piece/levels';
import { corpusLevels, listCorpus } from './corpus';

const tmp = mkdtempSync(join(tmpdir(), 'pianor-corpus-'));
afterAll(() => rmSync(tmp, { recursive: true, force: true }));

describe('the corpus of old books as folders (core_08.AC23)', () => {
  it('core_08.AC23 lists the pieces by book and name, and only folders that hold a piece', () => {
    for (const path of ['b-book/b-02', 'b-book/b-01', 'a-book/a-01']) {
      mkdirSync(join(tmp, path), { recursive: true });
      writeFileSync(join(tmp, path, 'piece.abc'), 'X:1\n');
    }
    mkdirSync(join(tmp, 'a-book/notes'), { recursive: true });
    writeFileSync(join(tmp, 'README.md'), 'not a book');
    expect(listCorpus(tmp).map((p) => `${p.book}/${p.folder}`)).toEqual(['a-book/a-01', 'b-book/b-01', 'b-book/b-02']);
    expect(listCorpus(tmp)[0]!.dir).toBe(join(tmp, 'a-book'));
    expect(listCorpus(join(tmp, 'nowhere'))).toEqual([]);
  });

  it("core_08.AC23 checks a book against the game's levels without their hand positions", () => {
    const { levels } = loadLevelsFile(join(import.meta.dirname, '../../content/curriculum/levels.json'));
    expect(levels.some((l) => Object.keys(l.fingerings).length > 0)).toBe(true);
    const forBooks = corpusLevels(levels);
    expect(forBooks.every((l) => Object.keys(l.fingerings).length === 0)).toBe(true);
    expect(forBooks.map((l) => l.level)).toEqual(levels.map((l) => l.level));
  });
});
