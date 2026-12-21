import type { SpotStage } from '../../../core/learn/spots';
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

/** The ink of the count beside each stage's pin (ft_1_67 rule 10): the dark of its pin's head (`paint/pushpin.ts`). */
export const PIN_INK: Readonly<Record<SpotStage, number>> = { notes: C.redDark, pulse: C.blueDark, tempo: C.orangeDark };

/**
 * The First sight quest's mark (ft_1_68 rules 1 and 2): a round seal of `size` cells pressed on the paper, its edge inked dark
 * so it reads as a thing to press and not as a stage, an eye on it. Open: a paper seal, the iris a ring. Won: a gold seal and a
 * blue iris, as the prize on the book card. TODO(painter, R2) in ft_1_68.
 */
export function questEye(size: number, won: boolean): SharpIcon {
  const c = size / 2, eye = size * 0.66, x0 = c - eye / 2, open = eye * 0.32, steps = 12;
  const lid = (sign: number) => Array.from({ length: steps + 1 }, (_, i) => pt(x0 + (i / steps) * eye, c + sign * open * Math.sin((Math.PI * i) / steps)));
  const lens = [...lid(-1), ...lid(1).reverse().slice(1, -1)];
  const r = eye * 0.2;
  const seal = [ellipse(c, c, c, c, { fill: PAPER.edge }), ellipse(c, c, c - 1.2, c - 1.2, { fill: won ? C.goldLight : PAPER.fill })];
  const iris = won ? ellipse(c, c, r, r, { fill: C.blue, stroke: C.blueDark, width: 0.5 }) : ellipse(c, c, r, r, { stroke: PAPER.ink, width: 0.7 });
  return { width: size, height: size, parts: [...seal, loop(lens, 0.8, PAPER.ink), iris] };
}
