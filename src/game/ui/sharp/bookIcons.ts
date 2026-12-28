import { C } from '../pixel/palette';
import type { Pt } from '../staff/glyphs';
import { starPoints } from './insigniaShapes';
import { ellipse, line, loop, polygon, pt, rect, scaleParts, text, type SharpIcon, type SharpPart } from './shapes';

/**
 * The piece book's icons as sharp shapes (d338): the bookmarks' and the tools' symbols, the card's buttons and signs, the
 * worksets' numerals and ribbons. Each is in its pixel icon's box and colours (`toolArt.ts`, `iconArt.ts`, `menuArt.ts`,
 * `menu/worksetIcons.ts`), registered by its name in `sharpIcons.ts`. Drawn for this project after the pixel icons, as the
 * others (`iconShapes.ts`; AX-3 provisional, own shapes over a pack, d084).
 */
const W = C.white;
const K = C.ink;
const LINE = 1.1;

const icon = (width: number, height: number, parts: SharpPart[]): SharpIcon => ({ width, height, parts });
const moved = (parts: readonly SharpPart[], x: number, y: number): SharpPart[] => scaleParts(parts, 1, pt(0, 0), pt(x, y));

/** A bookmark's ribbon, its foot notched, with a plus (put in) or a minus (take out) on it: 7 by 9. */
const ribbon = (plus: boolean): SharpPart[] => [
  loop([pt(0.6, 0.6), pt(6.4, 0.6), pt(6.4, 8.3), pt(3.5, 6.3), pt(0.6, 8.3)], 1, W),
  line([pt(1.9, 3.4), pt(5.1, 3.4)], LINE, W, 'butt'),
  ...(plus ? [line([pt(3.5, 1.8), pt(3.5, 5)], LINE, W, 'butt')] : []),
];

/** A workset's numeral, 5 by 7; solid, a filled box a pixel larger all round with the numeral cut out of it. */
const numeral = (n: number): SharpPart[] => [text(String(n), 2.5, 0.5, 6, W)];
const solid = (n: number): SharpPart[] => [rect(0, 0, 7, 9, W, 1), { kind: 'text', text: String(n), x: 3.5, top: 1.5, cap: 6, fill: W, align: 'center', cut: true }];

/** An arrow up beside an arrow down: the order. */
const order = (): SharpPart[] => [
  line([pt(1.9, 7.8), pt(1.9, 2.4)], LINE, W, 'butt'), polygon([pt(1.9, 0), pt(3.7, 2.9), pt(0.1, 2.9)], W),
  line([pt(5.1, 0.2), pt(5.1, 5.6)], LINE, W, 'butt'), polygon([pt(5.1, 8), pt(6.9, 5.1), pt(3.3, 5.1)], W),
];

/** A quill: its vane with the shaft as a slit through it, and the bare shaft down to the nib. */
const quill = (): SharpPart[] => [
  { kind: 'polygon', fill: W, points: [pt(2.3, 6), pt(2.9, 3.8), pt(4.9, 1.7), pt(7.2, 0.6), pt(9.9, 0.1), pt(9.4, 2.2), pt(7.8, 3.3), pt(7.7, 4.2), pt(5.7, 4.8), pt(4.7, 5.8)], holes: [[pt(3.4, 5.2), pt(8.2, 1.4), pt(3.8, 5.4)]] },
  line([pt(0.5, 7.5), pt(2.9, 5.5)], 0.9, W),
];

/** A clock at nearly four: the last played. */
const clock = (): SharpPart[] => [ellipse(4.5, 4, 3.4, 3.4, { stroke: W, width: 1 }), line([pt(4.5, 1.9), pt(4.5, 4.1), pt(6.1, 4.9)], 0.9, W)];

/** A written page with a gold seal at its foot: a draft still to be signed. */
const draftSeal = (): SharpPart[] => [
  loop([pt(0.5, 0.5), pt(6.5, 0.5), pt(6.5, 7.5), pt(0.5, 7.5)], 1, W),
  line([pt(2, 2.6), pt(5, 2.6)], 0.9, W, 'butt'), line([pt(2, 4.6), pt(5, 4.6)], 0.9, W, 'butt'),
  ellipse(6.4, 7.4, 2.5, 2.5, { fill: C.gold }), line([pt(5.2, 7.4), pt(7.6, 7.4)], 0.9, C.goldDark, 'butt'), line([pt(6.4, 6.2), pt(6.4, 8.6)], 0.9, C.goldDark, 'butt'),
];

/** A pencil `wide` across from its eraser at `end` to its lead's point at `tip`: gold, the wood cream, an ink line round it. */
function pencil(end: Pt, tip: Pt, wide: number): SharpPart[] {
  const length = Math.hypot(tip.x - end.x, tip.y - end.y);
  const ux = (tip.x - end.x) / length, uy = (tip.y - end.y) / length;
  const at = (along: number, side: number): Pt => pt(end.x + ux * along - uy * side * wide / 2, end.y + uy * along + ux * side * wide / 2);
  const rubber = wide * 0.7, wood = length - wide * 1.5, lead = length - wide * 0.6;
  return [
    polygon([at(0, 1), at(rubber, 1), at(rubber, -1), at(0, -1)], C.pink),
    polygon([at(rubber, 1), at(wood, 1), at(wood, -1), at(rubber, -1)], C.gold),
    polygon([at(wood, 1), tip, at(wood, -1)], C.cream),
    polygon([at(lead, 0.4), tip, at(lead, -0.4)], K),
    loop([at(0, 1), at(wood, 1), tip, at(wood, -1), at(0, -1)], 0.7, K),
  ];
}

/** A pencil writing a note on staff lines: the student's own pieces. */
const maker = (): SharpPart[] => [
  ...[5.5, 7.5, 9.5].map((y) => line([pt(0, y), pt(12, y)], 0.8, C.dim, 'butt')),
  ellipse(2.2, 9.9, 1.9, 1.4, { fill: K }), line([pt(3.7, 9.8), pt(3.7, 5.2)], 0.9, K, 'butt'),
  ...pencil(pt(10.3, 1.7), pt(4.6, 8.9), 2.4),
];

/** A dumbbell: a study. */
const dumbbell = (): SharpPart[] => [
  rect(3, 3, 7, 3, K), rect(3, 3.9, 7, 1.2, C.dim),
  ...[0, 9].flatMap((x) => [rect(x, 0, 4, 9, K, 1.3), rect(x + 0.9, 0.9, 2.2, 7.2, C.dim, 0.6)]),
];

/** A speech bubble, white inside for the book to tint in the character's colour. */
const speech = (): SharpPart[] => [
  rect(0, 0, 11, 6.3, K, 2), polygon([pt(1.9, 5.6), pt(5.7, 5.6), pt(2.3, 8)], K),
  rect(0.9, 0.9, 9.2, 4.5, W, 1.2), polygon([pt(2.9, 5), pt(4.5, 5), pt(3, 6.4)], W),
];

/** The teacher's hat on a curriculum piece's card: the mortarboard, lit from the left, and its gold tassel. */
const hat = (): SharpPart[] => {
  const board = [pt(8, 0.5), pt(15.4, 2.9), pt(8, 5.6), pt(0.6, 2.9)];
  return [
    polygon([pt(3.8, 3.5), pt(12.2, 3.5), pt(12.2, 7.2), pt(8, 8.3), pt(3.8, 7.2)], K),
    polygon([pt(4.7, 3.5), pt(11.3, 3.5), pt(11.3, 6.5), pt(8, 7.4), pt(4.7, 6.5)], C.duskDeep),
    polygon(board, C.dusk), polygon([board[0]!, pt(8, 5.6), board[3]!], C.duskLight), loop(board, 0.8, K),
    line([pt(8, 2.8), pt(14, 3), pt(14, 9)], 0.8, C.goldDark), ellipse(8, 2.8, 0.7, 0.5, { fill: C.gold }),
    polygon([pt(13.3, 8.8), pt(14.7, 8.8), pt(15.4, 12.6), pt(12.7, 12.6)], C.gold), line([pt(13.1, 9.2), pt(14.9, 9.2)], 0.8, C.goldDark, 'butt'),
  ];
};

export const BOOK_ICONS: Readonly<Record<string, () => SharpIcon>> = {
  // three dots: what else can be done with the piece
  'tool.cardMore': () => icon(8, 2, [1, 4, 7].map((x) => ellipse(x, 1, 0.95, 0.95, { fill: W }))),
  'tool.toWorkset': () => icon(7, 9, ribbon(true)),
  'tool.fromWorkset': () => icon(7, 9, ribbon(false)),
  // two ribbons with a minus: every piece the tidy card lists
  'tool.fromWorkset.all': () => icon(16, 9, [...ribbon(false), ...moved(ribbon(false), 9, 0)]),
  ...Object.fromEntries([1, 2, 3].flatMap((n) => [[`tool.workset${n}`, () => icon(5, 7, numeral(n))], [`tool.workset${n}.solid`, () => icon(7, 9, solid(n))]] as const)),
  // an arrow up to a bar: first in the book
  'tool.pin': () => icon(7, 7, [line([pt(0, 0.6), pt(7, 0.6)], LINE, W, 'butt'), line([pt(3.5, 7), pt(3.5, 4)], LINE, W, 'butt'), polygon([pt(3.5, 1.9), pt(6.4, 4.8), pt(0.6, 4.8)], W)]),
  'tool.order': () => icon(7, 8, order()),
  // a label with the hole for its string: the piece's style
  'tool.style': () => icon(10, 8, [{ kind: 'polygon', fill: W, points: [pt(0.4, 4), pt(3.6, 0.6), pt(9.6, 0.6), pt(9.6, 7.4), pt(3.6, 7.4)], holes: [[pt(2.6, 4), pt(3.6, 3), pt(4.6, 4), pt(3.6, 5)]] }]),
  'tool.composer': () => icon(10, 8, quill()),
  'tool.orderBook': () => icon(11, 5, [text('123', 5.5, 0.3, 4.4, W)]),
  'tool.orderAchieved': () => icon(9, 9, [polygon(starPoints(pt(4.5, 4.9), 4), C.gold), loop(starPoints(pt(4.5, 4.9), 4), 0.8, K)]),
  'tool.orderTitle': () => icon(8, 5, [text('A', 1.9, 0.3, 4.4, W), text('Z', 6.1, 0.3, 4.4, W)]),
  'tool.orderRecent': () => icon(9, 8, clock()),
  'tool.draftSeal': () => icon(9, 10, draftSeal()),
  'icon.maker': () => icon(12, 12, maker()),
  'sign.pencil': () => icon(7, 7, pencil(pt(5.6, 1.4), pt(0.5, 6.5), 1.8)),
  'sign.study': () => icon(13, 9, dumbbell()),
  'sign.speech': () => icon(11, 8, speech()),
  'sign.hat': () => icon(16, 13, hat()),
};

/**
 * The book's pictures that come in many sizes or states, by name: `newPiece.<width>.<gap>`, the empty staff with a pencil
 * (`newPieceArt`), and `worksetAdd.<n>.<in|out>.<slide>`, the ribbon and a workset's numeral (`worksetAddIcon`).
 */
export function bookPicture(id: string): SharpIcon | null {
  const staff = /^newPiece\.(\d+)\.(\d+)$/.exec(id);
  if (staff) {
    const width = Number(staff[1]), gap = Number(staff[2]);
    const lead = 1.5 + 3 * gap;
    return icon(width, 4 * gap + 3, [
      ...[0, 1, 2, 3, 4].map((i) => line([pt(0, 1.5 + i * gap), pt(width, 1.5 + i * gap)], 0.7, K, 'butt')),
      ...pencil(pt(width - 1.9, lead - 9.8), pt(width - 11.4, lead), 2.8),
    ]);
  }
  const add = /^worksetAdd\.([123])\.(in|out)\.([0-3])$/.exec(id);
  if (!add) return null;
  const n = Number(add[1]), inside = add[2] === 'in';
  // the ribbon has three rows to slide down in, the numeral stands in the middle
  return icon(inside ? 16 : 14, 12, [...moved(ribbon(true), 0, Number(add[3])), ...moved(inside ? solid(n) : numeral(n), 9, inside ? 2 : 3)]);
}
