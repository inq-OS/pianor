/**
 * Power users (ft_Y_18, d315): a parent or tester whose player the admin marked. The mark alone gives nothing: a player is a
 * power user only while marked AND protected by their own password, so a child who reaches an unlocked marked player
 * cannot keep its access by turning the password off. The marks are a per-device record outside every profile, like the
 * admin record, so an exported player never carries one. Pure.
 */

/** Version of the stored marks; a change needs a migration step here. */
export const POWER_USERS_SCHEMA_VERSION = 1;

/** The key the marks are stored under. Not under `pianor/`, so profile saves and their export never touch it. */
export const POWER_USERS_KEY = 'pianor-admin/power-users';

export interface PowerUsersRecord {
  readonly schemaVersion: typeof POWER_USERS_SCHEMA_VERSION;
  /** The ids of the players the admin marked, in the order they were marked. */
  readonly marked: readonly string[];
}

export const EMPTY_POWER_USERS: PowerUsersRecord = { schemaVersion: POWER_USERS_SCHEMA_VERSION, marked: [] };

/** The rule: marked by the admin and protected by an active password of their own. */
export function isPowerUser(player: { marked: boolean; password: boolean }): boolean {
  return player.marked && player.password;
}

/** Whether the admin marked this player. */
export function isMarked(record: PowerUsersRecord, profileId: string): boolean {
  return record.marked.includes(profileId);
}

/** The record with this player marked (`on`) or not; a player is listed at most once. */
export function withMarked(record: PowerUsersRecord, profileId: string, on: boolean): PowerUsersRecord {
  if (on === isMarked(record, profileId)) return record;
  const marked = on ? [...record.marked, profileId] : record.marked.filter((id) => id !== profileId);
  return { schemaVersion: POWER_USERS_SCHEMA_VERSION, marked };
}

export function serializePowerUsers(record: PowerUsersRecord): string {
  return JSON.stringify({ schemaVersion: record.schemaVersion, marked: record.marked });
}

/** Reads the stored marks. A missing, broken or unknown-version record marks nobody: damage never makes a power user. */
export function parsePowerUsers(text: string | null): PowerUsersRecord {
  if (text === null) return EMPTY_POWER_USERS;
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch {
    return EMPTY_POWER_USERS;
  }
  if (typeof value !== 'object' || value === null) return EMPTY_POWER_USERS;
  const { schemaVersion, marked } = value as Record<string, unknown>;
  if (schemaVersion !== POWER_USERS_SCHEMA_VERSION || !Array.isArray(marked) || !marked.every((id) => typeof id === 'string' && id !== '')) {
    return EMPTY_POWER_USERS;
  }
  return { schemaVersion: POWER_USERS_SCHEMA_VERSION, marked: [...new Set(marked as string[])] };
}
