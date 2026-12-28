// Covers core_21.AC4 (the tools that read every folder of the corpus).
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { checkPieceFolder, listPieceFolders } from './folder';
import { loadLevelsFile } from './levels.ts';

const { levels } = loadLevelsFile('content/curriculum/levels.json');
const PIECE = 'twinkle-twinkle';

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

describe('a piece folder checked again', () => {
  let dir: string;
  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), 'pianor-folder-'));
    cpSync(join('content/pieces', PIECE), join(dir, PIECE), { recursive: true });
  });
  afterEach(() => rmSync(dir, { recursive: true, force: true }));

  it('is not checked anew while its files and the levels say the same, and nobody can change what is kept', () => {
    const first = checkPieceFolder(dir, PIECE, levels);
    expect(first.compiled?.chart).toBeTruthy();
    expect(checkPieceFolder(dir, PIECE, loadLevelsFile('content/curriculum/levels.json').levels)).toBe(first);
    expect(() => { (first.compiled!.meta as { title: string }).title = 'x'; }).toThrow(TypeError);
  });

  it('is checked anew when its notes, its meta file or the levels change', () => {
    const first = checkPieceFolder(dir, PIECE, levels);
    expect(checkPieceFolder(dir, PIECE, levels.map((l) => ({ ...l, maxLeapSteps: 0 })))).not.toBe(first);
    const abc = join(dir, PIECE, 'piece.abc'), meta = join(dir, PIECE, 'piece.meta.json');
    writeFileSync(meta, readFileSync(meta, 'utf-8').replace(/"title": *"[^"]*"/, '"title": "Another"'));
    expect(checkPieceFolder(dir, PIECE, levels).compiled?.meta?.title).toBe('Another');
    writeFileSync(abc, 'X:1\nT:broken\nM:4/4\nL:1/4\nK:C\nC4 | D3 |]\n');
    expect(checkPieceFolder(dir, PIECE, levels).ok).toBe(false);
  });
});
