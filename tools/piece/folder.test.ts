// Covers core_21.AC4 (the tools that read every folder of the corpus).
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { listPieceFolders } from './folder';

describe('the piece folders of a folder', () => {
  let dir = '';
  beforeEach(() => { dir = mkdtempSync(join(tmpdir(), 'pianor-folder-')); });
  afterEach(() => { rmSync(dir, { recursive: true, force: true }); });

  it('core_21.AC4 are those with a piece.abc, in name order; a file or a missing path holds none', () => {
    for (const name of ['b', 'a', 'no-piece']) mkdirSync(join(dir, name));
    for (const name of ['b', 'a']) writeFileSync(join(dir, name, 'piece.abc'), 'X:1');
    writeFileSync(join(dir, 'books.index.json'), '{}');
    expect(listPieceFolders(dir)).toEqual(['a', 'b']);
    expect(listPieceFolders(join(dir, 'books.index.json'))).toEqual([]);
    expect(listPieceFolders(join(dir, 'nowhere'))).toEqual([]);
  });
});
