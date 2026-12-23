import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { readPlaces } from './outsidePlaces';

const dir = mkdtempSync(join(tmpdir(), 'pianor-places-'));
afterAll(() => rmSync(dir, { recursive: true, force: true }));

const written = (name: string, content: unknown) => {
  writeFileSync(join(dir, name), JSON.stringify(content));
  return join(dir, name);
};

describe('the outside places the build reads (core_08 rule 26)', () => {
  it('core_08.AC42 a machine’s own file, with the player’s plays in it, is read in place of the shipped one', () => {
    const shipped = written('places.json', { schemaVersion: 1, pieces: { tune: { score: 10, weight: 0.5 } } });
    const own = join(dir, 'private.json');
    expect(readPlaces([own, shipped]).get('tune')).toEqual({ score: 10, weight: 0.5 });
    written('private.json', { schemaVersion: 1, pieces: { tune: { score: 14, weight: 0.7 } } });
    expect(readPlaces([own, shipped]).get('tune')).toEqual({ score: 14, weight: 0.7 });
    expect(readPlaces([join(dir, 'none.json')]).size).toBe(0);
  });

  it('core_08.AC41 a file of another version or with a weight past 1 is refused', () => {
    expect(() => readPlaces([written('new.json', { schemaVersion: 2, pieces: {} })])).toThrow();
    expect(() => readPlaces([written('heavy.json', { schemaVersion: 1, pieces: { tune: { score: 10, weight: 2 } } })])).toThrow();
  });
});
