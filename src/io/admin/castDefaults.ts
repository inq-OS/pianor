import type { KeyValueStore } from '../../core/progression';
import { CAST_DEFAULTS_KEY, EMPTY_CAST_DEFAULTS, parseCastDefaults, serializeCastDefaults, type CastDefaults } from '../../core/admin/castDefaults';

/** The cast's defaults on this device (ft_1_50, d342): the admin's character dashboard reads and saves them, the game plays them. */
export interface CastDefaultsAccess {
  /** The stored defaults; a read that fails, or a damaged record, is none (every character as its content says). */
  read: () => Promise<CastDefaults>;
  /** Keeps `record`; false when the store refused it. */
  save: (record: CastDefaults) => Promise<boolean>;
  /** The defaults as last read or saved here, for what cannot wait for a read (the scene music's figures, ft_1_82). */
  latest: () => CastDefaults;
}

/** The defaults on the device's own store, outside every profile. */
export function createCastDefaults(store: KeyValueStore): CastDefaultsAccess {
  let latest = EMPTY_CAST_DEFAULTS;
  const keep = (record: CastDefaults): CastDefaults => (latest = record);
  return {
    read: () => store.get(CAST_DEFAULTS_KEY).catch(() => null).then(parseCastDefaults).then(keep),
    save: (record) => store.set(CAST_DEFAULTS_KEY, serializeCastDefaults(record)).then(() => { keep(record); return true; }).catch(() => false),
    latest: () => latest,
  };
}
