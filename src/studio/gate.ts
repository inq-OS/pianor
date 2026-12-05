/**
 * The studio opens only through the teacher's gate (ft_1_43 rule 2, AC1): the game, after the teacher's password, marks its
 * own browser tab just before it opens the studio, and the new tab starts with a copy of that tab's session storage (as the
 * manager's page, ft_Y_19). The mark lasts 30 minutes and every edit in the studio renews it; a tab opened any other way, or
 * one left alone past its window, shows only where to open the studio from.
 * `AX-3 provisional:` a child lock like the teacher's password itself (d140), not security. TODO(R3) in ft_1_43.
 */
export const STUDIO_OPEN = 'pianor.studio.open';
/** The teacher's gate's window (ft_1_43 rule 2). */
export const STUDIO_MINUTES = 30;

type Storage = Pick<globalThis.Storage, 'getItem' | 'setItem'>;

/** Marks this tab for the next 30 minutes: by the game just before it opens the studio, and by the studio on every edit. */
export function markStudioOpen(storage: Storage, now: number): void {
  storage.setItem(STUDIO_OPEN, String(now + STUDIO_MINUTES * 60 * 1000));
}

/** Whether this tab was marked and its window has not run out (a mark further ahead than one window is refused). */
export function studioOpen(storage: Storage, now: number): boolean {
  const until = Number(storage.getItem(STUDIO_OPEN));
  return Number.isFinite(until) && until > now && until <= now + STUDIO_MINUTES * 60 * 1000;
}
