import { describe, expect, it } from 'vitest';
import v1 from '../../../tests/fixtures/home/home.v1.json';
import { DEFAULT_TEACHER_RECORD } from '../admin/teacherRecord';
import { makeAdminRecord } from '../admin/adminRecord';
import { emptyBook } from './errands';
import { HOME_FILE_VERSION, emptyHomeFile, helperMayTurnOn, parseHomeFile, serializeHomeFile } from './homeFile';

const sha256 = async (text: string) => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))), (b) => b.toString(16).padStart(2, '0')).join('');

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

describe('turning the helper on', () => {
  // Covers ft_Y_17.AC9.
  it('ft_Y_17.AC9 the helper cannot be turned on while the teacher password is the public default, whatever the salt', async () => {
    expect(await helperMayTurnOn(DEFAULT_TEACHER_RECORD, sha256)).toBe(false);
    expect(await helperMayTurnOn(await makeAdminRecord('pianor', 'other-salt', sha256), sha256)).toBe(false);
    expect(await helperMayTurnOn(await makeAdminRecord('a new one', 'salt', sha256), sha256)).toBe(true);
  });
});
