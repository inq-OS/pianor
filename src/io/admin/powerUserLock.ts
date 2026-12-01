import { lockRemaining, unlockUntil } from '../../core/admin/adminLock';
import type { PasswordChange } from '../../core/admin/adminRecord';
import type { PasswordLock } from './passwordLock';

/** What the power user's lock reads: the active player, the power-user rule, and that player's own password (d316). */
export interface PowerUserLockParts {
  activeId: () => string;
  fullAccess: (profileId: string) => boolean;
  check: (profileId: string, typed: string) => Promise<boolean>;
  setPassword: (profileId: string, oldPassword: string, next: string, repeat: string) => Promise<PasswordChange>;
  now?: () => number;
}

/**
 * The lock in front of a power user's tools (ft_Y_20, d317), the errand manager first: the active player's own password opens
 * it for 30 minutes (as the admin's, ft_1_07.AC8), and only while that player is a power user. It shuts at once when another
 * player becomes active, when the player stops being a power user, or on the lock button. Kept in memory: a reload shuts it.
 */
export function createPowerUserLock(parts: PowerUserLockParts): PasswordLock {
  const now = parts.now ?? Date.now;
  let open: { id: string; until: number } | null = null;
  return {
    check: async (typed) => {
      const id = parts.activeId();
      const ok = parts.fullAccess(id) && (await parts.check(id, typed).catch(() => false));
      if (ok) open = { id, until: unlockUntil(now()) };
      return ok;
    },
    unlockedFor: () => {
      const id = parts.activeId();
      if (open !== null && (open.id !== id || !parts.fullAccess(id))) open = null;
      if (open === null) return 0;
      return lockRemaining(open.until, now());
    },
    lock: () => {
      open = null;
    },
    changePassword: (oldPassword, next, repeat) => parts.setPassword(parts.activeId(), oldPassword, next, repeat),
  };
}
