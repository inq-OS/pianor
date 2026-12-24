import type { SongPicture } from '../../../core/young/songs';
import { C } from '../pixel/palette';
import { arc, ellipse, line, polygon, pt, rect, type SharpIcon, type SharpPart } from '../sharp/shapes';

/**
 * The pictures on the cards of the shelf of songs (ft_1_61 rule 13): what the song is about, for a child who does not read
 * its name. Flat sharp shapes of the application layer (d338), one set: each on a rounded tile of its own colour in a box of
 * 40 by 40, one ink line round every thing, light from the upper left and one shade at the lower right.
 */
const S = 40;
const K = C.ink;
const INK = 1.3;
type XY = readonly [number, number];
const pts = (points: readonly XY[]) => points.map(([x, y]) => pt(x, y));
/** A picture of the set: its things on a tile of `sky`. */
const card = (sky: number, ...parts: SharpPart[]): SharpIcon => ({ width: S, height: S, parts: [rect(1, 1, 38, 38, sky, 4), ...parts] });
const disc = (cx: number, cy: number, r: number, fill: number): SharpPart => ellipse(cx, cy, r, r, { fill, stroke: K, width: INK });
const stroke = (points: readonly XY[], width: number, colour: number, cap?: 'round' | 'butt'): SharpPart => line(pts(points), width, colour, cap);
const fill = (points: readonly XY[], colour: number): SharpPart => polygon(pts(points), colour);
/** A thing in its ink line, with what lies on it (`inside`: its shade, its trim) under the line. */
const thing = (points: readonly XY[], colour: number, ...inside: SharpPart[]): SharpPart[] => [fill(points, colour), ...inside, { kind: 'line', points: pts(points), width: INK, stroke: K, closed: true }];
/** Points along an ellipse from angle `from` to `to` (radians, clockwise from three o'clock). */
const bow = (cx: number, cy: number, rx: number, ry: number, from: number, to: number, n = 24): XY[] =>
  Array.from({ length: n + 1 }, (_, i): XY => { const a = from + ((to - from) * i) / n; return [cx + rx * Math.cos(a), cy + ry * Math.sin(a)]; });
/** A small four-pointed star. */
const twinkle = (x: number, y: number, s: number): SharpPart => {
  const w = s * 0.28;
  return fill([[x, y - s], [x + w, y - w], [x + s, y], [x + w, y + w], [x, y + s], [x - w, y + w], [x - s, y], [x - w, y - w]], C.white);
};
/** Round lumps grown together (a cloud, wool): one ink line round them all, their shade, their light up and to the left. */
const lumps = (parts: readonly (readonly [number, number, number])[], light: number, shade: number): SharpPart[] => [
  ...parts.map(([x, y, r]) => ellipse(x, y, r + INK, r + INK, { fill: K })), ...parts.map(([x, y, r]) => ellipse(x, y, r, r, { fill: shade })),
  ...parts.map(([x, y, r]) => ellipse(x - 0.6, y - 1.1, r - 1.1, r - 1.1, { fill: light })),
];

const drop = (x: number, y: number): SharpPart[] => [...thing([[x, y - 4.4], ...bow(x, y, 2.4, 2.4, -0.35, Math.PI + 0.35, 14)], C.blue), ellipse(x - 0.8, y + 0.4, 0.6, 0.8, { fill: C.white })];
const rain = card(C.blueLight, ...lumps([[12, 16.5, 5.6], [19.5, 12.5, 7.4], [28.3, 16, 6.2], [20.5, 18, 5.4]], C.white, C.silver), ...drop(11.5, 30), ...drop(20.3, 34), ...drop(29, 30));

const bun = card(C.goldLight,
  ellipse(20, 32, 17.5, 4.4, { fill: C.white, stroke: K, width: INK }),
  ...thing([...bow(20, 28, 14, 14.5, Math.PI, 2 * Math.PI), ...bow(20, 28, 14, 4, 0, Math.PI)], C.brownLight,
    fill([...bow(20, 28, 14, 14.5, -1, 0), ...bow(20, 28, 14, 4, 0, Math.PI * 0.9), [18, 29], [26, 26]], C.brown),
    stroke([[20.5, 13.6], [21, 18], [21, 24], [20.5, 31.8]], 3.2, C.cream, 'butt'), stroke([[6.9, 23], [13, 24.6], [20, 25.2], [27, 24.6], [33.1, 23]], 3.2, C.cream, 'butt')),
  stroke(bow(14, 22, 5, 5.4, Math.PI * 1.08, Math.PI * 1.45, 8), 1.4, C.white),
  ...[13, 20.5, 28].map((x) => stroke([[x, 10.6], [x + 1.3, 8.9], [x, 7.2], [x - 1.3, 5.5], [x, 3.8]], 1.4, C.orange)),
);

/** A crescent open to the right, asleep: the outer arc down the left, the inner one back up. */
const MOON: readonly XY[] = [...bow(18, 20, 14, 14, -Math.PI / 3, (-5 * Math.PI) / 3), ...bow(27.6, 20, 12.2, 12.2, 1.78, 2 * Math.PI - 1.78)];
const moon = card(C.blueDark,
  ...thing(MOON, C.goldLight, fill([...bow(18, 20, 14, 14, (-7 * Math.PI) / 6, (-5 * Math.PI) / 3), ...bow(24.5, 16.5, 15, 15, 1.55, 2.6)], C.gold)),
  arc(10.2, 18.6, 2, 0.35, Math.PI - 0.35, 1.2, K), stroke(bow(12.3, 25, 2, 1.5, 0.2, Math.PI * 0.75, 8), 1.2, K),
  twinkle(30.5, 10, 3.4), twinkle(26, 20.5, 2.2), twinkle(33, 27, 2.6),
);

const flower = (x: number, y: number, colour: number): SharpPart[] => [...bow(x, y, 1.3, 1.3, 0, 1.6 * Math.PI, 4).map(([a, b]) => ellipse(a, b, 0.95, 0.95, { fill: colour })), ellipse(x, y, 0.9, 0.9, { fill: C.gold })];
const lamb = card(C.blueLight,
  rect(1, 29, 38, 10, C.leaf, 4), rect(1, 29, 38, 5, C.leaf),
  ...[15, 19.5, 26, 30].map((x) => stroke([[x, 26], [x, 33]], 2.8, K)),
  ...lumps([[15, 18, 5.6], [21.5, 14.5, 6.2], [28, 17, 5.8], [30, 22.5, 4.8], [22.5, 23, 6], [15.5, 23, 5]], C.white, C.silver),
  ellipse(14.6, 13.6, 3.2, 1.7, { fill: C.umberDark, stroke: K, width: INK }), ellipse(10, 18, 4.6, 5.6, { fill: C.umber, stroke: K, width: INK }),
  ellipse(8.4, 16.8, 1.1, 1.3, { fill: C.white }), ellipse(8.2, 17, 0.6, 0.7, { fill: K }), ellipse(12, 16.8, 1.1, 1.3, { fill: C.white }), ellipse(11.8, 17, 0.6, 0.7, { fill: K }),
  stroke(bow(9.6, 20.4, 1.5, 1, 0.2, Math.PI - 0.2, 6), 0.9, K), ...flower(6, 35, C.white), ...flower(34.5, 34, C.pink),
);

const barn = card(C.blueLight,
  rect(1, 31, 38, 8, C.leaf, 4), rect(1, 31, 38, 4, C.leaf),
  ...thing([[7, 17.5], [20, 7], [33, 17.5], [33, 33.5], [7, 33.5]], C.red, fill([[27.5, 13], [33, 17.5], [33, 33.5], [27.5, 33.5]], C.redDark)),
  stroke([[4, 19], [20, 6], [36, 19]], 4.2, K), stroke([[4, 19], [20, 6], [36, 19]], 1.7, C.cream),
  ...thing([[14, 21.5], [26, 21.5], [26, 33.5], [14, 33.5]], C.cream, stroke([[14, 21.5], [26, 33.5]], 1.5, C.redDark, 'butt'), stroke([[26, 21.5], [14, 33.5]], 1.5, C.redDark, 'butt')),
  disc(20, 15.2, 2.5, C.goldLight),
);

const STAR: readonly XY[] = Array.from({ length: 10 }, (_, i): XY => { const a = -Math.PI / 2 + (i * Math.PI) / 5, r = i % 2 === 0 ? 15.5 : 7.4; return [20 + r * Math.cos(a), 21 + r * Math.sin(a)]; });
const bigStar = card(C.blueDark,
  // each point has its light half and its shaded one
  ...thing(STAR, C.goldLight, ...[0, 2, 4, 6, 8].map((i) => fill([STAR[i]!, STAR[i + 1]!, [20, 21]], C.gold))),
  ellipse(17, 20.5, 1, 1.4, { fill: K }), ellipse(23, 20.5, 1, 1.4, { fill: K }), stroke(bow(20, 23, 2.4, 1.8, 0.25, Math.PI - 0.25, 8), 1.2, K),
  twinkle(33, 8, 3), twinkle(6.5, 9.5, 2.2), twinkle(6.5, 33, 2.4), twinkle(34, 32.5, 1.9),
);

const hat = card(C.pinkLight,
  // the walking stick behind it: he goes out into the wide world with hat and stick
  stroke([[6.5, 36], [27.5, 9.5], ...bow(30.4, 8.6, 3, 3.4, Math.PI * 1.1, Math.PI * 2.15, 10)], 4, K), stroke([[6.5, 36], [27.5, 9.5], ...bow(30.4, 8.6, 3, 3.4, Math.PI * 1.1, Math.PI * 2.15, 10)], 1.7, C.brownLight),
  ellipse(20, 28.5, 16, 4.6, { fill: C.leafDark, stroke: K, width: INK }), ellipse(19.3, 27.6, 14, 3, { fill: C.leaf }),
  ...thing([[10.5, 27.5], [11.8, 16.5], [15, 12.4], [18, 12.2], [20.5, 14.4], [23.4, 12.2], [26.4, 12.8], [28.6, 17], [29.5, 27.5], ...bow(20, 27.5, 9.5, 2.4, 0, Math.PI, 10)], C.leaf,
    fill([[23.4, 12.2], [26.4, 12.8], [28.6, 17], [29.5, 27.5], ...bow(20, 27.5, 9.5, 2.4, 0, Math.PI / 2, 6), [24, 22]], C.leafDark),
    fill([[10.8, 23], ...bow(20, 23, 9.2, 2.2, Math.PI, 0, 10), [29.5, 27.5], ...bow(20, 27.5, 9.5, 2.4, 0, Math.PI, 10)], C.red)),
  ...thing([[12.5, 24], [10.6, 16], [11.4, 8.4], [14.8, 14], [14.6, 24]], C.white),
);

const bell = card(C.leaf,
  arc(20, 21, 16.4, -0.5, 0.3, 1.5, C.white), arc(20, 21, 16.4, Math.PI - 0.3, Math.PI + 0.5, 1.5, C.white),
  ...thing([[20, 11], [12, 6], [9.5, 8.8], [12, 12.4]], C.red), ...thing([[20, 11], [28, 6], [30.5, 8.8], [28, 12.4]], C.red),
  disc(20, 33, 3.2, C.goldDark),
  ...thing([[8.4, 31.5], [8.6, 29.6], [11.4, 26.6], [12.4, 18.5], ...bow(20, 18.5, 7.6, 8, Math.PI, 2 * Math.PI, 16), [28.6, 26.6], [31.4, 29.6], [31.6, 31.5]], C.gold,
    fill([[23.5, 11.4], ...bow(20, 18.5, 7.6, 8, -1.05, 0, 8), [28.6, 26.6], [31.4, 29.6], [31.6, 31.5], [24, 31.5], [25, 24]], C.goldDark), stroke([[11.4, 27.4], [28.6, 27.4]], 1.2, K, 'butt')),
  stroke([[15.4, 23.6], [15.6, 18.6], [17.4, 15.2]], 1.7, C.white), disc(20, 10.6, 2.6, C.red),
);

const sun = card(C.blueLight,
  ...Array.from({ length: 12 }, (_, i): SharpPart[] => { const a = (i * Math.PI) / 6, r = i % 2 === 0 ? 17.8 : 15.6; return thing([[20 + 11 * Math.cos(a - 0.2), 20 + 11 * Math.sin(a - 0.2)], [20 + r * Math.cos(a), 20 + r * Math.sin(a)], [20 + 11 * Math.cos(a + 0.2), 20 + 11 * Math.sin(a + 0.2)]], C.orange); }).flat(),
  disc(20, 20, 10.4, C.orange), ellipse(19.2, 19, 9, 9, { fill: C.gold }),
  ellipse(14.4, 22, 1.7, 1.2, { fill: C.orangeLight }), ellipse(25.6, 22, 1.7, 1.2, { fill: C.orangeLight }),
  ellipse(16.4, 18, 1.2, 1.6, { fill: K }), ellipse(23.6, 18, 1.2, 1.6, { fill: K }), stroke(bow(20, 20.6, 4.4, 4, 0.3, Math.PI - 0.3, 12), 1.4, K),
);

const tower = (x: number): SharpPart[] => [
  ...thing([[x, 34], [x, 12], [x + 7, 12], [x + 7, 34]], C.silver, fill([[x + 4.6, 12], [x + 7, 12], [x + 7, 34], [x + 4.6, 34]], C.silverDark)),
  ...thing([[x - 1, 12], [x + 3.5, 4], [x + 8, 12]], C.red, fill([[x + 3.5, 4], [x + 8, 12], [x + 4.6, 12]], C.redDark)), rect(x + 2, 14.5, 2.2, 4, K, 1),
];
const bridge = card(C.goldLight,
  rect(1, 31, 38, 8, C.blue, 4), rect(1, 31, 38, 4, C.blue),
  stroke([[1.8, 23], [5, 20], [8, 14.5]], 1.4, K), stroke([[38.2, 23], [35, 20], [32, 14.5]], 1.4, K), stroke([[14, 14.5], [17, 19.4], [20, 21], [23, 19.4], [26, 14.5]], 1.4, K),
  ...tower(7.5), ...tower(25.5),
  rect(1, 22.6, 38, 5.2, K), rect(1, 23.8, 38, 2.8, C.brownLight),
  stroke([[4, 35], [6, 34.2], [8, 35], [10, 34.2]], 1.1, C.white), stroke([[17, 36.4], [19, 35.6], [21, 36.4], [23, 35.6]], 1.1, C.white), stroke([[29, 34.8], [31, 34], [33, 34.8], [35, 34]], 1.1, C.white),
);

const bed = card(C.purple,
  ...thing([[4, 12], [7, 12], [7, 35], [4, 35]], C.brownLight), ...thing([[33, 20], [36, 20], [36, 35], [33, 35]], C.brownLight),
  ...thing([[7, 27], [33, 27], [33, 32], [7, 32]], C.brown),
  ellipse(13, 23.4, 6, 3.8, { fill: C.white, stroke: K, width: INK }), disc(14.4, 19.4, 4.8, C.skin),
  fill([...bow(14.4, 19.4, 4.2, 4.2, Math.PI * 1.02, Math.PI * 1.8, 10), [14, 17.4]], C.brownDark),
  stroke(bow(12.7, 19.9, 1, 0.7, 0.2, Math.PI - 0.2, 5), 0.9, K), stroke(bow(16.4, 19.9, 1, 0.7, 0.2, Math.PI - 0.2, 5), 0.9, K), ellipse(14.6, 22, 0.7, 0.5, { fill: K }),
  ...thing([[8.5, 26], [17, 24.6], [22, 21.2], [28, 21.4], [33, 24.6], [33, 30.5], [8.5, 30.5]], C.blue, fill([[28, 21.4], [33, 24.6], [33, 30.5], [24, 30.5]], C.blueDark), stroke([[17.4, 24.8], [17.4, 30]], 2.2, C.white, 'butt')),
  { kind: 'text', text: 'Z', x: 22.4, top: 10.4, cap: 4.6, fill: C.white, align: 'center' }, { kind: 'text', text: 'Z', x: 29.6, top: 4, cap: 6.6, fill: C.white, align: 'center' },
);

const PICTURES: Readonly<Record<SongPicture, SharpIcon>> = { rain, bun, moon, lamb, barn, star: bigStar, hat, bell, sun, bridge, bed };
export const songPicture = (picture: SongPicture): SharpIcon => PICTURES[picture];

const ball = (x: number, y: number, colour: number): SharpPart[] => [disc(x, y, 4.4, colour), ellipse(x - 1.5, y - 1.6, 1, 1, { fill: C.white })];

/** The endless mix of short tunes: a line of coloured dots that runs off the card. */
export const MIX_PICTURE: SharpIcon = card(C.white,
  ...[C.red, C.gold, C.blue].flatMap((colour, i) => ball(8 + i * 12, 10, colour)), ...[C.leaf, C.purple, C.orange].flatMap((colour, i) => ball(8 + i * 12, 21.5, colour)),
  stroke([[5, 32.5], [31, 32.5]], 2.6, K), fill([[30, 28], [36.5, 32.5], [30, 37]], K),
);

/** The next page of cards: two cards behind each other and an arrow. */
export const TURN_PICTURE: SharpIcon = card(C.dim,
  ...thing([[16, 5], [33, 5], [33, 29], [16, 29]], C.cream), ...thing([[8, 10.5], [25, 10.5], [25, 34.5], [8, 34.5]], C.white),
  stroke([[12, 22.5], [30, 22.5]], 3, K), fill([[28, 16], [36.6, 22.5], [28, 29]], K),
);
