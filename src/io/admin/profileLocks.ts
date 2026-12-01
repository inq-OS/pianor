import type { KeyValueStore } from '../../core/progression';
import type { PasswordChange } from '../../core/admin/adminRecord';
import {
  PROFILE_LOCKS_KEY, hasActivePassword, makeProfileLock, parseProfileLocks, profilePasswordChange, profilePasswordMatches,
  serializeProfileLocks, withLock, withoutLock, type ProfileLocks,
} from '../../core/admin/profileLocks';
import type { PasswordLock } from './passwordLock';
import { sha256Hex } from './sha256';

/**
 * Each player's own password or PIN (ft_1_07, d316). Scenes get only this, never the stored record. The power user role
 * counts only for a player with `hasActivePassword`; the admin's user table resets one with `reset`.
 */
export interface ProfileLockAccess {
  /** True when player `id` has a password set. */
  hasActivePassword: (id: string) => Promise<boolean>;
  /** True when `typed` opens player `id`; anything opens a player with no password. */
  check: (id: string, typed: string) => Promise<boolean>;
  /** Sets or changes player `id`'s password; the old one is asked only when one is set. */
  setPassword: (id: string, oldPassword: string, next: string, repeat: string) => Promise<PasswordChange>;
  /** Removes player `id`'s password, only with it typed; false (and nothing changed) when it is wrong. */
  disable: (id: string, typed: string) => Promise<boolean>;
  /** The admin's reset, and a deleted player's cleanup: player `id` has no password after it. */
  reset: (id: string) => Promise<void>;
  /** Called with the player's id after every change that took; returns the unsubscribe. */
  onChange: (listener: (id: string) => void) => () => void;
  /** Player `id`'s lock in the shape the password gate and change screens take; it opens for this pick only (no window). */
  forProfile: (id: string) => PasswordLock;
}

/** A new random salt, as hex. */
function newSalt(): string {
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), (byte) => byte.toString(16).padStart(2, '0')).join('');
}

/**
 * The players' passwords on a store (the device's own store, outside every profile). A read that fails means no passwords
 * for opening a player; a change on such a read is refused (it rejects), so no other player's lock is lost.
 */
export function createProfileLocks(store: KeyValueStore): ProfileLockAccess {
  const listeners = new Set<(id: string) => void>();
  const read = (): Promise<ProfileLocks> => store.get(PROFILE_LOCKS_KEY).catch(() => null).then(parseProfileLocks);
  // a change reads strictly: a store that cannot be read refuses the change, never writes the other players' locks away
  const readToChange = (): Promise<ProfileLocks> => store.get(PROFILE_LOCKS_KEY).then(parseProfileLocks);
  const write = async (locks: ProfileLocks, id: string): Promise<void> => {
    await store.set(PROFILE_LOCKS_KEY, serializeProfileLocks(locks));
    for (const listener of listeners) listener(id);
  };
  const access: ProfileLockAccess = {
    hasActivePassword: async (id) => hasActivePassword(await read(), id),
    check: async (id, typed) => profilePasswordMatches(await read(), id, typed, sha256Hex),
    setPassword: async (id, oldPassword, next, repeat) => {
      const locks = await readToChange();
      const change = await profilePasswordChange(locks, id, oldPassword, next, repeat, sha256Hex);
      if (change === 'ok') await write(withLock(locks, id, await makeProfileLock(next, newSalt(), sha256Hex)), id);
      return change;
    },
    disable: async (id, typed) => {
      const locks = await readToChange();
      if (!hasActivePassword(locks, id)) return true;
      if (!(await profilePasswordMatches(locks, id, typed, sha256Hex))) return false;
      await write(withoutLock(locks, id), id);
      return true;
    },
    reset: async (id) => {
      const locks = await readToChange();
      if (hasActivePassword(locks, id)) await write(withoutLock(locks, id), id);
    },
    onChange: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    forProfile: (id) => ({
      check: (typed) => access.check(id, typed),
      unlockedFor: () => 0,
      lock: () => undefined,
      changePassword: (oldPassword, next, repeat) => access.setPassword(id, oldPassword, next, repeat),
    }),
  };
  return access;
}
