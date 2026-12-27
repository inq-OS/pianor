import type { CloudShape } from './clouds.ts';

/**
 * The house shapes of Keri's clouds, each drawn going right in its own pixels. A scene picks from them and makes them
 * its own with `grown` (size, and a seed that bends them), so no two clouds of a sky are alike. They are our own shapes, made by the
 * rules the skies of The Curse of Monkey Island (1997) share (`clouds.ts`), never one of its clouds.
 */

/** A broad streamer, forked at its tail, that heaps up into one great roll with two billows on its back. */
const comet: CloudShape = { masses: [
  { parts: [{ through: [[22, 40, 0.4], [60, 36, 4], [104, 39, 7], [150, 46, 6]] }] },
  { melt: 100, parts: [{ egg: [112, 23, 22, 11], tilt: 10 }] },
  { melt: 110, parts: [{ egg: [142, 18, 24, 13], tilt: 4 }] },
  { melt: 190, parts: [
    { through: [[-8, 22, 0.4], [30, 14, 5], [70, 19, 10], [112, 33, 13], [150, 42, 15], [180, 44, 13]] },
    { egg: [190, 31, 46, 28], tilt: -9, curl: { turns: -1, size: 0.72, eye: 0.3 } },
  ] },
] };
/** A crest: a broad streamer that turns back over itself and runs out to a point, with sky in its notch. */
const hook: CloudShape = { masses: [
  { parts: [{ through: [[34, 47, 0.4], [70, 45, 3.5], [112, 44, 5.5], [146, 36, 5]] }] },
  { parts: [{ through: [[-8, 34, 0.4], [34, 25, 5], [80, 30, 10], [122, 32, 12.5], [152, 24, 12], [160, 12, 9], [142, 5, 6], [118, 8, 3], [102, 15, 0.5]] }] },
] };
/** One mass: a great roll owns it, a second and a third open out of it, and all run out in one broad tail. */
const heap: CloudShape = { masses: [
  { parts: [{ egg: [78, 48, 27, 21], tilt: 14 }] },
  { melt: 165, parts: [
    { through: [[0, 100, 0.4], [34, 97, 5], [70, 88, 14], [106, 74, 26], [136, 74, 22]] },
    { egg: [118, 44, 47, 37], tilt: -16, curl: { from: 200, turns: -0.95, size: 0.68, eye: 0.3 } },
  ] },
  { melt: 190, parts: [{ egg: [146, 72, 32, 21], tilt: -14, curl: { from: 215, turns: -0.75, size: 0.6, eye: 0.5 } }] },
  { melt: 175, parts: [
    { through: [[30, 99, 0.5], [66, 95, 6], [94, 88, 9]] },
    { egg: [104, 84, 34, 16], tilt: -8, curl: { from: 190, turns: -0.6, size: 0.75, eye: 0.6 } },
  ] },
] };
/** A low one: a bulge or two behind and one flat roll foremost, over a foot that bends. */
const stack: CloudShape = { masses: [
  { parts: [{ egg: [60, 25, 24, 12], tilt: -4 }] },
  { melt: 100, parts: [{ egg: [92, 12, 33, 18], tilt: -10 }] },
  { parts: [
    { through: [[16, 37, 0.4], [40, 37, 4], [66, 41, 7.5], [104, 36, 7], [126, 31, 8]] },
    { egg: [134, 26, 32, 16], tilt: -10, curl: { turns: -0.8, size: 0.66, eye: 0.4 } },
  ] },
] };
/** Two streaks that slide past each other, each with a point at both ends. */
const ribbon: CloudShape = { masses: [
  { parts: [{ through: [[40, 14, 0.4], [82, 8, 4], [122, 13, 8.5], [160, 23, 6], [206, 21, 0.4]] }] },
  { melt: 270, parts: [{ through: [[0, 27, 0.4], [34, 19, 4], [72, 18, 7], [112, 24, 5], [156, 29, 0.4]] }] },
] };
/** A short fat crest with a billow on its back, its tip drawn out to a point. */
const claw: CloudShape = { masses: [
  { parts: [{ egg: [62, 14, 17, 12], tilt: 20 }] },
  { melt: 340, parts: [{ through: [[0, 32, 0.4], [18, 31, 4], [40, 27, 8.5], [57, 17, 9], [48, 7, 5.5], [32, 7, 2.6], [22, 11, 0.5]] }] },
] };
/** Far off, low over the sea: a flat roll on a thin foot, and a lobe behind it. */
const lens: CloudShape = { masses: [
  { parts: [{ egg: [32, 6, 13, 4], tilt: -3 }] },
  { parts: [
    { through: [[0, 9, 0.4], [22, 9, 2], [50, 8, 3.2], [88, 9, 0.4]] },
    { egg: [54, 6, 17, 4.6], tilt: -4, curl: { turns: -0.5, size: 0.7, eye: 0.7 } },
  ] },
] };
/** Far off: a flat foot with two uneven billows on it, pointed at both ends. */
const pair: CloudShape = { masses: [
  { parts: [{ egg: [46, 5.6, 14, 4], tilt: -3 }] },
  { parts: [
    { through: [[0, 9, 0.4], [28, 8, 2.4], [60, 9, 3], [84, 8.4, 2], [104, 7.4, 0.4]] },
    { egg: [68, 6, 13, 4.6], tilt: -6, curl: { turns: -0.5, size: 0.7, eye: 0.7 } },
  ] },
] };
/** Far off: a streak with a point at each end. */
const streak: CloudShape = { masses: [{ parts: [{ through: [[0, 5, 0.4], [30, 3.6, 2.2], [58, 4, 2.6], [96, 2.4, 0.4]] }] }] };
export const CLOUDS = { comet, hook, heap, stack, ribbon, claw, lens, pair, streak } as const;
