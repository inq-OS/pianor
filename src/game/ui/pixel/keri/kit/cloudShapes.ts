import type { CloudShape } from './clouds.ts';

/**
 * The house shapes of Keri's clouds, each drawn going right in its own pixels. A scene picks from them and makes them
 * its own with `grown` (size, and a seed that bends them), so no two clouds of a sky are alike. They are our own shapes, made by the rules
 * the skies of The Curse of Monkey Island (1997) share (`clouds.ts`), never one of its clouds.
 */
/** A tall heap: one great roll that owns it, two behind and one before, all run out in one tail. */
const heap: CloudShape = { seed: 5, strokes: [
  { through: [[24, 104, 6], [40, 80, 17], [50, 60, 20]], hook: { size: 16, turn: 0.52, fat: 20, tip: 15, wind: 0.2, squash: 0.86 } },
  { through: [[100, 80, 20], [128, 60, 21]], hook: { size: 14, turn: 0.46, fat: 20, tip: 16, wind: 0.2, squash: 0.8 } },
  { through: [[-46, 112, 0.6], [-8, 110, 4], [32, 102, 11], [70, 86, 24], [96, 62, 32]], hook: { size: 27, turn: 0.86, fat: 32, tip: 17, wind: 0.5, squash: 0.92, lean: 0.12 } },
  { through: [[22, 112, 2], [62, 106, 11], [98, 98, 18], [116, 92, 18]], hook: { size: 15, turn: 0.64, fat: 18, tip: 12, wind: 0.3, squash: 0.74, lean: 0.2 } },
] };
/** A low bank of rolls that grow out of one back, the last one foremost. */
const bank: CloudShape = { seed: 7, strokes: [
  { through: [[8, 58, 3], [34, 46, 12], [48, 38, 14]], hook: { size: 13, turn: 0.6, fat: 15, tip: 10, wind: 0.3, squash: 0.74, lean: 0.2 } },
  { through: [[-14, 64, 0.6], [30, 60, 6], [70, 50, 15], [92, 42, 19]], hook: { size: 17, turn: 0.8, fat: 19, tip: 11, wind: 0.45, squash: 0.74, lean: 0.2 } },
  { through: [[30, 66, 1.5], [76, 63, 8], [112, 59, 11]], hook: { size: 10, turn: 0.55, fat: 11, tip: 8, wind: 0.2, squash: 0.64, lean: 0.2 } },
] };
/** A thin start, a pinched waist and one great head. */
const bighead: CloudShape = { strokes: [{ through: [[0, 0, 0.5], [30, -8, 5], [58, -6, 9], [92, 4, 5], [130, 16, 10], [162, 20, 20]], hook: { size: 23, turn: 0.82, fat: 23, tip: 13, wind: 0.5, squash: 0.7, lean: 0.25 } }] };
/** A long streamer that waves once and ends in a flattened open crook. */
const crook: CloudShape = { strokes: [{ through: [[0, 2, 0.5], [36, 8, 4], [80, 6, 8], [120, -3, 8]], hook: { size: 14, turn: 0.5, fat: 9, tip: 8, wind: 0.1, squash: 0.52, lean: 0.4 } }] };
/** A long ribbon with a small roll on its back. */
const ribbon: CloudShape = { seed: 4, strokes: [
  { through: [[50, 12, 4], [84, 5, 11]], hook: { size: 9, turn: 0.52, fat: 11, tip: 8, wind: 0.2, squash: 0.62 } },
  { through: [[0, 14, 0.5], [40, 16, 6], [90, 12, 11], [140, 0, 7], [178, 1, 13]], hook: { size: 17, turn: 0.74, fat: 15, tip: 10, wind: 0.4, squash: 0.66, lean: 0.2 } },
] };
/** A short fat curl on its own. */
const comma: CloudShape = { seed: 6, strokes: [{ through: [[0, 14, 0.5], [16, 14, 5], [34, 8, 11]], hook: { size: 11, turn: 0.78, fat: 12, tip: 8, wind: 0.4, squash: 0.74, lean: 0.2 } }] };
/** Far off, low over the sea: a flat one with only a notch. */
const lens: CloudShape = { strokes: [{ through: [[0, 0, 0.5], [22, -1, 3.4], [46, 0, 5], [58, 1, 4.5]], hook: { size: 5, turn: 0.5, fat: 4.6, tip: 3.8, squash: 0.5 } }] };
/** Far off: a flat one lying on another. */
const pair: CloudShape = { seed: 2, strokes: [{ through: [[10, -2, 1], [28, -4, 4], [46, -2, 1]] }, { through: [[0, 1, 0.5], [34, 0, 3.8], [68, 1, 0.5]] }] };
/** Far off: a flat one with a fold along its back. */
const streak: CloudShape = { strokes: [{ through: [[30, -2, 0.8], [52, -3, 2.6], [70, -1, 0.8]] }, { through: [[0, 2, 0.5], [26, 1, 2.8], [56, 1, 3.2], [88, 0, 0.5]] }] };
export const CLOUDS = { heap, bank, bighead, crook, ribbon, comma, lens, pair, streak } as const;
