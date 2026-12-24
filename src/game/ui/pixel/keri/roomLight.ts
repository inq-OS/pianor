/**
 * How the painted room tells the game its depth and its light (ft_1_66 rule 8), for what moves through it: written by the
 * painter (`roomPicture.ts`), read by `kiur/kiurInRoom.ts`.
 */

/** The room's depth in a byte: steps of `step` metres on the plan (`lookThrough`), 1 the nearest and `far` the open air. */
export const ROOM_DEPTH = { step: 0.06, far: 255 } as const;
/** The parts of the room Kiur's light is told for: squares of `cell` fine pixels, `cols` across, row by row. */
export const KIUR_LIGHT = { cell: 16, cols: 40 } as const;
