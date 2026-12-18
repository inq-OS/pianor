import { C } from '../pixel/palette';

/**
 * The piece map's ink (ft_1_62, the application layer, d338): the colours its sharp words take on the map's paper, whose
 * trail and stages are painted on it (`paint/mapPaper.ts`, the adventure layer). The map carries no sharp marks of its own
 * (the maintainer's call: nothing unnatural on it); where the player stands is painted (`paint/totem.ts`, `paint/brassNote.ts`).
 */

/** The ink written on the map's paper; `fill` is the paper's own colour, for a thing that must look cut out of it. */
export const PAPER = { fill: C.cream, edge: C.umberDark, ink: C.umberDark, path: C.brown } as const;
