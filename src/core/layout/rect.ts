/** A rectangle in art pixels (x, y is the top-left corner). Pure: layout code names its boxes and derives the next one from them. */
export interface Rect {
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
}

export const rectRight = (r: Rect): number => r.x + r.w;
export const rectBottom = (r: Rect): number => r.y + r.h;

/** The same box as a button wants it: centre x and y plus width and height. */
export function rectCentre(r: Rect): { x: number; y: number; width: number; height: number } {
  return { x: r.x + r.w / 2, y: r.y + r.h / 2, width: r.w, height: r.h };
}

/** The smallest box round both. */
export function around(a: Rect, b: Rect): Rect {
  const x = Math.min(a.x, b.x), y = Math.min(a.y, b.y);
  return { x, y, w: Math.max(rectRight(a), rectRight(b)) - x, h: Math.max(rectBottom(a), rectBottom(b)) - y };
}

/** Whether two boxes share a spot; touching edges do not. */
export const overlap = (a: Rect, b: Rect): boolean => a.x < rectRight(b) && b.x < rectRight(a) && a.y < rectBottom(b) && b.y < rectBottom(a);
