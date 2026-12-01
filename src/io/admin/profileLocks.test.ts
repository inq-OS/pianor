import { describe, expect, it } from 'vitest';
import { MemoryStore } from '../storage/MemoryStore';
import type { KeyValueStore } from '../../core/progression';
import { PROFILE_LOCKS_KEY } from '../../core/admin/profileLocks';
import { createProfileLocks } from './profileLocks';

describe('players\' passwords on a store (ft_1_07, d316)', () => {
  it('ft_1_07.AC12 a player has no password until the owner sets one, and then only that player is locked', async () => {
    const locks = createProfileLocks(new MemoryStore());
    expect(await locks.hasActivePassword('anna')).toBe(false);
    expect(await locks.setPassword('anna', '', '1234', '1234')).toBe('ok');
    expect(await locks.hasActivePassword('anna')).toBe(true);
    expect(await locks.hasActivePassword('mari')).toBe(false);
  });

  it('ft_1_07.AC13 a locked player opens only with the right password', async () => {
    const locks = createProfileLocks(new MemoryStore());
    await locks.setPassword('anna', '', '1234', '1234');
    expect(await locks.check('anna', '1234')).toBe(true);
    expect(await locks.check('anna', '0000')).toBe(false);
    expect(await locks.check('mari', '')).toBe(true);
  });

  it('ft_1_07.AC12 the owner removes the password only with it', async () => {
    const locks = createProfileLocks(new MemoryStore());
    await locks.setPassword('anna', '', '1234', '1234');
    expect(await locks.disable('anna', '0000')).toBe(false);
    expect(await locks.hasActivePassword('anna')).toBe(true);
    expect(await locks.disable('anna', '1234')).toBe(true);
    expect(await locks.hasActivePassword('anna')).toBe(false);
  });

  it('ft_1_07.AC14 a reset by the admin clears a password without knowing it', async () => {
    const locks = createProfileLocks(new MemoryStore());
    await locks.setPassword('anna', '', '1234', '1234');
    await locks.setPassword('mari', '', '9', '9');
    await locks.reset('anna');
    expect(await locks.hasActivePassword('anna')).toBe(false);
    expect(await locks.hasActivePassword('mari')).toBe(true);
  });

  it('keeps no plain-text password in the store', async () => {
    const store = new MemoryStore();
    await createProfileLocks(store).setPassword('anna', '', 'secret77', 'secret77');
    expect(await store.get(PROFILE_LOCKS_KEY)).not.toContain('secret77');
  });

  it('tells its listeners which player changed, after every change that took', async () => {
    const locks = createProfileLocks(new MemoryStore());
    const changed: string[] = [];
    const stop = locks.onChange((id) => changed.push(id));
    await locks.setPassword('anna', '', '1', '2');
    await locks.setPassword('anna', '', '1', '1');
    await locks.disable('anna', 'wrong');
    await locks.disable('anna', '1');
    await locks.reset('mari');
    await locks.setPassword('mari', '', '2', '2');
    stop();
    await locks.reset('anna');
    // a reset of a player with no password changes nothing, so tells nobody
    expect(changed).toEqual(['anna', 'anna', 'mari']);
  });

  it('a store that cannot be read locks nobody out', async () => {
    const broken = { ...new MemoryStore(), get: () => Promise.reject(new Error('no store')) } as unknown as KeyValueStore;
    const locks = createProfileLocks(broken);
    expect(await locks.hasActivePassword('anna')).toBe(false);
    expect(await locks.check('anna', '')).toBe(true);
  });

  it('a change while the store cannot be read is refused and keeps every other player\'s lock', async () => {
    const store = new MemoryStore();
    const locks = createProfileLocks(store);
    await locks.setPassword('mari', '', '9', '9');
    const realGet = store.get.bind(store);
    store.get = () => Promise.reject(new Error('read failed'));
    await expect(locks.setPassword('anna', '', '1', '1')).rejects.toThrow();
    await expect(locks.reset('anna')).rejects.toThrow();
    await expect(locks.disable('anna', '')).rejects.toThrow();
    store.get = realGet;
    expect(await locks.hasActivePassword('mari')).toBe(true);
  });

  it('gives one player\'s lock the shape of the gate\'s lock', async () => {
    const locks = createProfileLocks(new MemoryStore());
    const anna = locks.forProfile('anna');
    expect(await anna.changePassword('', '55', '55')).toBe('ok');
    expect(await anna.check('55')).toBe(true);
    expect(await anna.check('5')).toBe(false);
    expect(anna.unlockedFor()).toBe(0);
  });
});
