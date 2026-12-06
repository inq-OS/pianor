import type { KeyValueStore } from '../../core/progression';
import { CAST_DEFAULTS_KEY, parseCastDefaults, serializeCastDefaults, type CastDefaults } from '../../core/admin/castDefaults';

/** The cast's defaults on this device (ft_1_50, d342): the admin's character dashboard reads and saves them, the game plays them. */
export interface CastDefaultsAccess {
  /** The stored defaults; a read that fails, or a damaged record, is none (every character as its content says). */
  read: () => Promise<CastDefaults>;
  /** Keeps `record`; false when the store refused it. */
  save: (record: CastDefaults) => Promise<boolean>;
}

/** The defaults on the device's own store, outside every profile. */
export function createCastDefaults(store: KeyValueStore): CastDefaultsAccess {
  return {
    read: () => store.get(CAST_DEFAULTS_KEY).catch(() => null).then(parseCastDefaults),
    save: (record) => store.set(CAST_DEFAULTS_KEY, serializeCastDefaults(record)).then(() => true).catch(() => false),
  };
}
