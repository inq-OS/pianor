import type { SongPicture } from '../../../core/young/songs';
import { C } from '../pixel/palette';
import { arc, ellipse, line, polygon, pt, rect, type SharpIcon, type SharpPart } from '../sharp/shapes';

/**
 * The pictures on the cards of the shelf of songs (ft_1_61 rule 13): what the song is about, for a child who does not read
 * its name. Flat sharp shapes of the application layer (d338), each in a box of 40 by 40 on a card of cream paper.
 */
const S = 40;
const K = C.ink;
const icon = (...parts: SharpPart[]): SharpIcon => ({ width: S, height: S, parts });
const disc = (cx: number, cy: number, r: number, fill: number, edge = 1.2): SharpPart => ellipse(cx, cy, r, r, { fill, stroke: K, width: edge });
/** A blob with an ink edge round it all: first every part a little bigger in ink, then the parts. */
const blob = (parts: readonly (readonly [number, number, number])[], fill: number): SharpPart[] => [
  ...parts.map(([x, y, r]) => ellipse(x, y, r + 1.2, r + 1.2, { fill: K })), ...parts.map(([x, y, r]) => ellipse(x, y, r, r, { fill })),
];
const outlined = (points: readonly (readonly [number, number])[], fill: number, width = 1.2): SharpPart[] => {
  const at = points.map(([x, y]) => pt(x, y));
  return [polygon(at, fill), { kind: 'line', points: at, width, stroke: K, closed: true }];
};
const star = (cx: number, cy: number, r: number, inner = 0.45): [number, number][] => Array.from({ length: 10 }, (_, i) => {
  const a = -Math.PI / 2 + (i * Math.PI) / 5, at = i % 2 === 0 ? r : r * inner;
  return [cx + at * Math.cos(a), cy + at * Math.sin(a)];
});
const drop = (x: number, y: number): SharpPart[] => [line([pt(x, y), pt(x - 1.6, y + 5)], 2.6, C.blue)];

const rain = icon(...blob([[13, 16, 6.5], [21, 12, 8], [28.5, 17, 6], [20, 18, 6]], C.silver), ...drop(12, 27), ...drop(20, 27), ...drop(28, 27), ...drop(16, 33.5), ...drop(24, 33.5));

const bun = icon(
  polygon([pt(5, 28), ...Array.from({ length: 25 }, (_, i) => pt(20 - 15.5 * Math.cos((i * Math.PI) / 24), 26 - 17 * Math.sin((i * Math.PI) / 24))), pt(35, 28), pt(33, 32), pt(7, 32)], C.brownLight),
  { kind: 'line', points: [pt(4.5, 27), ...Array.from({ length: 23 }, (_, i) => pt(20 - 15.5 * Math.cos(((i + 1) * Math.PI) / 24), 26 - 17 * Math.sin(((i + 1) * Math.PI) / 24))), pt(35.5, 27), pt(33, 32), pt(7, 32)], width: 1.4, stroke: K, closed: true },
  line([pt(20, 10), pt(20, 30.5)], 3.4, C.cream, 'butt'), line([pt(6.6, 22), pt(33.4, 22)], 3.4, C.cream, 'butt'),
);

/** A crescent: the outer arc down the left, the inner one back up. */
const crescent = ((): [number, number][] => {
  const outer = Array.from({ length: 25 }, (_, i): [number, number] => { const a = -Math.PI / 3 - (i * (4 * Math.PI)) / 3 / 24; return [18 + 13 * Math.cos(a), 20 + 13 * Math.sin(a)]; });
  const inner = Array.from({ length: 25 }, (_, i): [number, number] => { const a = 1.95 + (i * (2 * Math.PI - 3.9)) / 24; return [27.2 + 11.6 * Math.cos(a), 20 + 11.6 * Math.sin(a)]; });
  return [...outer, ...inner];
})();
const moon = icon(rect(1, 1, 38, 38, C.blueDark, 3), ...outlined(crescent, C.goldLight), ...[[30, 10, 2.6], [32, 28, 2], [7, 7, 1.8]].map(([x, y, r]) => polygon(star(x!, y!, r!).map(([a, b]) => pt(a, b)), C.white)));

const lamb = icon(
  line([pt(14, 27), pt(14, 34)], 3, K), line([pt(19, 28), pt(19, 34)], 3, K), line([pt(25, 28), pt(25, 34)], 3, K), line([pt(29, 27), pt(29, 34)], 3, K),
  ...blob([[14, 18, 6], [21, 14.5, 6.5], [28, 17, 6], [30, 23, 5], [22, 24, 6], [14, 24, 5]], C.white),
  ellipse(10, 17, 4.6, 5.6, { fill: C.umberDark, stroke: K, width: 1.2 }), line([pt(13, 13.5), pt(16.5, 14.5)], 2.4, K),
  ellipse(8.8, 15.8, 0.95, 0.95, { fill: C.white }),
);

const barn = icon(
  rect(1, 32, 38, 5, C.leaf, 1),
  ...outlined([[6, 17], [20, 6], [34, 17], [34, 33], [6, 33]], C.red), line([pt(3.5, 18.5), pt(20, 5.5), pt(36.5, 18.5)], 3, K), line([pt(4.5, 18), pt(20, 6), pt(35.5, 18)], 1.4, C.cream),
  rect(14, 21, 12, 12, C.cream), line([pt(14, 21), pt(26, 33)], 1.4, C.redDark), line([pt(26, 21), pt(14, 33)], 1.4, C.redDark),
  { kind: 'line', points: [pt(14, 21), pt(26, 21), pt(26, 33), pt(14, 33)], width: 1.4, stroke: C.redDark, closed: true }, disc(20, 14.5, 2.4, C.cream, 1),
);

const bigStar = icon(rect(1, 1, 38, 38, C.blueDark, 3), ...outlined(star(20, 21, 15, 0.48), C.gold, 1.4), polygon([pt(33, 6), pt(34, 8), pt(36, 9), pt(34, 10), pt(33, 12), pt(32, 10), pt(30, 9), pt(32, 8)], C.white), ellipse(6, 9, 1, 1, { fill: C.white }), ellipse(6, 32, 1, 1, { fill: C.white }), ellipse(35, 31, 1, 1, { fill: C.white }));

const hat = icon(
  line([pt(28, 16), pt(34, 4)], 2.8, K), line([pt(28, 16), pt(34, 4)], 1.5, C.red),
  ...outlined([[10, 27], [12, 14], [17, 11], [20, 13.5], [24, 11], [28, 14], [30, 27]], C.leaf), rect(10.6, 22.5, 19, 4, C.brown),
  ellipse(20, 28.5, 17, 4.2, { fill: C.leaf, stroke: K, width: 1.2 }),
);

const bell = icon(
  disc(20, 31.5, 3.4, C.goldDark), disc(20, 7.5, 2.6, C.goldDark),
  ...outlined([[7, 30], [10.5, 26], [11.5, 17], [15, 11], [20, 9], [25, 11], [28.5, 17], [29.5, 26], [33, 30]], C.gold, 1.4), line([pt(15.5, 25), pt(16, 18), pt(18, 14.5)], 1.8, C.white),
  arc(20, 20, 17.5, -0.45, 0.35, 1.5, K), arc(20, 20, 17.5, Math.PI - 0.35, Math.PI + 0.45, 1.5, K),
);

const sun = icon(
  ...Array.from({ length: 12 }, (_, i) => { const a = (i * Math.PI) / 6; return line([pt(20 + 13 * Math.cos(a), 20 + 13 * Math.sin(a)), pt(20 + 17.5 * Math.cos(a), 20 + 17.5 * Math.sin(a))], 2.6, C.orange); }),
  disc(20, 20, 10, C.gold, 1.4), ellipse(16.4, 18, 1.2, 1.5, { fill: K }), ellipse(23.6, 18, 1.2, 1.5, { fill: K }), arc(20, 20.5, 4.6, 0.35, Math.PI - 0.35, 1.5, K),
);

const bridge = icon(
  rect(1, 31, 38, 6, C.blueLight, 1), line([pt(4, 34), pt(9, 34)], 1, C.white), line([pt(24, 35), pt(30, 35)], 1, C.white),
  { kind: 'line', points: [pt(2, 22), pt(6, 20), pt(10, 12)], width: 1.4, stroke: K }, { kind: 'line', points: [pt(38, 22), pt(34, 20), pt(30, 12)], width: 1.4, stroke: K },
  { kind: 'line', points: [pt(13, 12), pt(20, 20), pt(27, 12)], width: 1.4, stroke: K },
  ...outlined([[8, 32], [8, 11], [11, 6], [14, 11], [14, 32]], C.silver), ...outlined([[26, 32], [26, 11], [29, 6], [32, 11], [32, 32]], C.silver),
  rect(1, 22, 38, 4.4, C.brown), line([pt(1, 22), pt(39, 22)], 1.2, K, 'butt'), line([pt(1, 26.4), pt(39, 26.4)], 1.2, K, 'butt'),
  rect(9.8, 14, 2.4, 4, K), rect(27.8, 14, 2.4, 4, K),
);

const bed = icon(
  line([pt(5, 10), pt(5, 34)], 3.2, K), line([pt(35, 19), pt(35, 34)], 3.2, K), line([pt(5, 10.5), pt(5, 33.5)], 1.6, C.brown), line([pt(35, 19.5), pt(35, 33.5)], 1.6, C.brown),
  ellipse(12, 20, 5.6, 3.6, { fill: C.white, stroke: K, width: 1.1 }), disc(13, 17.5, 4.4, C.skin, 1.1), line([pt(10.8, 18), pt(12.6, 18.2)], 1, K), line([pt(14.4, 18.2), pt(16, 18)], 1, K),
  ...outlined([[6.5, 24], [17, 22], [24, 18.5], [33.5, 22], [33.5, 30], [6.5, 30]], C.blue), line([pt(17, 22.4), pt(17, 29.4)], 1.6, C.blueLight),
  { kind: 'text', text: 'Z', x: 22, top: 9, cap: 5, fill: K, align: 'center' }, { kind: 'text', text: 'Z', x: 29, top: 3, cap: 7, fill: K, align: 'center' },
);

const PICTURES: Readonly<Record<SongPicture, SharpIcon>> = { rain, bun, moon, lamb, barn, star: bigStar, hat, bell, sun, bridge, bed };
export const songPicture = (picture: SongPicture): SharpIcon => PICTURES[picture];

/** The endless mix of short tunes: a line of coloured dots that runs off the card. */
export const MIX_PICTURE: SharpIcon = icon(
  ...[C.red, C.gold, C.blue].map((c, i) => disc(8 + i * 12, 11, 4.4, c)), ...[C.leaf, C.purple, C.orange].map((c, i) => disc(8 + i * 12, 22, 4.4, c)),
  line([pt(5, 33), pt(33, 33)], 2.6, K), ...outlined([[31, 28.6], [37.5, 33], [31, 37.4]], K),
);

/** The next page of cards: two cards behind each other and an arrow. */
export const TURN_PICTURE: SharpIcon = icon(
  ...outlined([[15, 5], [33, 5], [33, 29], [15, 29]], C.dim), ...outlined([[8, 10], [26, 10], [26, 34], [8, 34]], C.white),
  line([pt(12, 22), pt(30, 22)], 3, K), ...outlined([[28, 15.5], [37, 22], [28, 28.5]], K),
);
