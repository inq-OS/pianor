import { C } from '../pixel/palette';
import type { Pt } from '../staff/glyphs';
import { arc, ellipse, line, polygon, pt, rect, type SharpIcon, type SharpPart } from './shapes';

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

/** The steps of a tool in a row from `x`: a full dot for one it has grown, an empty ring for one to come. */
const pips = (step: number, x: number, y: number, size: number): SharpPart[] =>
  Array.from({ length: RAYS }, (_, i) => ellipse(x + i * size * 0.26, y, size * 0.09, size * 0.09, { ...(i < step ? { fill: C.umberDark } : {}), stroke: C.umberDark, width: size * 0.035 }));

/** The keys a chord's name asks for (ft_1_84 rule 13), `size` cells tall: a dot for each, the first `played` full. */
export function chordKeys(size: number, keys: number, played: number): SharpIcon {
  const r = size * 0.36, step = size * 1.05;
  return { width: step * keys, height: size, parts: Array.from({ length: keys }, (_, i) => ellipse(step * (i + 0.5), size / 2, r, r, { ...(i < played ? { fill: C.blueDark } : {}), stroke: C.blueDark, width: size * 0.14 })) };
}

/** The rope (ft_1_84 rule 12), `size` cells tall: a coil with its end hanging out, and how far it has grown. */
export function ropeMark(size: number, step: number): SharpIcon {
  const s = (n: number) => n * size, coil = (r: number) => ellipse(s(0.5), s(0.46), s(r), s(r * 0.86), { stroke: C.umberDark, width: s(0.15) });
  const strand = (r: number) => ellipse(s(0.5), s(0.46), s(r), s(r * 0.86), { stroke: C.buff, width: s(0.08) });
  return {
    width: s(1.8), height: size,
    parts: [
      line([pt(s(0.5), s(0.84)), pt(s(0.8), s(0.9)), pt(s(1.02), s(0.76))], s(0.15), C.umberDark), line([pt(s(0.5), s(0.84)), pt(s(0.8), s(0.9)), pt(s(1.02), s(0.76))], s(0.08), C.buff),
      coil(0.4), strand(0.4), coil(0.2), strand(0.2),
      ...pips(step, s(1.16), s(0.46), size),
    ],
  };
}

/** The signal flags (ft_1_84 rule 13), `size` cells tall: three on one line, and how far they have grown. */
export function flagsMark(size: number, step: number): SharpIcon {
  const s = (n: number) => n * size, flag = (x: number, one: number, two: number): SharpPart[] => [
    rect(s(x), s(0.2), s(0.4), s(0.5), C.umberDark), rect(s(x + 0.04), s(0.24), s(0.32), s(0.21), one), rect(s(x + 0.04), s(0.45), s(0.32), s(0.21), two),
  ];
  return {
    width: s(2.3), height: size,
    parts: [line([pt(0, s(0.16)), pt(s(1.46), s(0.16))], s(0.06), C.umberDark), ...flag(0.04, C.red, C.white), ...flag(0.52, C.blueLight, C.goldLight), ...flag(1, C.white, C.blueDark), ...pips(step, s(1.6), s(0.46), size)],
  };
}

/** The tune book (ft_1_84 rule 14), `size` cells tall, open, and beside it a stroke for every line of the piece: full for one played, blue for the one being played, empty for one to come, the ribbon at the one the next try begins with. */
export function tuneBookMark(size: number, { lines, at, bookmark }: { readonly lines: readonly unknown[]; readonly at: number; readonly bookmark: number }): SharpIcon {
  const s = (n: number) => n * size, page = (x: number) => rect(s(x), s(0.2), s(0.48), s(0.56), C.white, s(0.03)), place = (i: number) => 1.34 + i * 0.5;
  return {
    width: s(place(lines.length)), height: size,
    parts: [
      rect(0, s(0.14), s(1.14), s(0.7), C.umberDark, s(0.05)), page(0.07), page(0.59),
      ...[0.34, 0.46, 0.58].flatMap((y) => [0.12, 0.64].map((x) => line([pt(s(x), s(y)), pt(s(x + 0.38), s(y))], s(0.03), C.dim, 'butt'))),
      ellipse(s(0.24), s(0.5), s(0.06), s(0.05), { fill: C.umberDark }), ellipse(s(0.4), s(0.4), s(0.06), s(0.05), { fill: C.umberDark }),
      ...lines.flatMap((_, i) => [
        rect(s(place(i)), s(0.4), s(0.4), s(0.2), i === at ? C.blueDark : C.umberDark, s(0.04)),
        ...(i <= at ? [] : [rect(s(place(i) + 0.04), s(0.44), s(0.32), s(0.12), C.buffLight)]),
      ]),
      ...(bookmark > 0 ? [polygon([pt(s(place(bookmark)), 0), pt(s(place(bookmark) + 0.18), 0), pt(s(place(bookmark) + 0.18), s(0.36)), pt(s(place(bookmark) + 0.09), s(0.26)), pt(s(place(bookmark)), s(0.36))], C.red)] : []),
    ],
  };
}

/** The tune book's ribbon where the next try begins, `size` cells tall. */
export const bookmarkRibbon = (size: number): SharpIcon => ({
  width: size * 0.5, height: size,
  parts: [polygon([pt(0, 0), pt(size * 0.5, 0), pt(size * 0.5, size), pt(size * 0.25, size * 0.74), pt(0, size)], C.red)],
});

/** How many straight pieces a hanging rope is drawn in. */
const BENDS = 10;

/** The rope from one note's head to another's, `space` the staff's space, all in cells: beside two on one beat, hanging under two played in turn. `x` and `y` are where the picture lies. */
export function ropeTie(from: Pt, to: Pt, space: number): { x: number; y: number; icon: SharpIcon } {
  const together = Math.abs(to.x - from.x) < 2 * space, sag = together ? 0 : 1.2 * space;
  const off = together ? pt(-1.5 * space, 0) : pt(0, 0.9 * space), a = pt(together ? Math.min(from.x, to.x) + off.x : from.x, from.y + off.y), b = pt(together ? a.x : to.x, to.y + off.y);
  const points = Array.from({ length: BENDS + 1 }, (_, i) => {
    const u = i / BENDS;
    return pt(a.x + (b.x - a.x) * u, a.y + (b.y - a.y) * u + 4 * sag * u * (1 - u));
  });
  const edge = space * 0.4, x = Math.min(...points.map((p) => p.x)) - edge, y = Math.min(...points.map((p) => p.y)) - edge;
  const own = points.map((p) => pt(p.x - x, p.y - y)), knot = (p: Pt) => ellipse(p.x, p.y, space * 0.26, space * 0.26, { fill: C.buff, stroke: C.umberDark, width: space * 0.1 });
  const twist = (p: Pt, q: Pt) => [0.25, 0.75].map((u) => {
    const at = pt(p.x + (q.x - p.x) * u, p.y + (q.y - p.y) * u), length = Math.hypot(q.x - p.x, q.y - p.y) || 1, ux = (q.x - p.x) / length, uy = (q.y - p.y) / length, along = space * 0.1, across = space * 0.14;
    return line([pt(at.x - ux * along - uy * across, at.y - uy * along + ux * across), pt(at.x + ux * along + uy * across, at.y + uy * along - ux * across)], space * 0.07, C.umberDark, 'butt');
  });
  return {
    x, y,
    icon: {
      width: Math.max(...own.map((p) => p.x)) + edge, height: Math.max(...own.map((p) => p.y)) + edge,
      // the strands' twist tells it from a slur
      parts: [line(own, space * 0.4, C.umberDark), line(own, space * 0.24, C.buff), ...own.slice(1).flatMap((p, i) => twist(own[i]!, p)), knot(own[0]!), knot(own.at(-1)!)],
    },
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
