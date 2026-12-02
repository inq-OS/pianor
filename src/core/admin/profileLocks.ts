/**
 * Each player's own password or PIN (ft_1_07 rule "Player password", d316): one per-device record outside every profile, as the
 * admin record is (d082), holding a salt and a SHA-256 hash of `salt:password` per player id, never the password itself. No
 * entry means no password, the default. A child lock against siblings, not security. Pure: the hashing itself is in `io/admin`.
 */
import { passwordChange, passwordMatches, saltedText, type AdminRecord, type PasswordChange } from './adminRecord';

/** Version of the stored record; a change needs a migration step here. */
export const PROFILE_LOCKS_VERSION = 1;

/** The key the record is stored under: not under `pianor/`, so profile saves, store moves and player export never carry it. */
export const PROFILE_LOCKS_KEY = 'pianor-admin/profile-locks';

/** One player's lock: the salt and the lowercase hex SHA-256 of `salt:password`. */
export interface ProfileLock {
  readonly salt: string;
  readonly hash: string;
}

export interface ProfileLocks {
  readonly schemaVersion: typeof PROFILE_LOCKS_VERSION;
  /** By player id; a player missing here has no password. */
  readonly locks: Readonly<Record<string, ProfileLock>>;
}

/** No player has a password: a fresh device, and what a broken record reads as. */
export const NO_PROFILE_LOCKS: ProfileLocks = { schemaVersion: PROFILE_LOCKS_VERSION, locks: {} };

function lockOf(locks: ProfileLocks, id: string): ProfileLock | null {
  return Object.hasOwn(locks.locks, id) ? locks.locks[id]! : null;
}

/** True when player `id` has a password set: the gate asks for it, and the power user role counts only then. */
export function hasActivePassword(locks: ProfileLocks, id: string): boolean {
  return lockOf(locks, id) !== null;
}

/** The record with player `id` locked by `lock` (a new password replaces the old). */
export function withLock(locks: ProfileLocks, id: string, lock: ProfileLock): ProfileLocks {
  return { schemaVersion: PROFILE_LOCKS_VERSION, locks: { ...locks.locks, [id]: { salt: lock.salt, hash: lock.hash } } };
}

/** The record with player `id` unlocked: the player removing it, the admin's reset, or the player deleted. */
export function withoutLock(locks: ProfileLocks, id: string): ProfileLocks {
  if (!hasActivePassword(locks, id)) return locks;
  const rest = Object.fromEntries(Object.entries(locks.locks).filter(([key]) => key !== id));
  return { schemaVersion: PROFILE_LOCKS_VERSION, locks: rest };
}

/** The record as stored (JSON). */
export function serializeProfileLocks(locks: ProfileLocks): string {
  return JSON.stringify({ schemaVersion: locks.schemaVersion, locks: locks.locks });
}

function isLock(value: unknown): value is ProfileLock {
  if (typeof value !== 'object' || value === null) return false;
  const { salt, hash } = value as Record<string, unknown>;
  return typeof salt === 'string' && salt !== '' && typeof hash === 'string' && hash !== '';
}

/**
 * Reads the stored record. A missing, broken or unknown-version record reads as no passwords, and a broken entry as no
 * password for that player, so a damaged record never locks a player out of their own progress.
 */
export function parseProfileLocks(text: string | null): ProfileLocks {
  if (text === null) return NO_PROFILE_LOCKS;
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch {
    return NO_PROFILE_LOCKS;
  }
  if (typeof value !== 'object' || value === null) return NO_PROFILE_LOCKS;
  const { schemaVersion, locks } = value as Record<string, unknown>;
  if (schemaVersion !== PROFILE_LOCKS_VERSION || typeof locks !== 'object' || locks === null || Array.isArray(locks)) return NO_PROFILE_LOCKS;
  const kept = Object.entries(locks).filter((entry): entry is [string, ProfileLock] => isLock(entry[1]))
    .map(([id, lock]) => [id, { salt: lock.salt, hash: lock.hash }] as const);
  return { schemaVersion: PROFILE_LOCKS_VERSION, locks: Object.fromEntries(kept) };
}

/** The lock as the admin record's shape, so the same check and change rules apply. */
function asRecord(lock: ProfileLock): AdminRecord {
  return { schemaVersion: 1, salt: lock.salt, hash: lock.hash };
}

/** True when `typed` opens player `id`: anything opens a player with no password. */
export async function profilePasswordMatches(locks: ProfileLocks, id: string, typed: string, digest: (text: string) => Promise<string>): Promise<boolean> {
  const lock = lockOf(locks, id);
  return lock === null || passwordMatches(asRecord(lock), typed, digest);
}

/**
 * The rule for setting player `id`'s password: with one set, the old must match first (as d082); with none, the old is not
 * asked. Then the new one must not be blank and the repeat must match it.
 */
export async function profilePasswordChange(
  locks: ProfileLocks, id: string, oldPassword: string, next: string, repeat: string, digest: (text: string) => Promise<string>,
): Promise<PasswordChange> {
  const lock = lockOf(locks, id);
  if (lock !== null) return passwordChange(asRecord(lock), oldPassword, next, repeat, digest);
  if (next === '') return 'blank';
  if (next !== repeat) return 'mismatch';
  return 'ok';
}

/** The lock for a new password, with the salt the caller picked (random in the game, fixed in tests). */
export async function makeProfileLock(password: string, salt: string, digest: (text: string) => Promise<string>): Promise<ProfileLock> {
  return { salt, hash: await digest(saltedText(salt, password)) };
}
