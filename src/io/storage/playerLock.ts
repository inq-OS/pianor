import type { PlayerLock } from '../../core/progression/repository';

/** The part of the browser's Web Locks API (`navigator.locks`) the player lock uses. */
export interface LockRequester {
  request(name: string, options: { ifAvailable: true }, callback: (lock: unknown) => Promise<void> | void): Promise<unknown>;
}

/**
 * One player in one window at a time, through the Web Locks API: a window holds the lock `pianor-player-<id>` while that player
 * is open in it, and the browser frees it when the window closes. A claim on another player frees the one held before. With
 * no Web Locks (an old browser) every claim is granted, as before.
 */
export function webPlayerLock(locks: LockRequester | undefined = globalThis.navigator?.locks): PlayerLock {
  let held: { id: string; release: () => void } | null = null;
  return {
    async claim(id: string, whileBoth = () => Promise.resolve()): Promise<boolean> {
      if (!locks || held?.id === id) return whileBoth().then(() => true);
      let release = (): void => undefined;
      const holding = new Promise<void>((resolve) => { release = resolve; });
      const granted = await new Promise<boolean>((resolve) => {
        // a page whose origin is opaque (a sandboxed frame) has the API but is refused it: granted, as with no API
        locks.request(`pianor-player-${id}`, { ifAvailable: true }, (lock) => {
          resolve(lock !== null);
          return lock === null ? undefined : holding;
        }).catch(() => resolve(true));
      });
      if (!granted) return false;
      try {
        await whileBoth();
      } catch (error) {
        release();
        throw error;
      }
      held?.release();
      held = { id, release };
      return true;
    },
    async during<T>(id: string, work: () => Promise<T>): Promise<T | null> {
      if (!locks || held?.id === id) return work();
      let ran: Promise<T> | null = null;
      let refused = false;
      await locks.request(`pianor-player-${id}`, { ifAvailable: true }, async (lock) => {
        refused = lock === null;
        if (!refused) await (ran = work()).catch(() => undefined); // its own failure is the caller's, below
      }).catch(() => undefined);
      if (refused) return null;
      return ran ?? work(); // refused the API (an opaque origin): run, as with no API
    },
  };
}
