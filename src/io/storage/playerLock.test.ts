import { describe, expect, it } from 'vitest';
import { webPlayerLock, type LockRequester } from './playerLock';

/** The browser's lock manager, as two windows of one device share it: a held name is refused until its holder lets it go. */
function fakeLocks(): LockRequester & { held: Set<string> } {
  const held = new Set<string>();
  return {
    held,
    async request(name, _options, callback) {
      if (held.has(name)) return callback(null);
      held.add(name);
      await callback({ name });
      held.delete(name);
    },
  };
}

describe('the player lock (two tabs of one player overwrote each other)', () => {
  it('a player held by one window is refused to another until the first opens someone else', async () => {
    const locks = fakeLocks();
    const a = webPlayerLock(locks), b = webPlayerLock(locks);
    expect(await a.claim('tuvi')).toBe(true);
    expect(await a.claim('tuvi')).toBe(true);
    expect(await b.claim('tuvi')).toBe(false);
    expect(await a.claim('vint')).toBe(true);
    await Promise.resolve();
    expect(locks.held.has('pianor-player-tuvi')).toBe(false);
    expect(await b.claim('tuvi')).toBe(true);
    expect(await a.claim('tuvi')).toBe(false);
  });

  it('core_11.AC7 work on a player runs only while no other window has them, keeps the own player held, and hands on its answer or its failure', async () => {
    const locks = fakeLocks();
    const a = webPlayerLock(locks), b = webPlayerLock(locks);
    await a.claim('tuvi');
    await b.claim('vint');
    expect(await b.during('tuvi', () => Promise.resolve('done'))).toBeNull();
    expect(await a.during('tuvi', () => Promise.resolve('done'))).toBe('done');
    const heldMeanwhile = await b.during('kiur', async () => [await a.claim('kiur'), await a.claim('vint')]);
    expect(heldMeanwhile).toEqual([false, false]);
    await expect(b.during('kiur', () => Promise.reject(new Error('full')))).rejects.toThrow('full');
    expect(await a.claim('kiur')).toBe(true);
    const refused: LockRequester = { request: () => Promise.reject(new DOMException('Access to the Locks API is denied', 'SecurityError')) };
    expect(await webPlayerLock(refused).during('tuvi', () => Promise.resolve('done'))).toBe('done');
  });

  it('core_11.AC9 the player held before stays held until the work of the next claim is done, and for good when it fails', async () => {
    const locks = fakeLocks();
    const a = webPlayerLock(locks), b = webPlayerLock(locks);
    await a.claim('tuvi');
    let meanwhile = true;
    expect(await a.claim('vint', async () => { meanwhile = await b.claim('tuvi'); })).toBe(true);
    expect(meanwhile).toBe(false);
    await Promise.resolve();
    expect(await b.claim('tuvi')).toBe(true);
    await expect(a.claim('kiur', () => Promise.reject(new Error('gone')))).rejects.toThrow('gone');
    await Promise.resolve();
    expect([locks.held.has('pianor-player-vint'), locks.held.has('pianor-player-kiur')]).toEqual([true, false]);
  });

  it('without the Web Locks API every claim is granted', async () => {
    expect(await webPlayerLock(undefined).claim('tuvi')).toBe(true);
  });

  it('a page refused the Web Locks API (a sandboxed frame) is granted every claim instead of hanging', async () => {
    const refused: LockRequester = { request: () => Promise.reject(new DOMException('Access to the Locks API is denied', 'SecurityError')) };
    expect(await webPlayerLock(refused).claim('tuvi')).toBe(true);
  });
});
