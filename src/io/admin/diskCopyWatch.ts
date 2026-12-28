import type { KeyValueStore } from '../../core/progression';

/**
 * Whether the game's own server keeps its disk copies (the play logs, the System config record): the lost-save sign must not
 * cry wolf where there never was such a server (the release zip, a preview), so a failed disk copy raises it only once one
 * has been written on this computer before. What it saw is kept in the store, so it holds across restarts.
 */
export const DISK_COPY_SEEN_KEY = 'pianor-admin/disk-copy-seen';

/** Since when the game's disk copies fail (ISO time), for the System config page; no value while they are written. */
export const DISK_COPY_FAILED_KEY = 'pianor-admin/disk-copy-failed';

/** The answer of a disk copy for `what` (`disk:playlog`, `disk:config`) goes to the sign, or is ignored while none was ever kept. */
export function diskCopyWatch(store: KeyValueStore, sign: { record(what: string, saved: boolean, failedKey: 'settings.diskFailed'): void }, now: () => string = () => new Date().toISOString()): (what: string, written: boolean) => Promise<void> {
  let seen: boolean | null = null;
  const failed = new Set<string>();
  return async (what, written) => {
    seen ??= (await store.get(DISK_COPY_SEEN_KEY).catch(() => null)) !== null;
    if (written && !seen) {
      seen = true;
      await store.set(DISK_COPY_SEEN_KEY, '1').catch(() => undefined);
    }
    if (written || seen) {
      if (written) failed.delete(what);
      else failed.add(what);
      if (failed.size === 0) await store.remove(DISK_COPY_FAILED_KEY).catch(() => undefined);
      else if ((await store.get(DISK_COPY_FAILED_KEY).catch(() => null)) === null) await store.set(DISK_COPY_FAILED_KEY, now()).catch(() => undefined);
    }
    if (written || seen) sign.record(what, written, 'settings.diskFailed');
  };
}
