import { describe, expect, it } from 'vitest';
import { MemoryStore } from '../storage/MemoryStore';
import type { KeyValueStore } from '../../core/progression';
import { DEFAULT_TEACHER_RECORD } from '../../core/admin/teacherRecord';
import { createPasswordLock } from './passwordLock';

describe('a password lock on a store (d140)', () => {
  it('falls back to its default record when the store cannot be read', async () => {
    const broken = { ...new MemoryStore(), get: () => Promise.reject(new Error('no store')) } as unknown as KeyValueStore;
    const lock = createPasswordLock(broken, 'k', DEFAULT_TEACHER_RECORD);
    expect(await lock.check('pianor')).toBe(true);
  });

  it('ft_1_26.AC1 a lock in use stays open: renewing starts its window again, and never opens a locked one', async () => {
    let now = 0;
    const minutes = (n: number) => n * 60_000;
    const lock = createPasswordLock(new MemoryStore(), 'k', DEFAULT_TEACHER_RECORD, () => now);
    lock.renew();
    expect(lock.unlockedFor()).toBe(0);
    await lock.check('pianor');
    now = minutes(25);
    lock.renew();
    now = minutes(50);
    expect(lock.unlockedFor()).toBe(minutes(5));
    now = minutes(56);
    lock.renew();
    expect(lock.unlockedFor()).toBe(0);
  });

  it('refuses a blank or unrepeated new password and keeps the old one', async () => {
    const lock = createPasswordLock(new MemoryStore(), 'k', DEFAULT_TEACHER_RECORD);
    expect(await lock.changePassword('pianor', '', '')).toBe('blank');
    expect(await lock.changePassword('pianor', 'a', 'b')).toBe('mismatch');
    expect(await lock.check('pianor')).toBe(true);
  });
});
