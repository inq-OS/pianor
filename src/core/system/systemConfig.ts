/**
 * The System config record (ft_1_63, d368): what a grown-up changed on the System config page, kept per computer next to the
 * admin settings, outside every player's save. Pure: the storage is in `src/io/admin/systemConfigStore.ts`.
 *
 * - `values`: tunables changed from the code's value, by id (`tunables.ts`).
 * - `touch`: each player's measured softest and loudest press, per keyboard model (core_23 layer 3). Per computer because it
 *   belongs to the keyboard as much as to the player.
 *
 * A broken record or one of an unknown version reads as empty; a single bad entry is dropped and the rest kept.
 */
import { z } from 'zod';
import type { KeyboardModel, VelocityRange } from '../velocity/velocity';

/** Version of the stored record; a change needs a migration step here. */
export const SYSTEM_CONFIG_SCHEMA_VERSION = 1;

/** The key the record is stored under. Not under `pianor/`, so profile saves and their move never touch it. */
export const SYSTEM_CONFIG_KEY = 'pianor-admin/system-config';

export type PlayerTouch = Partial<Record<KeyboardModel, VelocityRange>>;

export interface SystemConfig {
  values: Record<string, number>;
  /** By player (profile id). */
  touch: Record<string, PlayerTouch>;
}

export const EMPTY_SYSTEM_CONFIG: SystemConfig = { values: {}, touch: {} };

const velocity = z.number().int().min(1).max(127);
const range = z.object({ soft: velocity, loud: velocity }).refine((r) => r.loud > r.soft);
const model = z.enum(['ez-220', 'ydp-166', 'unknown']);

const stored = z.object({
  schemaVersion: z.literal(SYSTEM_CONFIG_SCHEMA_VERSION),
  values: z.record(z.string(), z.unknown()).optional(),
  touch: z.record(z.string(), z.unknown()).optional(),
});

/** The record as stored (JSON). */
export function serializeSystemConfig(config: SystemConfig): string {
  return JSON.stringify({ schemaVersion: SYSTEM_CONFIG_SCHEMA_VERSION, values: config.values, touch: config.touch });
}

/** Whether a stored record can be read as it is: nothing stored is fine (the defaults), a broken or other-version one is not. */
export function systemConfigReadable(raw: string | null): boolean {
  if (raw === null) return true;
  try {
    return stored.safeParse(JSON.parse(raw)).success;
  } catch {
    return false;
  }
}

/** Reads the stored record; never throws. */
export function parseSystemConfig(raw: string | null): SystemConfig {
  if (raw === null) return { values: {}, touch: {} };
  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch {
    return { values: {}, touch: {} };
  }
  const parsed = stored.safeParse(value);
  if (!parsed.success) return { values: {}, touch: {} };
  const values: Record<string, number> = {};
  for (const [id, v] of Object.entries(parsed.data.values ?? {})) if (typeof v === 'number' && Number.isFinite(v)) values[id] = v;
  const touch: Record<string, PlayerTouch> = {};
  for (const [player, byModel] of Object.entries(parsed.data.touch ?? {})) {
    if (typeof byModel !== 'object' || byModel === null) continue;
    const kept: PlayerTouch = {};
    for (const [name, r] of Object.entries(byModel)) {
      const m = model.safeParse(name);
      const ok = range.safeParse(r);
      if (m.success && ok.success) kept[m.data] = ok.data;
    }
    if (Object.keys(kept).length > 0) touch[player] = kept;
  }
  return { values, touch };
}

/** The player's measured range on this keyboard model, or null before it is measured. */
export function playerRange(config: SystemConfig, playerId: string | null, keyboard: KeyboardModel): VelocityRange | null {
  if (playerId === null) return null;
  return config.touch[playerId]?.[keyboard] ?? null;
}

/** `config` with the player's range on a keyboard model set, or taken away with null. */
export function withPlayerRange(config: SystemConfig, playerId: string, keyboard: KeyboardModel, value: VelocityRange | null): SystemConfig {
  const mine = { ...config.touch[playerId] };
  if (value) mine[keyboard] = value;
  else delete mine[keyboard];
  const touch = { ...config.touch };
  if (Object.keys(mine).length > 0) touch[playerId] = mine;
  else delete touch[playerId];
  return { ...config, touch };
}

/** `config` with a tunable's value set, or back to the code's with null. */
export function withValue(config: SystemConfig, id: string, value: number | null): SystemConfig {
  const values = { ...config.values };
  if (value === null) delete values[id];
  else values[id] = value;
  return { ...config, values };
}

/** The `format` of an exported System config file. */
export const SYSTEM_CONFIG_FILE_FORMAT = 'pianor-system-config';

/** The record as a file a person keeps (`pianor-system-config.json`): the stored record with its format, readable by a person. */
export function exportSystemConfig(config: SystemConfig): string {
  return `${JSON.stringify({ format: SYSTEM_CONFIG_FILE_FORMAT, schemaVersion: SYSTEM_CONFIG_SCHEMA_VERSION, values: config.values, touch: config.touch }, null, 2)}\n`;
}

/** Reads an exported file: refused when it is not one, or of a version this game does not read. Never throws. */
export function importSystemConfig(text: string): { ok: true; config: SystemConfig } | { ok: false; error: string } {
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch {
    return { ok: false, error: 'not JSON' };
  }
  const file = value as { format?: unknown; schemaVersion?: unknown } | null;
  if (file?.format !== SYSTEM_CONFIG_FILE_FORMAT) return { ok: false, error: `not a Pianor system config file (format should be "${SYSTEM_CONFIG_FILE_FORMAT}")` };
  if (file.schemaVersion !== SYSTEM_CONFIG_SCHEMA_VERSION) return { ok: false, error: `version ${String(file.schemaVersion)} is not one this game reads` };
  return { ok: true, config: parseSystemConfig(text) };
}

/** One line of what changes from one record to another: a value by tunable id, or a player's touch on a keyboard model. */
export interface ConfigChange {
  what: string;
  from: string;
  to: string;
}

/** What taking `to` in place of `from` changes, for the preview before it is taken (d286). */
export function configChanges(from: SystemConfig, to: SystemConfig): ConfigChange[] {
  const changes: ConfigChange[] = [];
  const show = (v: number | undefined) => (v === undefined ? 'code' : String(v));
  for (const id of [...new Set([...Object.keys(from.values), ...Object.keys(to.values)])].sort()) {
    if (from.values[id] !== to.values[id]) changes.push({ what: id, from: show(from.values[id]), to: show(to.values[id]) });
  }
  const range = (r: { soft: number; loud: number } | undefined) => (r ? `${r.soft} to ${r.loud}` : 'not measured');
  for (const player of [...new Set([...Object.keys(from.touch), ...Object.keys(to.touch)])].sort()) {
    const models = new Set([...Object.keys(from.touch[player] ?? {}), ...Object.keys(to.touch[player] ?? {})]) as Set<keyof PlayerTouch>;
    for (const model of [...models].sort()) {
      const a = range(from.touch[player]?.[model]);
      const b = range(to.touch[player]?.[model]);
      if (a !== b) changes.push({ what: `touch ${player} ${model}`, from: a, to: b });
    }
  }
  return changes;
}
