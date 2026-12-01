import type { StringKey } from '../text/strings';

/**
 * The admin's user table (ft_1_07.AC12): which actions a picked player offers, which of them ask first, and the question
 * each asks. Pure rules; `AdminScene` only draws them and calls the services.
 */

/** Everything the admin can do from the user table. */
export type UserAction = 'export' | 'import' | 'rename' | 'delete' | 'powerUser' | 'resetPassword';

/** One player's line in the table. `powerUser` and `locked` are null where that feature is not on this device. */
export interface PlayerRow {
  id: string;
  name: string;
  active: boolean;
  /** The admin's power user tick (d315); null while the power user seam is absent. */
  powerUser: boolean | null;
  /** Whether the player has an active password; null while profile passwords are absent. */
  locked: boolean | null;
}

/** Every action that changes, adds or removes a player, or who may do what, asks first (ft_1_07.AC12). */
const CRITICAL: ReadonlySet<UserAction> = new Set<UserAction>(['import', 'rename', 'delete', 'powerUser', 'resetPassword']);

export function isCritical(action: UserAction): boolean {
  return CRITICAL.has(action);
}

/** The buttons on a player's own admin page, in order; `players` is how many there are (the last is never deleted). */
export function playerActions(row: PlayerRow, players: number): { action: UserAction; enabled: boolean }[] {
  return [
    { action: 'export', enabled: true },
    { action: 'rename', enabled: true },
    { action: 'delete', enabled: players > 1 },
    ...(row.powerUser === null ? [] : [{ action: 'powerUser' as const, enabled: true }]),
    ...(row.locked === null ? [] : [{ action: 'resetPassword' as const, enabled: row.locked }]),
  ];
}

/** The question a critical action asks before it is done; `row` is null for import, which adds a player. */
export function askFor(action: Exclude<UserAction, 'export'>, row: PlayerRow | null): { key: StringKey; params: Record<string, string> } {
  if (action === 'import' || row === null) return { key: 'admin.askImport', params: {} };
  const params = { name: row.name };
  switch (action) {
    case 'rename': return { key: 'admin.askRename', params };
    case 'delete': return { key: 'admin.askDelete', params };
    case 'resetPassword': return { key: 'admin.askResetPassword', params };
    case 'powerUser': return { key: row.powerUser ? 'admin.askPowerOff' : 'admin.askPowerOn', params };
  }
}
