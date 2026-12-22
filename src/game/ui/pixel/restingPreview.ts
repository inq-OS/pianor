/** How long the pointer rests on a choice of the bubble before its preview shows (ft_1_20). AX-3 provisional: the time. */
export const PREVIEW_REST_MS = 120;

/**
 * `preview` shown only once the pointer has rested on its choice for `PREVIEW_REST_MS`, so crossing the outer ring does not
 * flash the choices on the way; leaving takes it away at once. `later` runs a call after so many ms and returns its cancel.
 */
export function restingPreview(preview: (on: boolean) => void, later: (ms: number, call: () => void) => () => void): (on: boolean) => void {
  let cancel: (() => void) | null = null;
  let shown = false;
  return (on) => {
    cancel?.();
    cancel = null;
    if (on && !shown) {
      cancel = later(PREVIEW_REST_MS, () => {
        cancel = null;
        shown = true;
        preview(true);
      });
    } else if (!on && shown) {
      shown = false;
      preview(false);
    }
  };
}

/**
 * One preview for a choice that shows while the pointer is over it (`over`) or just beside it, where a press takes it too
 * (`near`). Between the two the pointer leaves one before it is on the other, in either order, so it goes only when it is
 * still on neither a moment later.
 */
export function overOrNear(preview: (on: boolean) => void, later: (ms: number, call: () => void) => () => void): { over: (on: boolean) => void; near: (on: boolean) => void } {
  const on = { over: false, near: false };
  let cancel: (() => void) | null = null;
  const set = (key: 'over' | 'near') => (value: boolean) => {
    const before = on.over || on.near;
    on[key] = value;
    const now = on.over || on.near;
    if (now) {
      cancel?.();
      cancel = null;
    }
    if (now && !before) preview(true);
    if (!now && before) cancel = later(0, () => { cancel = null; preview(false); });
  };
  return { over: set('over'), near: set('near') };
}
