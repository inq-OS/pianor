import { C } from '../pixel/palette';
import { arc, ellipse, line, polygon, pt, rect, type SharpIcon } from './shapes';

/** How many steps a tool grows (`TOOL_LEVELS`), one ray each. */
const RAYS = 3;

/**
 * The reading lamp (ft_1_84 rule 3), `size` cells tall, the application layer (d338): a ray for each step it has grown, the ones
 * to come faint; dark glass while it is as it was found. TODO(painter) in ft_1_84.
 */
export function lampMark(step: number, size: number): SharpIcon {
  const s = (n: number) => n * size, c = s(0.6), glass = step > 0 ? C.goldLight : C.gold;
  const rays = Array.from({ length: RAYS }, (_, i) => {
    const angle = Math.PI * (1.25 + i * 0.25), at = (r: number) => pt(c + Math.cos(angle) * s(r), s(0.62) + Math.sin(angle) * s(r));
    return line([at(0.42), at(0.6)], s(0.08), i < step ? C.goldLight : C.dim);
  });
  return {
    width: s(1.2), height: size,
    parts: [
      ...rays,
      arc(c, s(0.42), s(0.14), Math.PI, 2 * Math.PI, s(0.06), C.umber),
      polygon([pt(c - s(0.24), s(0.5)), pt(c + s(0.24), s(0.5)), pt(c + s(0.16), s(0.42)), pt(c - s(0.16), s(0.42))], C.umber),
      ellipse(c, s(0.67), s(0.22), s(0.2), { fill: glass, stroke: C.umberDark, width: s(0.04) }),
      ellipse(c, s(0.7), s(0.07), s(0.1), { fill: step > 0 ? C.white : C.goldLight }),
      rect(c - s(0.26), s(0.86), s(0.52), s(0.12), C.umber, s(0.03)),
    ],
  };
}

/** The dark a small lamp leaves over a bar, `w` by `h` cells. */
export const darkBar = (w: number, h: number): SharpIcon => ({ width: w, height: h, parts: [rect(0, 0, w, h, C.night, 2)] });
