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

/** The mallet (ft_1_84 rule 10), `size` cells tall, and beside it a dot for every beat of the bar, gold up to `knocked` (null: it is silent). */
export function malletMark(size: number, beats: number, knocked: number | null): SharpIcon {
  const s = (n: number) => n * size;
  return {
    width: s(1.4 + beats * 0.55), height: size,
    parts: [
      line([pt(s(0.12), s(0.92)), pt(s(0.72), s(0.38))], s(0.13), C.umberDark, 'round'),
      line([pt(s(0.5), s(0.14)), pt(s(0.94), s(0.62))], s(0.36), C.umberDark, 'butt'),
      line([pt(s(0.53), s(0.18)), pt(s(0.91), s(0.58))], s(0.26), C.brownLight, 'butt'),
      ...Array.from({ length: beats }, (_, i) => ellipse(s(1.6 + i * 0.55), s(0.6), s(i === knocked ? 0.24 : 0.16), s(i === knocked ? 0.24 : 0.16), {
        fill: knocked !== null && i <= knocked ? C.goldLight : C.dim, stroke: C.umberDark, width: s(0.05),
      })),
    ],
  };
}

/** The shell (ft_1_84 rule 10), `size` cells tall, over the bars it sounds: its cone, its whorls and its mouth. */
export function shellMark(size: number): SharpIcon {
  const s = (n: number) => n * size;
  return {
    width: s(1.2), height: size,
    parts: [
      polygon([pt(s(1.14), s(0.06)), pt(s(0.68), s(0.94)), pt(s(0.1), s(0.42))], C.umberDark),
      polygon([pt(s(1.04), s(0.17)), pt(s(0.67), s(0.84)), pt(s(0.23), s(0.43))], C.buff),
      line([pt(s(0.53), s(0.33)), pt(s(0.8), s(0.61))], s(0.05), C.umberDark),
      line([pt(s(0.78), s(0.25)), pt(s(0.92), s(0.4))], s(0.05), C.umberDark),
      ellipse(s(0.36), s(0.7), s(0.3), s(0.22), { fill: C.umber, stroke: C.umberDark, width: s(0.06) }),
    ],
  };
}

/** The dark a small lamp leaves over a bar, `w` by `h` cells: its staff lines at the heights `lines` are still made out, its notes are not. */
export const darkBar = (w: number, h: number, lines: readonly number[]): SharpIcon => ({
  width: w, height: h,
  parts: [rect(0, 0, w, h, C.umberDeep, 2), ...lines.map((y) => line([pt(0, y), pt(w, y)], 0.5, C.umber, 'butt'))],
});

/** Where the first note stands under the dark: the staff's own arrow of the note awaited, `size` cells across. */
export const startArrow = (size: number): SharpIcon => ({ width: size, height: size, parts: [polygon([pt(size / 2, size * 0.1), pt(size, size * 0.9), pt(0, size * 0.9)], C.blueLight)] });

/** Any key will do, `size` cells tall: a row of white keys, a finger's dot on every one and an arrow down over them. */
export function anyKeyMark(size: number): SharpIcon {
  const keys = 5, w = size * 0.36, top = size * 0.36, middle = (keys * w) / 2;
  return {
    width: keys * w, height: size,
    parts: [
      line([pt(middle, 0), pt(middle, size * 0.16)], size * 0.09, C.blueDark, 'butt'),
      polygon([pt(middle - size * 0.15, size * 0.14), pt(middle + size * 0.15, size * 0.14), pt(middle, size * 0.32)], C.blueDark),
      rect(0, top, keys * w, size - top, C.ink, size * 0.05),
      ...Array.from({ length: keys }, (_, i) => [rect(i * w + size * 0.03, top + size * 0.03, w - size * 0.06, size - top - size * 0.06, C.white, size * 0.03), ellipse((i + 0.5) * w, size * 0.82, size * 0.08, size * 0.08, { fill: C.blueLight })]).flat(),
    ],
  };
}
