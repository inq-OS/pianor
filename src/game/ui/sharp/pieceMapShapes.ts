import { C } from '../pixel/palette';
import { ellipse, line, loop, polygon, pt, type SharpIcon } from './shapes';

/**
 * The piece map's ink (ft_1_62, the application layer, d338): the colours its sharp words take on the map's paper, whose
 * trail and stages are painted on it (`paint/mapPaper.ts`, the adventure layer). The map carries no sharp marks of its own
 * (the maintainer's call: nothing unnatural on it); where the player stands is painted (`paint/totem.ts`, `paint/brassNote.ts`).
 * So are the side quests' counters and trinkets (`paint/mapThings.ts`).
 */

/** The ink written on the map's paper; `fill` is the paper's own colour, for a thing that must look cut out of it. */
export const PAPER = { fill: C.cream, edge: C.umberDark, ink: C.umberDark, path: C.brown } as const;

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
