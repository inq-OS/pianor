import type { KeyValueStore } from '../../core/progression';

/**
 * Whether the game's own server keeps its disk copies (the play logs, the System config record): the lost-save sign must not
 * cry wolf where there never was such a server (the release zip, a preview), so a failed disk copy raises it only once one
 * has been written on this computer before. What it saw is kept in the store, so it holds across restarts.
 */
export const DISK_COPY_SEEN_KEY = 'pianor-admin/disk-copy-seen';

/** The answer of a disk copy for `what` (`disk:playlog`, `disk:config`) goes to the sign, or is ignored while none was ever kept. */
export function diskCopyWatch(store: KeyValueStore, sign: { record(what: string, saved: boolean, failedKey: 'settings.diskFailed'): void }): (what: string, written: boolean) => Promise<void> {
  let seen: boolean | null = null;
  return async (what, written) => {
    seen ??= (await store.get(DISK_COPY_SEEN_KEY).catch(() => null)) !== null;
    if (written && !seen) {
      seen = true;
      await store.set(DISK_COPY_SEEN_KEY, '1').catch(() => undefined);
    }
    if (written || seen) sign.record(what, written, 'settings.diskFailed');
  };
}
