import { describe, expect, it } from 'vitest';
import v1 from '../../../tests/fixtures/home/home.v1.json';
import { emptyBook } from './errands';
import { HOME_FILE_VERSION, emptyHomeFile, parseHomeFile, serializeHomeFile } from './homeFile';

describe('the home state file (ft_Y_17)', () => {
  it('is at version 1; a fresh file has the helper off, no pairing and an empty book', () => {
    expect(HOME_FILE_VERSION).toBe(1);
    expect(emptyHomeFile()).toEqual({ schemaVersion: 1, rev: 0, helper: { on: false }, errands: emptyBook() });
  });

  it('a version-1 file migrates (no step yet) and parses, and serializing it reads back the same', () => {
    const read = parseHomeFile(v1);
    expect(read.ok).toBe(true);
    if (!read.ok) return;
    expect(read.file.errands.lists[0]!.state).toBe('prized');
    expect(parseHomeFile(JSON.parse(serializeHomeFile(read.file)))).toEqual(read);
  });

  it('refuses a file with no version, a newer version, or a broken book, with a readable reason', () => {
    expect(parseHomeFile({ rev: 0 })).toEqual({ ok: false, error: expect.stringMatching(/schemaVersion/) });
    expect(parseHomeFile({ ...v1, schemaVersion: 2 })).toEqual({ ok: false, error: expect.stringMatching(/newer/) });
    expect(parseHomeFile({ ...v1, errands: { ...v1.errands, coinCents: -1 } })).toEqual({ ok: false, error: expect.stringMatching(/coinCents/) });
    expect(parseHomeFile({ ...v1, keyHash: 'short' })).toEqual({ ok: false, error: expect.stringMatching(/keyHash/) });
    expect(parseHomeFile(null).ok).toBe(false);
  });
});

