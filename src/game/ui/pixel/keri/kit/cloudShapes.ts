import type { CloudShape } from './clouds.ts';

/**
 * The house shapes of Keri's clouds, each drawn going right in its own pixels. A scene picks from them and makes them
 * its own with `grown` (size, and a seed that bends them), so no two clouds of a sky are alike. They are our own shapes, made by the
 * rules the skies of The Curse of Monkey Island (1997) share (`clouds.ts`), never one of its clouds.
 */

/** A long streamer that swells, pinches and swells again into one great head with a wide curl. */
const comet: CloudShape = { masses: [{ parts: [
  { through: [[-8, 16, 0.4], [30, 8, 4.5], [70, 10, 7.5], [112, 24, 6.5], [150, 37, 12], [180, 41, 13]] },
  { egg: [190, 30, 46, 27], tilt: -9, curl: { turns: -1, size: 0.72, eye: 0.3 } },
] }] };
/** A thin streamer that waves once and turns back over itself, with sky in its notch. */
const hook: CloudShape = { masses: [{ parts: [
  { through: [[-8, 35, 0.4], [34, 26, 3.5], [80, 31, 7], [120, 34, 8.5], [150, 28, 8.5], [166, 17, 7], [152, 8, 7], [134, 10, 7]] },
  { egg: [128, 11, 23, 10], tilt: -6 },
] }] };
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
/** A ribbon that swells in the middle and ends in a fat round of its own. */
const ribbon: CloudShape = { masses: [{ parts: [
  { through: [[13, 31, 0.4], [41, 21, 3.4], [72, 17, 7.5], [104, 25, 4], [140, 30, 4.5], [162, 27, 6]] },
  { egg: [169, 19, 25, 17], tilt: -12, curl: { turns: -0.55, size: 0.8, eye: 0.7 } },
] }] };
/** A short fat comma, open at its notch. */
const claw: CloudShape = { masses: [{ parts: [
  { through: [[0, 30, 0.4], [18, 30, 3.5], [40, 27, 7.5], [58, 18, 8.5], [52, 9, 7.5], [40, 9, 7]] },
  { egg: [40, 11, 15, 8.5], tilt: -8 },
] }] };
/** Far off, low over the sea: a flat roll on a thin foot, and a lobe behind it. */
const lens: CloudShape = { masses: [
  { parts: [{ egg: [32, 6, 13, 4], tilt: -3 }] },
  { parts: [
    { through: [[0, 9, 0.4], [22, 9, 2], [50, 8, 3.2], [88, 9, 0.4]] },
    { egg: [54, 6, 17, 4.6], tilt: -4, curl: { turns: -0.5, size: 0.7, eye: 0.7 } },
  ] },
] };
/** Far off: a flat streamer that rolls up at its end. */
const pair: CloudShape = { masses: [{ parts: [
  { through: [[0, 8, 0.4], [28, 7, 2.4], [56, 9, 3], [78, 8, 3]] },
  { egg: [78, 6, 13, 4.8], tilt: -6, curl: { turns: -0.5, size: 0.7, eye: 0.7 } },
] }] };
/** Far off: a streak with a point at each end. */
const streak: CloudShape = { masses: [{ parts: [{ through: [[0, 5, 0.4], [30, 3.6, 2.2], [58, 4, 2.6], [96, 2.4, 0.4]] }] }] };
export const CLOUDS = { comet, hook, heap, stack, ribbon, claw, lens, pair, streak } as const;
