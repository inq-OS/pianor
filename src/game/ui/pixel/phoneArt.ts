/**
 * The telephone's ringing look (ft_1_34). The telephone itself is painted into the room's picture, standing on the round
 * table by the bed (`telephone` in `keri/roomSet.ts`); while it rings these marks are laid over it in the game, two looks
 * shown in turn: short arcs of sound on each side of its mouthpiece, near, then further out, as a comic draws a ring.
 * Symbols, no words (d312). Palette indices only.
 */
import { fromAscii, type Bitmap } from './bitmap';
import { C } from './palette';

const LEGEND = { g: C.goldLight, k: C.ink } as const;

/** The near ring: one arc on each side, close to the mouthpiece. */
const NEAR = [
  '.......................',
  '.......................',
  '.....g...........g.....',
  '....gk...........kg....',
  '....gk...........kg....',
  '....gk...........kg....',
  '.....g...........g.....',
  '.......................',
];

/** The far ring: the near arcs again and a bigger one beyond each, the sound going out. */
const FAR = [
  '..g.................g..',
  '.gk..g...........g..kg.',
  '.gk.gk...........kg.kg.',
  'gk..gk...........kg..kg',
  'gk..gk...........kg..kg',
  '.gk.gk...........kg.kg.',
  '.gk..g...........g..kg.',
  '..g.................g..',
];

/** How the marks sit on the telephone's box: their middle over the box's middle, their top this many fine pixels under the box's top. */
export const RING_DROP = 2;

/** The two looks of the ringing telephone, shown in turn: the near arcs, then the far ones. */
export function phoneRinging(): [Bitmap, Bitmap] {
  return [fromAscii(NEAR, LEGEND), fromAscii(FAR, LEGEND)];
}
