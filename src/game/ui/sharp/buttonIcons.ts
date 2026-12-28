import { C } from '../pixel/palette';
import { arc, ellipse, line, loop, polygon, pt, rect, type SharpIcon, type SharpPart } from './shapes';

/**
 * The last of the application's button icons as sharp shapes (d338): the bug, the wrench, the die, the auto-player's and the
 * touch trainer's signs and a few of the piece maker's, each in its pixel icon's box and colours (`toolArt.ts`,
 * `iconArt.ts`). AX-3 provisional: own shapes.
 */
const W = C.white;
const K = C.ink;

const icon = (width: number, height: number, parts: readonly SharpPart[]): SharpIcon => ({ width, height, parts });
const disc = (cx: number, cy: number, r: number, fill: number): SharpPart => ellipse(cx, cy, r, r, { fill });

/** A beetle: body, head and six legs. */
function bug(): SharpIcon {
  const legs = [1, -1].flatMap((side) => [[[1.6, 3.6], [3.4, 2.8], [4.2, 0.6]], [[2, 5], [4.4, 5]], [[1.6, 6.4], [3.2, 7.4], [3.8, 9.4]]]
    .map((leg) => line(leg.map(([x, y]) => pt(5 + side * x!, y!)), 0.9, W)));
  return icon(10, 10, [...legs, disc(5, 2.2, 1.4, W), ellipse(5, 5.6, 2.3, 3.2, { fill: W })]);
}

/** The beetle at the head of a list: the reports kept. */
const bugList = (): SharpIcon => icon(17, 10, [...bug().parts, ...[1, 4.4, 7.8].map((y) => rect(12, y, 5, 1.2, W))]);

/** An eye, open. */
function eye(): SharpIcon {
  return icon(10, 7, [ellipse(5, 3.5, 4.4, 2.9, { stroke: W, width: 1 }), disc(5, 3.5, 1.5, W)]);
}

/** The same crossed out: played from memory. */
const eyeShut = (): SharpIcon => icon(10, 7, [ellipse(5, 3.5, 4.4, 2.9, { stroke: W, width: 1 }), disc(5, 3.5, 1.5, W), line([pt(1.6, 0.5), pt(8.4, 6.5)], 1, W)]);

/** An open spanner, laid slanting, its jaw at the top right. */
function wrench(): SharpIcon {
  return icon(10, 9, [line([pt(1.2, 7.8), pt(6, 3.6)], 2.1, W), arc(7.2, 2.7, 1.8, 0.25, 0.25 + Math.PI * 1.5, 1.8, W)]);
}

/** A play triangle against a bar: on to the next. */
const skip = (): SharpIcon => icon(7, 9, [polygon([pt(0.2, 0.3), pt(5.2, 4.5), pt(0.2, 8.7)], W), rect(5.7, 0.2, 1.2, 8.6, W)]);

/** A child in white clothes, a red and a gold note bubble held up. */
function young(): SharpIcon {
  return icon(10, 9, [
    line([pt(1.7, 5), pt(3.7, 6.3), pt(6.3, 6.3), pt(8.3, 5)], 1, W),
    polygon([pt(3.7, 5.4), pt(6.3, 5.4), pt(7, 8.1), pt(3, 8.1)], W), line([pt(4.1, 8), pt(4.1, 8.5)], 0.9, W), line([pt(5.9, 8), pt(5.9, 8.5)], 0.9, W),
    disc(5, 2.9, 2.8, K), disc(5, 2.9, 2.2, C.brown), ellipse(5, 3.6, 1.75, 1.4, { fill: C.skin }),
    disc(4.3, 3.5, 0.3, K), disc(5.7, 3.5, 0.3, K),
    disc(1.4, 3.6, 1.35, C.red), disc(8.6, 3.6, 1.35, C.gold),
  ]);
}

/** An exclamation mark. */
const alert = (): SharpIcon => icon(5, 9, [polygon([pt(1.1, 0), pt(3.9, 0), pt(3.3, 6), pt(1.7, 6)], W), disc(2.5, 7.8, 1.1, W)]);

/** A metronome with its sound coming off it. */
function clickSound(): SharpIcon {
  return icon(13, 10, [
    polygon([pt(3.6, 0), pt(5.8, 0), pt(9, 10), pt(0, 10)], K),
    polygon([pt(4.2, 1), pt(5.2, 1), pt(6.9, 7), pt(2.1, 7)], C.gold),
    polygon([pt(1.9, 7.8), pt(7.2, 7.8), pt(7.6, 9), pt(1.4, 9)], C.goldDark),
    line([pt(4.6, 6.8), pt(7.6, 1.6)], 0.9, K),
    arc(9.2, 4.8, 2.6, -0.95, 0.95, 0.95, W),
  ]);
}

/** A bow over two notes, a pointer under its end note: pick the note it goes to. */
function pick(height: number, notes: SharpPart[], bow: SharpPart): SharpIcon {
  return icon(11, height, [bow, ...notes, polygon([pt(7, height - 5), pt(10.6, height - 2.2), pt(8.7, height - 2), pt(7.7, height - 0.2)], W)]);
}
const tiePick = (): SharpIcon => pick(8, [ellipse(1.9, 4.6, 1.8, 1.3, { fill: W })], line([pt(2, 2.2), pt(3.6, 0.9), pt(5.5, 0.5), pt(7.4, 0.9), pt(9, 2.2)], 0.9, W));
const slurPick = (): SharpIcon => pick(7, [disc(2, 4, 1.1, W)], line([pt(0.9, 1.9), pt(3, 0.6), pt(5.5, 0.5), pt(8, 0.6), pt(10.1, 1.9)], 0.9, W));

/** Three quarter notes, and under them what `under` draws: how the keys are touched. */
const touched = (height: number, under: readonly SharpPart[]): SharpIcon =>
  icon(12, height, [...[0, 4, 8].flatMap((x) => [line([pt(x + 2.5, 0.1), pt(x + 2.5, 4)], 0.9, W, 'butt'), ellipse(x + 1.6, 4, 1.5, 1, { fill: W })]), ...under]);
const dots = [1.6, 5.6, 9.6].map((x) => disc(x, 6.4, 0.7, W));
const slur = line([pt(0.6, 7.4), pt(2.6, 8.3), pt(6, 8.5), pt(9.4, 8.3), pt(11.4, 7.4)], 0.9, W);

/** A bar filling from the left, a tick across it where to let go. */
function touchFill(): SharpIcon {
  return icon(12, 6, [loop([pt(0.5, 1.5), pt(11.5, 1.5), pt(11.5, 4.5), pt(0.5, 4.5)], 0.9, W), rect(0.5, 1.5, 4.5, 3, W), line([pt(8.5, 0), pt(8.5, 6)], 0.9, W, 'butt')]);
}

/** A die showing five. */
function dice(): SharpIcon {
  return icon(11, 11, [
    rect(0, 0, 11, 11, K, 2), rect(1, 1, 9, 9, W, 1.2),
    ...[[3, 3], [8, 3], [5.5, 5.5], [3, 8], [8, 8]].map(([x, y]) => disc(x!, y!, 1.05, K)),
  ]);
}

/** A hand pressing a key: the game plays. */
function autoplay(): SharpIcon {
  const finger = (x: number, y: number, to: number, width: number, colour: number): SharpPart => line([pt(x, y), pt(x, to)], width, colour);
  const hand = (grow: number, colour: number): SharpPart[] => [
    ...[5, 8, 11].map((x) => finger(x, x === 5 ? 1.7 : 1.5, 5, 1.6 + grow, colour)),
    line([pt(1.8, 4.3), pt(4.6, 6)], 1.6 + grow, colour),
    polygon([pt(3.4 - grow / 2, 4), pt(11.8 + grow / 2, 4), pt(11.8 + grow / 2, 5.6), pt(10.4 + grow / 2, 7.6 + grow / 2), pt(5 - grow / 2, 7.6 + grow / 2), pt(3 - grow / 2, 5.8)], colour),
  ];
  return icon(14, 12, [
    rect(0, 8, 14, 4, K, 0.6),
    ...[1, 4.2, 7.4, 10.6].map((x) => rect(x, 9, 2.4, 2, W)),
    ...hand(1.4, K), ...hand(0, W),
  ]);
}

/** A student in a red cap. */
function asStudent(): SharpIcon {
  return icon(13, 12, [
    ellipse(6.5, 7, 4.5, 4.9, { fill: K }), ellipse(6.5, 7.6, 3.5, 3.4, { fill: C.cream }),
    polygon([pt(1, 5), pt(2.6, 1.9), pt(4.6, 0), pt(8.4, 0), pt(10.4, 1.9), pt(12, 5)], K),
    polygon([pt(2.3, 4), pt(3.4, 2.4), pt(5, 1), pt(8, 1), pt(9.6, 2.4), pt(10.7, 4)], C.red),
    rect(0.6, 4, 11.8, 2.8, K, 1), rect(1.6, 4.9, 9.8, 1, C.red, 0.4),
    disc(5, 8.4, 0.6, K), disc(8, 8.4, 0.6, K),
  ]);
}

/** A person and a plus: who is in the scene. */
function cast(): SharpIcon {
  return icon(13, 11, [
    rect(0, 4.4, 7, 6.6, K, 2.4), disc(3.5, 2.6, 2.6, K), rect(1, 5.4, 5, 4.6, W, 1.6), disc(3.5, 2.6, 1.6, W),
    rect(8, 1, 3, 7, K, 0.4), rect(6.6, 3, 6.4, 3, K, 0.4), rect(9, 2, 1, 5, C.gold), rect(7.6, 4, 4.4, 1, C.gold),
  ]);
}

/** A red square: stop. */
const stop = (): SharpIcon => icon(10, 10, [rect(0, 0, 10, 10, K, 1.4), rect(1, 1, 8, 8, C.red, 0.7)]);

/** Registered in `sharpIcons.ts`: by the name of the pixel icon each replaces (`iconId.ts`). */
export const BUTTON_ICONS: Readonly<Record<string, () => SharpIcon>> = {
  'tool.bug': bug, 'tool.bugList': bugList, 'tool.eye': eye, 'tool.eyeShut': eyeShut, 'tool.wrench': wrench, 'tool.skip': skip, 'tool.young': young, 'tool.alert': alert, 'tool.clickSound': clickSound,
  'tool.tiePick': tiePick, 'tool.slurPick': slurPick,
  'tool.touch': () => touched(9, [...dots, slur]), 'tool.touchStaccato': () => touched(9, dots), 'tool.touchLegato': () => touched(9, [slur]),
  'tool.touchOff': () => touched(5, []), 'tool.touchFill': touchFill,
  'icon.dice': dice, 'icon.autoplay': autoplay, 'icon.asStudent': asStudent, 'icon.cast': cast, 'icon.stop': stop,
};
