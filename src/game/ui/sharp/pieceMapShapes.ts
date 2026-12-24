import { C } from '../pixel/palette';
import { arc, ellipse, line, loop, polygon, pt, type SharpIcon, type SharpPart } from './shapes';

/**
 * The piece map's ink (ft_1_62, the application layer, d338): the colours its sharp words take on the map's paper, whose
 * trail and stages are painted on it (`paint/mapPaper.ts`, the adventure layer). The map carries no sharp marks of its own
 * (the maintainer's call: nothing unnatural on it); where the player stands is painted (`paint/totem.ts`, `paint/brassNote.ts`).
 * The side quests' marks are inked plain until painted (TODO(painter, R2) in ft_1_62).
 */

/** The ink written on the map's paper; `fill` is the paper's own colour, for a thing that must look cut out of it. */
export const PAPER = { fill: C.cream, edge: C.umberDark, ink: C.umberDark, path: C.brown } as const;

/**
 * The First sight quest's mark (ft_1_68 rules 1 and 2): a round seal of `size` cells pressed on the paper, its edge inked dark
 * so it reads as a thing to press and not as a stage, an eye on it. Open: a paper seal, the iris a ring. Won: a gold seal and a
 * blue iris, as the prize on the book card. TODO(painter, R2) in ft_1_62.
 */
export function questEye(size: number, won: boolean): SharpIcon {
  const c = size / 2, eye = size * 0.66, x0 = c - eye / 2, open = eye * 0.32, steps = 12;
  const lid = (sign: number) => Array.from({ length: steps + 1 }, (_, i) => pt(x0 + (i / steps) * eye, c + sign * open * Math.sin((Math.PI * i) / steps)));
  const lens = [...lid(-1), ...lid(1).reverse().slice(1, -1)];
  const r = eye * 0.2;
  const iris = won ? ellipse(c, c, r, r, { fill: C.blue, stroke: C.blueDark, width: 0.5 }) : ellipse(c, c, r, r, { stroke: PAPER.ink, width: 0.7 });
  return { width: size, height: size, parts: [...seal(size, won), loop(lens, 0.8, PAPER.ink), iris] };
}

/** The leaf of a tear-off calendar beside the days a piece was practised (ft_1_62 rule 10), in the map's own ink: two rings, a dark head, rows of days. */
export function dayLeaf(size: number): SharpIcon {
  const w = size - 1, top = size * 0.18, head = size * 0.42, ink = PAPER.ink;
  const dots = [0.62, 0.82].flatMap((y) => [0.28, 0.5, 0.72].map((x) => ellipse(size * x, size * y, 0.65, 0.65, { fill: ink })));
  return {
    width: size, height: size,
    parts: [
      loop([pt(0.5, top), pt(w + 0.5, top), pt(w + 0.5, size - 0.5), pt(0.5, size - 0.5)], 0.9, ink),
      polygon([pt(0.5, top), pt(w + 0.5, top), pt(w + 0.5, head), pt(0.5, head)], ink),
      ...[0.3, 0.7].map((x) => line([pt(size * x, 0.3), pt(size * x, top + 0.6)], 1.1, ink)),
      ...dots,
    ],
  };
}

/** The seal a side quest's mark lies on: paper while open, gold once won. */
function seal(size: number, won: boolean): SharpPart[] {
  const c = size / 2;
  return [ellipse(c, c, c, c, { fill: PAPER.edge }), ellipse(c, c, c - 1.2, c - 1.2, { fill: won ? C.goldLight : PAPER.fill })];
}

/**
 * The Touch quest's mark (ft_1_68 rules 1 and 3): on its seal the portato sign, three notes with a dot under each and a slur
 * under all, as the play-mode cell draws it (three: two heads over dots and a slur read as a face). Open on a paper seal, won
 * on a gold one. TODO(painter, R2) in ft_1_62.
 */
export function questTouch(size: number, won: boolean): SharpIcon {
  const c = size / 2, gap = size * 0.23, head = size * 0.075, y = c + size * 0.03, reach = gap * 1.25, steps = 10;
  const note = (x: number) => [
    ellipse(x, y, head * 1.25, head * 0.95, { fill: PAPER.ink }), line([pt(x + head * 1.05, y), pt(x + head * 1.05, y - size * 0.27)], 0.7, PAPER.ink),
    ellipse(x, y + size * 0.14, size * 0.04, size * 0.04, { fill: PAPER.ink }),
  ];
  const slur = Array.from({ length: steps + 1 }, (_, i) => pt(c - reach + (i / steps) * reach * 2, y + size * 0.21 + size * 0.07 * Math.sin((Math.PI * i) / steps)));
  return { width: size, height: size, parts: [...seal(size, won), ...[-gap, 0, gap].flatMap((dx) => note(c + dx)), line(slur, 0.7, PAPER.ink)] };
}

/**
 * The Ear quest's mark (ft_1_68 rules 1 and 4), "Fox ear" to the student: on its seal a fox's head, its eyes closed to listen, with
 * two sound waves coming in. Open on a paper seal, won on a gold one. TODO(painter, R2) in ft_1_62.
 */
export function questFox(size: number, won: boolean): SharpIcon {
  const c = size / 2, u = size / 16;
  const at = (points: readonly (readonly [number, number])[]) => points.map(([x, y]) => pt(c + x * u, c + y * u));
  const head = at([[-2.2, -5.2], [0.2, -2.2], [2.6, -2.2], [5, -5.2], [5.2, -0.6], [3.4, 2], [1.4, 4.6], [-0.6, 2], [-2.4, -0.6]]);
  const ears = [at([[-1.4, -3.4], [0, -1.6], [-1.6, -0.8]]), at([[4.2, -3.4], [2.8, -1.6], [4.4, -0.8]])];
  const eyes = [at([[-0.5, 0.3], [0.2, 0.7], [0.8, 0.4]]), at([[2, 0.4], [2.6, 0.7], [3.3, 0.3]])];
  const waves = [at([[-3.4, -1.8], [-3.9, -0.4], [-3.4, 1]]), at([[-4.9, -2.6], [-5.7, -0.4], [-4.9, 1.8]])];
  return {
    width: size, height: size,
    parts: [
      ...seal(size, won), polygon(head, C.orange), loop(head, 0.8, PAPER.ink), ...ears.map((ear) => polygon(ear, PAPER.ink)),
      ...eyes.map((eye) => line(eye, 0.6, PAPER.ink)), ...waves.map((wave) => line(wave, 0.7, won ? C.blueDark : PAPER.path)),
    ],
  };
}

/**
 * The Mend quest's mark (ft_1_68 rules 1 and 6): on its seal two staff lines with an empty dashed place between them, and the note
 * that fell off under it; won, the note back in its place. TODO(painter, R2) in ft_1_62.
 */
export function questMend(size: number, won: boolean): SharpIcon {
  const c = size / 2, u = size / 16;
  const at = (x: number, y: number) => pt(c + x * u, c + y * u);
  const lines = [-3.2, 0.2].map((y) => line([at(-5.2, y), at(5.2, y)], 0.5, PAPER.path));
  const note = (x: number, y: number) => [ellipse(c + x * u, c + y * u, 1.9 * u, 1.4 * u, { fill: PAPER.ink }), line([at(x + 1.7, y), at(x + 1.7, y - 4.2)], 0.6, PAPER.ink)];
  const place = Array.from({ length: 6 }, (_, i) => arc(c - 1.4 * u, c - 1.5 * u, 2 * u, (i * Math.PI) / 3, (i * Math.PI) / 3 + 0.6, 0.5 * u, PAPER.ink));
  return { width: size, height: size, parts: [...seal(size, won), ...lines, ...(won ? note(-1, -1.5) : [...place, ...note(2, 4.4)])] };
}
