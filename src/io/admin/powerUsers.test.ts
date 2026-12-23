// Covers ft_Y_20.AC1, ft_Y_20.AC3.
import { describe, expect, it } from 'vitest';
import { MemoryStore } from '../storage/MemoryStore';
import { POWER_USERS_KEY } from '../../core/admin/powerUsers';
import { createPowerUsers } from './powerUsers';

/** Stand-in for the profile passwords: a set of players with a password on. */
function passwords(on: string[] = []) {
  const set = new Set(on);
  return { set, hasActivePassword: (id: string) => Promise.resolve(set.has(id)) };
}

describe('the power-user marks on a store (ft_Y_20)', () => {
  it('stores the admin\'s mark per device and reads it back after a reload', async () => {
    const store = new MemoryStore();
    const first = createPowerUsers(store, passwords());
    expect(await first.isMarked('p1')).toBe(false);
    await first.setMarked('p1', true);
    expect(await createPowerUsers(store, passwords()).isMarked('p1')).toBe(true);
    await first.setMarked('p1', false);
    expect(await createPowerUsers(store, passwords()).isMarked('p1')).toBe(false);
  });

  it('ft_Y_20.AC1 grants full access only to a marked player with a password, and takes it back when the password goes', async () => {
    const pw = passwords();
    const users = createPowerUsers(new MemoryStore(), pw);
    await users.setMarked('p1', true);
    expect(await users.refresh('p1')).toBe(false);
    expect(users.fullAccess('p1')).toBe(false);
    pw.set.add('p1');
    expect(await users.refresh('p1')).toBe(true);
    expect(users.fullAccess('p1')).toBe(true);
    pw.set.delete('p1');
    await users.refresh('p1');
    expect(users.fullAccess('p1')).toBe(false);
  });

  it('ft_Y_20.AC3 a player never refreshed has no full access, and unmarking takes it back at once', async () => {
    const users = createPowerUsers(new MemoryStore(), passwords(['p1']));
    expect(users.fullAccess('p1')).toBe(false);
    await users.setMarked('p1', true);
    await users.refresh('p1');
    expect(users.fullAccess('p1')).toBe(true);
    await users.setMarked('p1', false);
    expect(users.fullAccess('p1')).toBe(false);
  });

  it('ft_Y_20.AC3 a store that cannot be read marks nobody, and a failed password lookup gives no access', async () => {
    const store = new MemoryStore();
    await store.set(POWER_USERS_KEY, '{broken');
    const users = createPowerUsers(store, { hasActivePassword: () => Promise.reject(new Error('no')) });
    expect(await users.isMarked('p1')).toBe(false);
    await users.setMarked('p1', true);
    expect(await users.refresh('p1')).toBe(false);
  });

  it('ft_Y_20.AC8 one player looks at Keri as a student until turned back, and a new start of the game forgets it', () => {
    const store = new MemoryStore(), passwords = { hasActivePassword: () => Promise.resolve(true) }, users = createPowerUsers(store, passwords);
    expect(users.asStudent('a')).toBe(false);
    users.setAsStudent('a', true);
    expect([users.asStudent('a'), users.asStudent('b'), createPowerUsers(store, passwords).asStudent('a')]).toEqual([true, false, false]);
    users.setAsStudent('a', false);
    expect(users.asStudent('a')).toBe(false);
  });

  it('keeps the newest answer when two lookups for one player finish out of order', async () => {
    const answers: ((on: boolean) => void)[] = [];
    const store = new MemoryStore();
    await store.set(POWER_USERS_KEY, JSON.stringify({ schemaVersion: 1, marked: ['p1'] }));
    const users = createPowerUsers(store, { hasActivePassword: () => new Promise((resolve) => answers.push(resolve)) });
    const older = users.refresh('p1');
    const newer = users.refresh('p1');
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(answers).toHaveLength(2);
    answers.at(-1)!(false);
    await newer;
    answers.at(-2)!(true);
    await older;
    expect(users.fullAccess('p1')).toBe(false);
  });
});
