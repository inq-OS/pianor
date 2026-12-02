/**
 * The manager's page opens only from the errand manager (ft_Y_19.AC1): the game, after the power user's password (d317),
 * marks its own browser tab just before it opens the page, and the new tab starts with a copy of that tab's session
 * storage. A tab opened any other way (a bookmark, a typed address) has no mark and shows only where to open the page from.
 * AX-3 provisional: the mark keeps a student from stumbling on the page; the queue's calls stay on the laptop itself
 * (loopback only) whatever the page shows. TODO(architect, Later) in ft_Y_19.
 */
export const MANAGER_OPEN = 'pianor.manager.open';
/** How long a mark lasts: a long evening of photographing a book. */
export const MANAGER_HOURS = 8;

type Storage = Pick<globalThis.Storage, 'getItem' | 'setItem'>;

/** Marks this tab just before the game opens the page; the copy in the new tab keeps the time. */
export function markManagerOpen(storage: Storage, now: number): void {
  storage.setItem(MANAGER_OPEN, String(now + MANAGER_HOURS * 3600 * 1000));
}

/** Whether this tab was marked by the game and the mark has not run out. */
export function managerOpen(storage: Storage, now: number): boolean {
  const until = Number(storage.getItem(MANAGER_OPEN));
  return Number.isFinite(until) && until > now && until <= now + MANAGER_HOURS * 3600 * 1000;
}
