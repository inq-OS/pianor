import { describe, expect, it } from 'vitest';
import {
  NO_PROFILE_LOCKS, PROFILE_LOCKS_KEY, makeProfileLock, PROFILE_LOCKS_VERSION, hasActivePassword, parseProfileLocks, profilePasswordChange,
  profilePasswordMatches, serializeProfileLocks, withLock, withoutLock,
} from './profileLocks';
import { ADMIN_RECORD_KEY } from './adminRecord';

// A stand-in digest: the real SHA-256 is in io/admin; the record logic only compares strings.
const fakeDigest = async (text: string) => `d:${text}`;
const locked = withLock(NO_PROFILE_LOCKS, 'anna', { salt: 'pepper', hash: 'd:pepper:1234' });

describe('the players\' password record', () => {
  it('ft_1_07.AC12 a player has no password by default', () => {
    expect(hasActivePassword(parseProfileLocks(null), 'anna')).toBe(false);
  });

  it('is stored under its own key, outside the admin record and every profile', () => {
    expect(PROFILE_LOCKS_KEY).not.toBe(ADMIN_RECORD_KEY);
    expect(PROFILE_LOCKS_KEY.startsWith('pianor/')).toBe(false);
  });

  it('opens every player when the stored text is broken, of another version or incomplete, so nobody is locked out', () => {
    expect(parseProfileLocks('{not json')).toEqual(NO_PROFILE_LOCKS);
    expect(parseProfileLocks('null')).toEqual(NO_PROFILE_LOCKS);
    expect(parseProfileLocks(JSON.stringify({ schemaVersion: 2, locks: { anna: { salt: 's', hash: 'h' } } }))).toEqual(NO_PROFILE_LOCKS);
    expect(parseProfileLocks(JSON.stringify({ schemaVersion: 1, locks: [] }))).toEqual(NO_PROFILE_LOCKS);
  });

  it('drops a single broken lock and keeps the others', () => {
    const text = JSON.stringify({ schemaVersion: PROFILE_LOCKS_VERSION, locks: { anna: { salt: 's', hash: 'h' }, mari: { salt: '' , hash: 'h' }, juku: 3 } });
    const locks = parseProfileLocks(text);
    expect(hasActivePassword(locks, 'anna')).toBe(true);
    expect(hasActivePassword(locks, 'mari')).toBe(false);
    expect(hasActivePassword(locks, 'juku')).toBe(false);
  });

  it('reads back what it stored, and never keeps a plain-text password', async () => {
    // a digest that does not echo its input, as SHA-256 does not
    const lock = await makeProfileLock('1234', 'pepper', async (text) => `h${text.length}`);
    const text = serializeProfileLocks(withLock(NO_PROFILE_LOCKS, 'anna', lock));
    expect(parseProfileLocks(text)).toEqual(withLock(NO_PROFILE_LOCKS, 'anna', lock));
    expect(text).not.toContain('1234');
  });

  it('ft_1_07.AC12 a lock belongs to one player only', () => {
    expect(hasActivePassword(locked, 'anna')).toBe(true);
    expect(hasActivePassword(locked, 'mari')).toBe(false);
  });

  it('ft_1_07.AC14 a reset leaves the player with no password', () => {
    expect(hasActivePassword(withoutLock(locked, 'anna'), 'anna')).toBe(false);
    expect(withoutLock(locked, 'mari')).toEqual(locked);
  });

  it('a name like a built-in property is a player like any other', () => {
    expect(hasActivePassword(NO_PROFILE_LOCKS, 'toString')).toBe(false);
    expect(hasActivePassword(NO_PROFILE_LOCKS, '__proto__')).toBe(false);
  });
});

describe('opening and changing a player\'s password', () => {
  it('ft_1_07.AC13 opens a player with no password whatever is typed', async () => {
    expect(await profilePasswordMatches(NO_PROFILE_LOCKS, 'anna', '', fakeDigest)).toBe(true);
  });

  it('ft_1_07.AC13 opens a locked player only with the right password', async () => {
    expect(await profilePasswordMatches(locked, 'anna', '1234', fakeDigest)).toBe(true);
    expect(await profilePasswordMatches(locked, 'anna', '4321', fakeDigest)).toBe(false);
    expect(await profilePasswordMatches(locked, 'anna', '', fakeDigest)).toBe(false);
  });

  it('ft_1_07.AC12 a first password needs no old one, only a new one typed twice', async () => {
    expect(await profilePasswordChange(NO_PROFILE_LOCKS, 'anna', 'anything', '7', '7', fakeDigest)).toBe('ok');
    expect(await profilePasswordChange(NO_PROFILE_LOCKS, 'anna', '', '', '', fakeDigest)).toBe('blank');
    expect(await profilePasswordChange(NO_PROFILE_LOCKS, 'anna', '', '7', '8', fakeDigest)).toBe('mismatch');
  });

  it('ft_1_07.AC12 changing a password needs the old one first', async () => {
    expect(await profilePasswordChange(locked, 'anna', '0000', '7', '7', fakeDigest)).toBe('wrong');
    expect(await profilePasswordChange(locked, 'anna', '1234', '7', '7', fakeDigest)).toBe('ok');
  });
});
