import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { setFromArgs } from './setArgs';

const tmp = mkdtempSync(join(tmpdir(), 'pianor-setargs-'));
afterAll(() => rmSync(tmp, { recursive: true, force: true }));

describe('the labelled set a command line names (core_08.AC12)', () => {
  it('core_08.AC12 reads a CIPI index with --cipi, its score paths relative to its folder', () => {
    const path = join(tmp, 'index.json');
    writeFileSync(path, JSON.stringify({ w1: { composer: 'X', henle: 3, path: { 1: 'a.musicxml' } }, w2: { composer: 'Y', path: { 1: 'b.musicxml' } } }));
    const set = setFromArgs(['--cipi', path]);
    expect(set.ok).toBe(true);
    if (!set.ok) return;
    expect(set.baseDir).toBe(tmp);
    expect(set.manifest.items.map((i) => i.id)).toEqual(['w1']);
    expect(set.skipped.map((s) => s.id)).toEqual(['w2']);
  });

  it('core_08.AC21 reads the old books in content with --books, each piece labelled by its number in its book', () => {
    const set = setFromArgs(['--books', join(import.meta.dirname, '../../content/pieces')]);
    expect(set.ok).toBe(true);
    if (!set.ok) return;
    const books = new Set(set.manifest.items.map((i) => i.book));
    expect([...books]).toEqual(expect.arrayContaining(['beyer-op101', 'czerny-op599']));
    expect(set.manifest.items.find((i) => i.id === 'czerny-op599-03')).toMatchObject({ label: 3, files: ['czerny-op599-03'] });
  });

  it('core_08.AC21 reads the corpus with --books, a folder for each book, the score paths with the book in front', () => {
    const set = setFromArgs(['--books', join(import.meta.dirname, '../../content/corpus')]);
    expect(set.ok).toBe(true);
    if (!set.ok) return;
    expect(new Set(set.manifest.items.map((i) => i.book)).size).toBeGreaterThanOrEqual(4);
    expect(set.manifest.items.find((i) => i.id === 'gurlitt-op82-07')).toMatchObject({ book: 'gurlitt-op82', label: 7, files: ['gurlitt-op82/gurlitt-op82-07'] });
  });

  it('core_08.AC24 names an open score file kept in the corpus by that file', () => {
    const dir = join(tmp, 'open');
    mkdirSync(join(dir, 'book', 'book-03'), { recursive: true });
    writeFileSync(join(dir, 'book', 'book-03', 'piece.meta.json'), JSON.stringify({ id: 'book-03', generator: { kind: 'import', params: { book: 'book', number: 3 } } }));
    writeFileSync(join(dir, 'book', 'book-03', 'score.chart.json'), '{}');
    const set = setFromArgs(['--books', dir]);
    expect(set.ok && set.manifest.items.map((i) => i.files[0])).toEqual(['book/book-03/score.chart.json']);
  });

  it('core_08.AC21 reads a folder that holds pieces and books side by side', () => {
    const dir = join(tmp, 'mixed');
    const meta = (id: string, book: string, number: number) => JSON.stringify({ id, generator: { kind: 'manual', params: { book, number } } });
    mkdirSync(join(dir, 'flat-02'), { recursive: true });
    mkdirSync(join(dir, 'deep', 'deep-01'), { recursive: true });
    mkdirSync(join(dir, 'own-piece'), { recursive: true });
    writeFileSync(join(dir, 'flat-02', 'piece.meta.json'), meta('flat-02', 'flat', 2));
    writeFileSync(join(dir, 'deep', 'deep-01', 'piece.meta.json'), meta('deep-01', 'deep', 1));
    writeFileSync(join(dir, 'own-piece', 'piece.meta.json'), JSON.stringify({ id: 'own-piece', generator: { kind: 'manual' } }));
    const set = setFromArgs(['--books', dir]);
    expect(set.ok && set.manifest.items.map((i) => i.files[0])).toEqual(['deep/deep-01', 'flat-02']);
  });

  it('core_08.AC12 reads our own manifest', () => {
    const path = join(tmp, 'set.json');
    writeFileSync(path, JSON.stringify({ schemaVersion: 1, name: 'Own', licence: 'ours', publishable: false, label: { name: 'step', min: 1, max: 10 }, items: [{ id: 'a', group: 'g', label: 2, files: ['a'] }] }));
    const set = setFromArgs([path]);
    expect(set.ok && set.manifest.name).toBe('Own');
  });

  it('core_08.AC16 reads the private graded collection with --mikrokosmos, from its own folder', () => {
    const dir = join(tmp, 'mk');
    mkdirSync(join(dir, 'metadata'), { recursive: true });
    mkdirSync(join(dir, 'musicxml'), { recursive: true });
    writeFileSync(join(dir, 'metadata', 'bartok_mikrokosmos.json'), JSON.stringify({ 1: 1, 2: 2 }));
    writeFileSync(join(dir, 'musicxml', '1.xml'), '<score-partwise/>');
    const set = setFromArgs(['--mikrokosmos', dir]);
    expect(set.ok).toBe(true);
    if (!set.ok) return;
    expect(set.baseDir).toBe(dir);
    expect(set.manifest.items.map((i) => i.files)).toEqual([['musicxml/1.xml']]);
    expect(set.skipped.map((s) => s.id)).toEqual(['2']);
  });

  it('core_08.AC12 says when the file is missing or none is named', () => {
    expect(setFromArgs(['--cipi'])).toEqual({ ok: false, error: 'no set named' });
    expect(setFromArgs([join(tmp, 'nope.json')])).toMatchObject({ ok: false, error: expect.stringContaining('no such file') });
  });
});
