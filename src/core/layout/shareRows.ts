/**
 * Rows that share out a run of `height` layout rows from `top` evenly between `count` of them (the settings' rows on a page
 * of their book, the credits' paragraphs on their card): each row gets `step` rows, and `at(i)` is where the `i`th starts.
 * Laid out from the room there is, never in rows counted for one screen, so a taller main area spaces them out instead of
 * leaving its foot empty.
 */
export function shareRows(top: number, height: number, count: number): { step: number; at: (index: number) => number } {
  const step = Math.max(1, Math.floor(height / Math.max(1, count)));
  return { step, at: (index) => top + index * step };
}
