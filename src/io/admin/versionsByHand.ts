import type { KeyValueStore } from '../../core/progression';
import { NO_VERSIONS_BY_HAND, VERSIONS_BY_HAND_KEY, parseVersionsByHand, serializeVersionsByHand, type VersionsByHand } from '../../core/piece/versionsByHand';

/** The device's record of versions joined and separated by hand (ft_1_80 rule 8). */
export interface VersionsRecord {
  now: () => VersionsByHand;
  /** Keeps a changed record; when it cannot be saved the old one stands and the promise fails. */
  keep: (next: VersionsByHand) => Promise<void>;
}

/** Reads the record once; a read that fails leaves the versions to the titles. */
export async function createVersionsRecord(store: KeyValueStore): Promise<VersionsRecord> {
  let record = await store.get(VERSIONS_BY_HAND_KEY).then(parseVersionsByHand).catch(() => NO_VERSIONS_BY_HAND);
  return {
    now: () => record,
    keep: async (next) => {
      await store.set(VERSIONS_BY_HAND_KEY, serializeVersionsByHand(next));
      record = next;
    },
  };
}
