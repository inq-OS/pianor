import type { KeyValueStore } from '../../core/progression';
import { POWER_USERS_KEY, isMarked, isPowerUser, parsePowerUsers, serializePowerUsers, withMarked } from '../../core/admin/powerUsers';

/** What the power-user rule needs of the players' own passwords (ft_Y_20): whether one is on now. */
export interface PasswordState {
  hasActivePassword: (profileId: string) => Promise<boolean>;
}

/** The admin's power-user marks and the rule on them (ft_Y_20, d317). Scenes get only this, never the stored record. */
export interface PowerUsers {
  /** Whether the admin marked this player (the tick in the admin's player table). */
  isMarked: (profileId: string) => Promise<boolean>;
  /** Marks or unmarks a player; unmarking takes full access away at once. */
  setMarked: (profileId: string, on: boolean) => Promise<void>;
  /** Works the rule out again for this player (after a switch of player or a change of mark or password) and keeps it. */
  refresh: (profileId: string) => Promise<boolean>;
  /** The rule as last worked out by `refresh`, for a scene that draws now: false for a player never refreshed. */
  fullAccess: (profileId: string) => boolean;
  /** Whether this power user looks at Keri as a student now (ft_Y_20.AC8). Kept until the game is closed, never stored. */
  asStudent: (profileId: string) => boolean;
  setAsStudent: (profileId: string, on: boolean) => void;
}

/** The marks on the device's own store (outside every profile). A read that fails marks nobody, a lookup that fails gives no access. */
export function createPowerUsers(store: KeyValueStore, passwords: PasswordState): PowerUsers {
  const known = new Map<string, boolean>();
  /** The latest lookup per player: an older one that finishes later never overwrites a newer answer. */
  const latest = new Map<string, number>();
  let lookups = 0;
  const students = new Set<string>();
  const read = () => store.get(POWER_USERS_KEY).catch(() => null).then(parsePowerUsers);
  const refresh = async (profileId: string): Promise<boolean> => {
    const lookup = ++lookups;
    latest.set(profileId, lookup);
    const [marked, password] = await Promise.all([
      read().then((record) => isMarked(record, profileId)),
      passwords.hasActivePassword(profileId).catch(() => false),
    ]);
    const full = isPowerUser({ marked, password });
    if (latest.get(profileId) === lookup) known.set(profileId, full);
    return full;
  };
  return {
    isMarked: async (profileId) => isMarked(await read(), profileId),
    setMarked: async (profileId, on) => {
      if (!on) known.set(profileId, false);
      await store.set(POWER_USERS_KEY, serializePowerUsers(withMarked(await read(), profileId, on)));
      await refresh(profileId);
    },
    refresh,
    fullAccess: (profileId) => known.get(profileId) ?? false,
    asStudent: (profileId) => students.has(profileId),
    setAsStudent: (profileId, on) => {
      if (on) students.add(profileId);
      else students.delete(profileId);
    },
  };
}
