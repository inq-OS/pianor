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
