import { C } from '../pixel/palette';
import { ellipse, loop, pt, type SharpIcon } from './shapes';

/**
 * The piece map's ink (ft_1_62, the application layer, d338): the colours its sharp words take on the map's paper, whose
 * trail and stages are painted on it (`paint/mapPaper.ts`, the adventure layer). The map carries no sharp marks of its own
 * (the maintainer's call: nothing unnatural on it); where the player stands is painted (`paint/totem.ts`, `paint/brassNote.ts`).
 * The side quests' marks are inked plain until painted (TODO(painter, R2) in ft_1_68).
 */

/** The ink written on the map's paper; `fill` is the paper's own colour, for a thing that must look cut out of it. */
export const PAPER = { fill: C.cream, edge: C.umberDark, ink: C.umberDark, path: C.brown } as const;

/**
 * The First sight quest's mark (ft_1_68 rules 1 and 2): an eye of `size` cells, its lids a lens inked on the paper, its iris a
 * ring until the quest is won, then filled. TODO(painter, R2) in ft_1_68.
 */
export function questEye(size: number, won: boolean): SharpIcon {
  const c = size / 2, open = size * 0.32, steps = 12;
  const lid = (sign: number) => Array.from({ length: steps + 1 }, (_, i) => pt((i / steps) * size, c + sign * open * Math.sin((Math.PI * i) / steps)));
  const lens = [...lid(-1), ...lid(1).reverse().slice(1, -1)];
  const r = size * 0.2;
  return { width: size, height: size, parts: [loop(lens, 0.8, PAPER.ink), ellipse(c, c, r, r, won ? { fill: PAPER.ink } : { stroke: PAPER.ink, width: 0.7 })] };
}
