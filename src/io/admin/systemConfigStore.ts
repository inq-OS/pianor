/**
 * The System config record on this computer (ft_1_62, d368): read once when a page starts and written by the System config
 * page. Outside every profile (`pianor-admin/`). A read that fails means nothing changed.
 *
 * Every write first keeps the record it replaces as a backup (rule 9): the newest `KEPT_BACKUPS` are kept, so a value set
 * wrong, or an import, can be undone from the page.
 */
import type { KeyValueStore } from '../../core/progression';
import { parseSystemConfig, serializeSystemConfig, SYSTEM_CONFIG_KEY, type SystemConfig } from '../../core/system/systemConfig';
import { applyTunables } from '../../core/system/tunables';

/** Where the earlier records lie, under the time they were replaced, so the keys sort oldest first. */
export const SYSTEM_CONFIG_BACKUP_PREFIX = 'pianor-admin/system-config-backup/';

/** Earlier records kept. */
export const KEPT_BACKUPS = 20;

export interface ConfigBackup {
  key: string;
  /** When it was replaced (ms since 1970). */
  replacedAt: number;
  config: SystemConfig;
}

export interface SystemConfigStore {
  read(): Promise<SystemConfig>;
  /** Writes the record, keeping the one it replaces as a backup when it differs. */
  write(config: SystemConfig): Promise<void>;
  /** The backups, newest first. */
  backups(): Promise<ConfigBackup[]>;
}

export function createSystemConfigStore(store: KeyValueStore, now: () => number = Date.now): SystemConfigStore {
  const backupKeys = async () => (await store.keys(SYSTEM_CONFIG_BACKUP_PREFIX).catch(() => [] as string[])).sort();
  return {
    read: () => store.get(SYSTEM_CONFIG_KEY).catch(() => null).then(parseSystemConfig),
    write: async (config) => {
      const before = await store.get(SYSTEM_CONFIG_KEY).catch(() => null);
      const next = serializeSystemConfig(config);
      if (before !== null && before !== next) {
        const keys = await backupKeys();
        await store.set(`${SYSTEM_CONFIG_BACKUP_PREFIX}${String(Math.floor(now())).padStart(15, '0')}-${keys.length}`, before);
        for (const old of keys.slice(0, Math.max(0, keys.length + 1 - KEPT_BACKUPS))) await store.remove(old);
      }
      await store.set(SYSTEM_CONFIG_KEY, next);
    },
    backups: async () => {
      const out: ConfigBackup[] = [];
      for (const key of (await backupKeys()).reverse()) {
        const raw = await store.get(key).catch(() => null);
        if (raw !== null) out.push({ key, replacedAt: Number(key.slice(SYSTEM_CONFIG_BACKUP_PREFIX.length).split('-')[0]), config: parseSystemConfig(raw) });
      }
      return out;
    },
  };
}

/**
 * Reads the record and writes its values into the game's rules (`applyTunables`): call once when a page starts, before any
 * rule runs. Returns the record, for the players' touch.
 */
export async function loadSystemConfig(store: SystemConfigStore): Promise<SystemConfig> {
  const config = await store.read();
  applyTunables(config.values);
  return config;
}

/** Where the game's own server (dev server, `start:local`) keeps a copy of each saved record on disk (rule 9). */
export const CONFIG_BACKUP_API = '/__pianor/config-backup';

/**
 * Sends the record to the game's own server, which keeps it as a file in `logs/system-config/` in the folder it runs from, so
 * it outlives the browser's storage. Where there is no such server (the release zip) the post fails and is forgotten.
 */
export function postConfigBackup(text: string, send: typeof fetch = fetch): void {
  void send(CONFIG_BACKUP_API, { method: 'POST', body: text }).catch(() => undefined);
}
