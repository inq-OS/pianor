/** Where the small staffs of the piano navigation stand (ft_1_90 rule 3). Pure. */
import type { Rect } from './rect';

const overlap = (a: Rect, b: Rect): number => Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));

/**
 * A tag of `size` for each of `things`: on the foot of a large one, else under it, over it, beside it or on it, always inside `area`, never over
 * another tag or a box of `taken` while there is room, and off the other things where it can be.
 */
export function placeTags(things: readonly Rect[], size: { readonly w: number; readonly h: number }, area: Rect, taken: readonly Rect[] = []): Rect[] {
  const placed: Rect[] = [];
  const inside = (x: number, y: number): Rect => ({
    x: Math.round(Math.max(area.x, Math.min(area.x + area.w - size.w, x))), y: Math.round(Math.max(area.y, Math.min(area.y + area.h - size.h, y))), ...size,
  });
  for (const [i, thing] of things.entries()) {
    const cx = thing.x + thing.w / 2 - size.w / 2, cy = thing.y + thing.h / 2 - size.h / 2;
    // on the foot of a large thing (a door, a piano), so there is no doubt whose it is
    const large = thing.w >= size.w * 1.2 && thing.h >= size.h * 1.6;
    const near = [...(large ? [inside(cx, thing.y + thing.h - size.h - 1)] : []), inside(cx, thing.y + thing.h + 1), inside(cx, thing.y - size.h - 1), inside(thing.x + thing.w + 1, cy), inside(thing.x - size.w - 1, cy), inside(cx, cy)];
    // with things close together, the nearest free place round it
    const round = [1, 2, 3].flatMap((r) => [[0, r], [0, -r], [r, 0], [-r, 0], [r, r], [-r, r], [r, -r], [-r, -r]].map(([dx, dy]) => inside(cx + dx! * (size.w + 1), cy + dy! * (size.h + 1))));
    const cost = (at: Rect, order: number): number =>
      [...placed, ...taken].reduce((sum, r) => sum + overlap(at, r), 0) * 1000
      + things.reduce((sum, r, j) => sum + (j === i ? 0 : overlap(at, r)), 0)
      + overlap(at, thing) * (large ? 0 : 0.5) + order * 4;
    const best = [...near, ...round].map((at, order) => ({ at, cost: cost(at, order) })).reduce((a, b) => (b.cost < a.cost ? b : a));
    placed.push(best.at);
  }
  return placed;
}
