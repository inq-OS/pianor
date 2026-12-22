import { C } from '../pixel/palette';
import { line, pt, rect, type SharpIcon } from './shapes';

/**
 * The empty place of a missing note on the staff (ft_1_68 rule 6), `w` by `h` cells: a dashed box. `lit`, filled as well, while its
 * note sounds; `next`, in the play's blue, when it is the one asked now. The application layer (d338). TODO(painter, R2) in ft_1_68.
 */
export function gapSlot(w: number, h: number, look: { readonly next: boolean; readonly lit: boolean }): SharpIcon {
  const ink = look.next ? C.blue : C.umberDark, width = look.next ? 1 : 0.6;
  const side = (from: { x: number; y: number }, to: { x: number; y: number }) => {
    const length = Math.hypot(to.x - from.x, to.y - from.y), dashes = Math.max(2, Math.round(length / DASH));
    const at = (k: number) => pt(from.x + ((to.x - from.x) * k) / (2 * dashes - 1), from.y + ((to.y - from.y) * k) / (2 * dashes - 1));
    return Array.from({ length: dashes }, (_, i) => line([at(2 * i), at(2 * i + 1)], width, ink, 'butt'));
  };
  const corners = [pt(width / 2, width / 2), pt(w - width / 2, width / 2), pt(w - width / 2, h - width / 2), pt(width / 2, h - width / 2)];
  return { width: w, height: h, parts: [...(look.lit ? [rect(0, 0, w, h, C.gold)] : []), ...corners.flatMap((c, i) => side(c, corners[(i + 1) % 4]!))] };
}

/** A dash and the gap after it, in cells. */
const DASH = 5;
