import { describe, expect, it } from 'vitest';
import v1 from '../../../tests/fixtures/home/home.v1.json';
import { emptyBook } from './errands';
import { HOME_FILE_VERSION, MAX_PHONES, emptyHomeFile, pairedPhones, parseHomeFile, phoneHashes, serializeHomeFile, withPhone, withoutPhone, withoutPhones, type HomeFile } from './homeFile';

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

  it('ft_Y_17.AC20 each phone is paired for its owner beside the others; one is unpaired alone, or all of them with the coin record', () => {
    const a = 'a'.repeat(64), b = 'b'.repeat(64), c = 'c'.repeat(64);
    const old: HomeFile = { ...emptyHomeFile(), keyHash: a, errands: { ...emptyBook(), ledger: { seq: 1, entries: [], mac: 'd'.repeat(64) } } };
    const mom = withPhone(old, { hash: b, owner: 'p1', name: 'Mom', added: 5 })!;
    const both = withPhone(mom, { hash: c, owner: 'p2', name: 'Dad', added: 6 })!;
    expect(phoneHashes(both)).toEqual([a, b, c]);
    expect(pairedPhones(both)).toEqual([
      { id: 'a'.repeat(16), owner: '', name: '', added: 0 }, { id: 'b'.repeat(16), owner: 'p1', name: 'Mom', added: 5 }, { id: 'c'.repeat(16), owner: 'p2', name: 'Dad', added: 6 },
    ]);
    expect(parseHomeFile(JSON.parse(serializeHomeFile(both)))).toEqual({ ok: true, file: both });
    // unpairing one keeps the others and the coin record
    const noOld = withoutPhone(both, 'a'.repeat(16))!;
    expect(phoneHashes(noOld)).toEqual([b, c]);
    expect(noOld.errands.ledger).toBeDefined();
    expect(phoneHashes(withoutPhone(noOld, 'b'.repeat(16))!)).toEqual([c]);
    expect(withoutPhone(noOld, 'f'.repeat(16))).toBeNull();
    // unpairing all drops the coin record too
    const none = withoutPhones(both);
    expect(phoneHashes(none)).toEqual([]);
    expect(none.errands.ledger).toBeUndefined();
    // at most MAX_PHONES, and a bad hash is refused
    let full: HomeFile = emptyHomeFile();
    for (let i = 0; i < MAX_PHONES; i++) full = withPhone(full, { hash: String(i).repeat(64), owner: 'p', name: 'P', added: i })!;
    expect(withPhone(full, { hash: c, owner: 'p', name: 'P', added: 9 })).toBeNull();
    expect(withPhone(emptyHomeFile(), { hash: 'short', owner: 'p', name: 'P', added: 1 })).toBeNull();
  });
});
