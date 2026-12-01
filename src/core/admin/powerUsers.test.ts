// Covers ft_Y_18.AC1, ft_Y_18.AC2.
import { describe, expect, it } from 'vitest';
import {
  EMPTY_POWER_USERS,
  POWER_USERS_KEY,
  POWER_USERS_SCHEMA_VERSION,
  isMarked,
  isPowerUser,
  parsePowerUsers,
  serializePowerUsers,
  withMarked,
} from './powerUsers';

describe('who is a power user (ft_Y_18)', () => {
  it('ft_Y_18.AC1 a marked player with no password protection is no power user', () => {
    expect(isPowerUser({ marked: true, password: false })).toBe(false);
  });

  it('ft_Y_18.AC1 a marked player who sets a password is a power user', () => {
    expect(isPowerUser({ marked: true, password: true })).toBe(true);
  });

  it('ft_Y_18.AC1 a marked player who turns the password off again is no power user', () => {
    const before = { marked: true, password: true };
    expect(isPowerUser(before)).toBe(true);
    expect(isPowerUser({ ...before, password: false })).toBe(false);
  });

  it('a player with a password but no mark is no power user', () => {
    expect(isPowerUser({ marked: false, password: true })).toBe(false);
    expect(isPowerUser({ marked: false, password: false })).toBe(false);
  });
});

describe('the power-user marks record (ft_Y_18)', () => {
  it('is stored per device under its own key outside every profile, version 1', () => {
    expect(POWER_USERS_KEY).toBe('pianor-admin/power-users');
    expect(POWER_USERS_KEY.startsWith('pianor/')).toBe(false);
    expect(POWER_USERS_SCHEMA_VERSION).toBe(1);
  });

  it('marks and unmarks a player, once each, and leaves the others as they were', () => {
    const one = withMarked(EMPTY_POWER_USERS, 'p1', true);
    const two = withMarked(withMarked(one, 'p2', true), 'p1', true);
    expect(isMarked(two, 'p1')).toBe(true);
    expect(two.marked).toEqual(['p1', 'p2']);
    const off = withMarked(two, 'p1', false);
    expect(isMarked(off, 'p1')).toBe(false);
    expect(isMarked(off, 'p2')).toBe(true);
    expect(isMarked(EMPTY_POWER_USERS, 'p1')).toBe(false);
  });

  it('round-trips through its stored text', () => {
    const record = withMarked(EMPTY_POWER_USERS, 'p1', true);
    expect(parsePowerUsers(serializePowerUsers(record))).toEqual(record);
  });

  it('ft_Y_18.AC2 a missing, broken or unknown record marks nobody, so damage never makes a power user', () => {
    expect(parsePowerUsers(null)).toEqual(EMPTY_POWER_USERS);
    expect(parsePowerUsers('{not json')).toEqual(EMPTY_POWER_USERS);
    expect(parsePowerUsers('null')).toEqual(EMPTY_POWER_USERS);
    expect(parsePowerUsers(JSON.stringify({ schemaVersion: 2, marked: ['p1'] }))).toEqual(EMPTY_POWER_USERS);
    expect(parsePowerUsers(JSON.stringify({ schemaVersion: 1, marked: 'p1' }))).toEqual(EMPTY_POWER_USERS);
    expect(parsePowerUsers(JSON.stringify({ schemaVersion: 1, marked: [1, 'p1'] }))).toEqual(EMPTY_POWER_USERS);
  });
});
