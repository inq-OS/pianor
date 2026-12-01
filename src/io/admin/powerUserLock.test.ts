// Covers ft_Y_20.AC6.
import { describe, expect, it } from 'vitest';
import { ADMIN_UNLOCK_MS } from '../../core/admin/adminLock';
import { createPowerUserLock } from './powerUserLock';

/** A world of one active player whose password is `kodu` and who may be a power user. */
function world(power = true) {
  const state = { active: 'p1', power, now: 0 };
  const lock = createPowerUserLock({
    activeId: () => state.active,
    fullAccess: () => state.power,
    check: (id, typed) => Promise.resolve(id === 'p1' && typed === 'kodu'),
    setPassword: () => Promise.resolve('ok'),
    now: () => state.now,
  });
  return { state, lock };
}

describe('the power user\'s lock (ft_Y_20)', () => {
  it('ft_Y_20.AC6 opens for 30 minutes with the active power user\'s own password, and stays shut on a wrong one', async () => {
    const { state, lock } = world();
    expect(lock.unlockedFor()).toBe(0);
    expect(await lock.check('vale')).toBe(false);
    expect(lock.unlockedFor()).toBe(0);
    expect(await lock.check('kodu')).toBe(true);
    expect(lock.unlockedFor()).toBe(ADMIN_UNLOCK_MS);
    state.now = ADMIN_UNLOCK_MS;
    expect(lock.unlockedFor()).toBe(0);
  });

  it('ft_Y_20.AC6 never opens for a player who is no power user, even with the right password', async () => {
    const { lock } = world(false);
    expect(await lock.check('kodu')).toBe(false);
    expect(lock.unlockedFor()).toBe(0);
  });

  it('shuts at once when another player becomes active or the player stops being a power user', async () => {
    const { state, lock } = world();
    await lock.check('kodu');
    state.active = 'p2';
    expect(lock.unlockedFor()).toBe(0);
    state.active = 'p1';
    expect(lock.unlockedFor()).toBe(0);
    await lock.check('kodu');
    state.power = false;
    expect(lock.unlockedFor()).toBe(0);
  });

  it('shuts on the lock button', async () => {
    const { lock } = world();
    await lock.check('kodu');
    lock.lock();
    expect(lock.unlockedFor()).toBe(0);
  });
});
