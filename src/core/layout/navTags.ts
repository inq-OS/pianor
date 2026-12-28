/** Where the small staffs of the piano navigation stand (ft_1_90 rule 5). Pure. */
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

/**
 * Where an end key's sign stands: at the foot of its side (`at`), or as little over it as leaves the things there in sight
 * (a list's pager in the corner). A thing is hidden when the sign covers a third of it; a large one never is.
 */
export function signSpot(at: Rect, area: Rect, things: readonly Rect[]): Rect {
  const hides = (r: Rect): boolean => things.some((t) => overlap(r, t) * 3 > t.w * t.h);
  // no higher than the middle, where the low key's sign would no longer read as a corner's
  for (let y = at.y; y >= area.y + area.h / 2; y--) if (!hides({ ...at, y })) return { ...at, y };
  return at;
}

/** A thing smaller than this, in cells, is a button with a mark in its middle. */
const SMALL = 20;

/**
 * The tail from a tag to its thing: from the tag's edge to a spot well inside the thing, or just inside the edge of a small one, whose mark stays in sight. Null for a tag that stands on its
 * thing there already.
 */
export function tagTail(tag: Rect, thing: Rect): { readonly from: { x: number; y: number }; readonly to: { x: number; y: number } } | null {
  const cx = tag.x + tag.w / 2, cy = tag.y + tag.h / 2;
  const into = (v: number, start: number, size: number): number => {
    const margin = size < SMALL ? Math.min(1.5, size / 2) : size * 0.3;
    return Math.max(start + margin, Math.min(start + size - margin, v));
  };
  const to = { x: into(cx, thing.x, thing.w), y: into(cy, thing.y, thing.h) };
  const dx = to.x - cx, dy = to.y - cy;
  // how far along the way from the tag's middle to the spot its edge lies
  const edge = Math.min(dx === 0 ? Infinity : tag.w / 2 / Math.abs(dx), dy === 0 ? Infinity : tag.h / 2 / Math.abs(dy));
  return edge >= 1 ? null : { from: { x: cx + dx * edge, y: cy + dy * edge }, to };
}
