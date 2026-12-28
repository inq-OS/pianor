import type { MouseGesture, StaffSketch } from '../../../core/editor/help';
import { C } from '../pixel/palette';
import { CELL_SKETCH, GESTURE_SIZE, MOUSE_COLOURS, SKETCH_SIZE } from '../pixel/mouseArt';
import { ORNAMENT_KINDS, type OrnamentKind } from '../../../core/chart/ornaments';
import { ORNAMENT_STROKES, smoothPath, type Pt } from '../staff/glyphs';
import { mirrored, quarterNote } from './practiceIcons';
import { ellipse, line, loop, polygon, pt, rect, text, type SharpIcon, type SharpPart } from './shapes';

/**
 * The piece maker's and the song pages' button icons as sharp shapes (d338), in the one flat set of `iconShapes.ts`: each
 * in its pixel icon's box (`toolArt.ts` `TOOL_ICONS`) and colours, white for the buttons to tint, a line a pixel and a
 * little more. And the F1 help's pictures (`mouseArt.ts`): the small mouse, the staff sketches and the arrow between them.
 * Drawn for this project after the pixel icons (AX-3 provisional: own shapes over a pack).
 */
const W = C.white;
const K = C.ink;
const LINE = 1.1;
const THIN = 0.9;

type Parts = SharpPart[];
const icon = (width: number, height: number, parts: Parts): SharpIcon => ({ width, height, parts });

/** A rectangle's outline through the middle of its pixel border: columns x0 to x1 and rows y0 to y1, both in. */
const box = (x0: number, y0: number, x1: number, y1: number, width = 1): SharpPart => loop([pt(x0 + 0.5, y0 + 0.5), pt(x1 + 0.5, y0 + 0.5), pt(x1 + 0.5, y1 + 0.5), pt(x0 + 0.5, y1 + 0.5)], width, W);

/** A note head leaning as on the staff, centred at (cx, cy). */
function head(cx: number, cy: number, rx: number, ry: number, colour: number = W): SharpPart {
  const c = Math.cos(-0.38), s = Math.sin(-0.38);
  return polygon(Array.from({ length: 24 }, (_, i) => {
    const a = (2 * Math.PI * i) / 24;
    const u = rx * Math.cos(a), v = ry * Math.sin(a);
    return pt(cx + u * c - v * s, cy + u * s + v * c);
  }), colour);
}

/** A curve (a tie or a slur) from (x0, y) up over to (x1, y), `rise` high at its middle. */
const curve = (x0: number, x1: number, y: number, rise: number, width = THIN): SharpPart =>
  line(smoothPath([pt(x0, y), pt(x0 + (x1 - x0) * 0.25, y - rise * 0.8), pt((x0 + x1) / 2, y - rise), pt(x1 - (x1 - x0) * 0.25, y - rise * 0.8), pt(x1, y)], 4), width, W);

/** Undo: an arrow pointing left, its shaft curling round on the right and back under itself. */
const undo = (): Parts => [
  polygon([pt(0.1, 2.5), pt(3.1, 0), pt(3.1, 5)], W),
  line(smoothPath([pt(2.6, 2.5), pt(6.4, 2.5), pt(8.6, 3.5), pt(9.2, 5.1), pt(8.4, 6.8), pt(6.4, 7.4), pt(4, 7.4)], 4), LINE, W),
];


/** The mouse's arrow with its tip at (x, y): an outline, white inside the buttons' ink. */
const pointer = (x: number, y: number, width = THIN): SharpPart => loop([pt(x + 0.5, y + 0.5), pt(x + 0.5, y + 6), pt(x + 1.9, y + 4.7), pt(x + 3.1, y + 6.4), pt(x + 3.9, y + 6), pt(x + 2.8, y + 4.4), pt(x + 4.6, y + 4.4)], width, W);

/** A mouse seen from above, its wheel in the middle: the left 7 x 10 of the wheel's two icons. */
const wheelMouse = (): Parts => [
  loop([pt(2.4, 0.5), pt(4.6, 0.5), pt(6.1, 1.6), pt(6.5, 3), pt(6.5, 7), pt(6.1, 8.4), pt(4.6, 9.5), pt(2.4, 9.5), pt(0.9, 8.4), pt(0.5, 7), pt(0.5, 3), pt(0.9, 1.6)], THIN, W),
  line([pt(3.5, 2.4), pt(3.5, 4.8)], 1.2, W),
];

/** An ornament sign from the staff's own strokes (`ORNAMENT_STROKES`), in its pixel icon's box; the lower mordent's stroke is longer than on the staff, so it is not taken for the upper one. */
function ornament(kind: OrnamentKind): SharpIcon {
  const height = kind === 'trill' ? 7 : kind === 'lowerMordent' ? 9 : 5, scale = 5;
  return icon(11, height, ORNAMENT_STROKES[kind].map((s) => line(s.points.map((p) => pt(5.5 + p.x * scale, height / 2 + p.y * (kind === 'lowerMordent' && s.points.length === 2 ? 7.4 : scale - 1))), Math.max(0.8, s.width * scale), W)));
}

export const EDITOR_ICONS: Readonly<Record<string, () => SharpIcon>> = {
  'tool.undo': () => icon(10, 8, undo()),
  'tool.redo': () => icon(10, 8, mirrored(10, undo())),
  // two sheets, the front one over the back one
  'tool.copy': () => icon(9, 9, [line([pt(3, 5.5), pt(0.5, 5.5), pt(0.5, 0.5), pt(5.5, 0.5), pt(5.5, 2)], 1, W), box(3, 2, 8, 8)]),
  // a clipboard: its clip and three lines of writing
  'tool.paste': () => icon(8, 10, [box(0, 1, 7, 9), rect(2, 0, 4, 2, W, 0.4), ...[3.5, 5.5].map((y) => line([pt(2, y), pt(6, y)], 0.8, W, 'butt')), line([pt(2, 7.5), pt(5, 7.5)], 0.8, W, 'butt')]),
  // a tie over two heads; ties along three
  'tool.tie': () => icon(11, 6, [curve(2, 9, 2, 1.5), head(1.9, 4.4, 1.9, 1.2), head(9.1, 4.4, 1.9, 1.2)]),
  'tool.tieAll': () => icon(18, 6, [curve(2, 8.5, 2, 1.5), curve(9.5, 16, 2, 1.5), head(1.9, 4.4, 1.9, 1.2), head(9, 4.4, 1.9, 1.2), head(16.1, 4.4, 1.9, 1.2)]),
  // a slur over two small heads
  'tool.slur': () => icon(11, 5, [curve(1.2, 9.8, 1.9, 1.4), ellipse(2, 4, 1, 0.9, { fill: W }), ellipse(9, 4, 1, 0.9, { fill: W })]),
  // a small note, its stem struck through, before a quarter note
  'tool.grace': () => icon(10, 10, [
    head(1.5, 6.1, 1.3, 0.9), line([pt(2.6, 5.8), pt(2.6, 1)], 0.7, W, 'butt'), line([pt(2.6, 1.1), pt(3.6, 2.1)], 0.7, W),
    line([pt(0.6, 4.4), pt(4.2, 2)], 0.7, W),
    ...quarterNote(7.9, 8.5, 0, W, { rx: 2, ry: 1.35 }),
  ]),
  // a dashed outline: not written yet
  'tool.blank': () => icon(7, 7, [
    ...([[0, 0, 1, 1], [7, 0, -1, 1], [0, 7, 1, -1], [7, 7, -1, -1]] as const).map(([x, y, sx, sy]) => line([pt(x + sx * 0.5, y + sy * 2), pt(x + sx * 0.5, y + sy * 0.5), pt(x + sx * 2, y + sy * 0.5)], THIN, W, 'butt')),
    ...[pt(3.5, 0.5), pt(3.5, 6.5), pt(0.5, 3.5), pt(6.5, 3.5)].map((p) => ellipse(p.x, p.y, 0.5, 0.5, { fill: W })),
  ]),
  // the time panel and a row's meter: a time signature's figures
  'tool.timePanel': () => icon(4, 9, [text('4', 2, 0.2, 3.9, W), text('4', 2, 4.9, 3.9, W)]),
  'tool.meter': () => icon(3, 10, [text('3', 1.5, 0.6, 3.6, W), text('4', 1.5, 5.6, 3.6, W)]),
  // the short tap: an eighth note
  'tool.shortTap': () => icon(7, 8, [...quarterNote(1.9, 6.6, 0.2, W, { rx: 1.9, ry: 1.3 }), line(smoothPath([pt(3.35, 0.6), pt(4.7, 1.7), pt(6.2, 3.1), pt(6.1, 4.4)], 4), THIN, W)]),
  // the mouse's arrow; with the cursor's ring trailing it
  'tool.pointerStill': () => icon(6, 7, [pointer(0, 0)]),
  'tool.pointerFollow': () => icon(10, 9, [pointer(0, 0), ellipse(7.5, 6.9, 1.7, 1.55, { stroke: W, width: THIN })]),
  // what the wheel changes on a note: higher or lower, longer or shorter
  'tool.wheelPitch': () => icon(13, 10, [...wheelMouse(), polygon([pt(10.5, 0.8), pt(13, 4.2), pt(8, 4.2)], W), polygon([pt(10.5, 9.2), pt(13, 5.8), pt(8, 5.8)], W)]),
  'tool.wheelLength': () => icon(15, 10, [...wheelMouse(), line([pt(9.5, 5.5), pt(13.5, 5.5)], LINE, W, 'butt'), polygon([pt(8, 5.5), pt(10.4, 3.2), pt(10.4, 7.8)], W), polygon([pt(15, 5.5), pt(12.6, 3.2), pt(12.6, 7.8)], W)]),
  // empty bars put in: a bar with a plus in it
  'tool.insertBars': () => icon(11, 9, [box(0, 0, 10, 8), line([pt(5.5, 2), pt(5.5, 7)], LINE, W, 'butt'), line([pt(3, 4.5), pt(8, 4.5)], LINE, W, 'butt')]),
  // a second beside a note: a note and a plus; the note an outline and the new one full, above it or below it
  'tool.noteBeside': () => icon(11, 9, [...quarterNote(2.1, 7.5, 0), line([pt(8.5, 2), pt(8.5, 7)], LINE, W, 'butt'), line([pt(6, 4.5), pt(11, 4.5)], LINE, W, 'butt')]),
  'tool.secondAbove': () => icon(11, 5, [ellipse(2.5, 3.5, 2, 1.05, { stroke: W, width: THIN }), head(7.6, 1.6, 2.3, 1.3)]),
  'tool.secondBelow': () => icon(11, 5, [head(2.6, 3.4, 2.3, 1.3), ellipse(7.6, 1.5, 2, 1.05, { stroke: W, width: THIN })]),
  // every note alike picked: two equal heads in a dashed frame; the picked bars in the other hand: two staves, one full
  'tool.pickAlike': () => icon(13, 8, [
    ...([[0.5, 0.5, 1, 1], [12.5, 0.5, -1, 1], [0.5, 7.5, 1, -1], [12.5, 7.5, -1, -1]] as const).map(([x, y, sx, sy]) => line([pt(x + sx * 3, y), pt(x, y), pt(x, y + sy * 2)], THIN, W, 'butt')),
    head(4.1, 4, 1.9, 1.3), head(8.9, 4, 1.9, 1.3),
  ]),
  'tool.pickHands': () => icon(13, 8, [polygon([pt(0, 0), pt(13, 0), pt(13, 3), pt(0, 3)], W), box(0, 5, 12, 7)]),
  // what is picked moved: an eighth (one arrow head) or a beat (two) earlier or later; up and down for the other hand
  'tool.moveEarlier': () => icon(9, 7, [line([pt(3, 3.5), pt(9, 3.5)], LINE, W, 'butt'), polygon([pt(0, 3.5), pt(4, 0), pt(4, 7)], W)]),
  'tool.moveLater': () => icon(9, 7, [line([pt(0, 3.5), pt(6, 3.5)], LINE, W, 'butt'), polygon([pt(9, 3.5), pt(5, 0), pt(5, 7)], W)]),
  'tool.beatEarlier': () => icon(11, 7, [line([pt(7, 3.5), pt(11, 3.5)], LINE, W, 'butt'), polygon([pt(0, 3.5), pt(4, 0), pt(4, 7)], W), polygon([pt(4.2, 3.5), pt(8.2, 0), pt(8.2, 7)], W)]),
  'tool.beatLater': () => icon(11, 7, [line([pt(0, 3.5), pt(4, 3.5)], LINE, W, 'butt'), polygon([pt(11, 3.5), pt(7, 0), pt(7, 7)], W), polygon([pt(6.8, 3.5), pt(2.8, 0), pt(2.8, 7)], W)]),
  'tool.otherHand': () => icon(9, 8, [
    line([pt(2.5, 2), pt(2.5, 7)], LINE, W, 'butt'), polygon([pt(2.5, 0), pt(0, 3), pt(5, 3)], W),
    line([pt(6.5, 1), pt(6.5, 6)], LINE, W, 'butt'), polygon([pt(6.5, 8), pt(4, 5), pt(9, 5)], W),
  ]),
  // a passage at half or twice its lengths: two arrows pointing in, or out, at a bar line
  'tool.halfLengths': () => icon(13, 7, [line([pt(6.5, 0), pt(6.5, 7)], 1, W, 'butt'), ...[-1, 1].flatMap((s) => [line([pt(6.5 + s * 6.5, 3.5), pt(6.5 + s * 4, 3.5)], LINE, W, 'butt'), polygon([pt(6.5 + s * 1.4, 3.5), pt(6.5 + s * 4.4, 1), pt(6.5 + s * 4.4, 6)], W)])]),
  'tool.twiceLengths': () => icon(13, 7, [line([pt(6.5, 0), pt(6.5, 7)], 1, W, 'butt'), ...[-1, 1].flatMap((s) => [line([pt(6.5 + s * 1.4, 3.5), pt(6.5 + s * 4, 3.5)], LINE, W, 'butt'), polygon([pt(6.5 + s * 6.5, 3.5), pt(6.5 + s * 3.5, 1), pt(6.5 + s * 3.5, 6)], W)])]),
  // signs as in the key: a sharp and a flat before a note head
  'tool.asInKey': () => icon(13, 6, [
    line([pt(1.6, 0.4), pt(1.6, 6)], 0.7, W, 'butt'), line([pt(3.4, 0), pt(3.4, 5.6)], 0.7, W, 'butt'), line([pt(0.3, 2.2), pt(4.7, 1.6)], 0.9, W, 'butt'), line([pt(0.3, 4.5), pt(4.7, 3.9)], 0.9, W, 'butt'),
    line([pt(6.4, 0.5), pt(6.4, 5.5), pt(8.2, 4.3), pt(8, 3.1), pt(6.4, 3.5)], 0.8, W), head(11, 4.2, 1.9, 1.3),
  ]),
  // the rest of a hand picked: a head in a frame open on the right, and an arrow on
  'tool.pickRest': () => icon(13, 8, [line([pt(4, 0.5), pt(0.5, 0.5), pt(0.5, 7.5), pt(4, 7.5)], THIN, W, 'butt'), head(3.6, 4, 1.7, 1.2), line([pt(6.2, 4), pt(10, 4)], LINE, W, 'butt'), polygon([pt(13, 4), pt(9, 0.8), pt(9, 7.2)], W)]),
  // the key and the time from a bar on: a bar line, and after it a sharp or a 4 over a 4
  'tool.keyFrom': () => icon(9, 9, [
    line([pt(0.5, 0), pt(0.5, 9)], 1, W, 'butt'), line([pt(4.5, 1.2), pt(4.5, 8)], 0.8, W, 'butt'), line([pt(6.5, 1), pt(6.5, 7.8)], 0.8, W, 'butt'),
    line([pt(3.1, 3.3), pt(7.9, 2.7)], 1, W, 'butt'), line([pt(3.1, 6.3), pt(7.9, 5.7)], 1, W, 'butt'),
  ]),
  'tool.timeFrom': () => icon(7, 9, [line([pt(0.5, 0), pt(0.5, 9)], 1, W, 'butt'), text('4', 5, 0.2, 3.9, W), text('4', 5, 4.9, 3.9, W)]),
  // one grace note fewer: the small slashed note and a minus
  'tool.graceRemove': () => icon(11, 9, [head(2.3, 7.4, 2, 1.35), line([pt(4.1, 7), pt(4.1, 0.6)], THIN, W, 'butt'), line([pt(4.1, 0.6), pt(5.8, 2.4)], THIN, W), line([pt(1.2, 4.9), pt(5.9, 2.9)], THIN, W), line([pt(6.6, 5.6), pt(11, 5.6)], LINE, W, 'butt')]),
  // the ornament signs, their strokes as on the staff
  ...Object.fromEntries(ORNAMENT_KINDS.map((kind) => [`tool.${kind}`, () => ornament(kind)])),
  // the circle of fifths: a ring round a sharp sign
  'tool.circle': () => icon(11, 10, [
    ellipse(5.5, 5, 4.9, 4.4, { stroke: W, width: 1 }),
    line([pt(4.5, 2.2), pt(4.5, 7)], 0.8, W, 'butt'), line([pt(6.5, 2), pt(6.5, 6.8)], 0.8, W, 'butt'),
    line([pt(3.1, 4.1), pt(7.9, 3.5)], 1, W, 'butt'), line([pt(3.1, 6.1), pt(7.9, 5.5)], 1, W, 'butt'),
  ]),
  // a song page's fold: an open angle, never a filled triangle (that is play), pointing right while its rows are folded away, down while they show
  'tool.folded': () => icon(5, 7, [line([pt(0.8, 0.8), pt(3.8, 3.5)], 1.2, W), line([pt(3.8, 3.5), pt(0.8, 6.2)], 1.2, W)]),
  'tool.unfolded': () => icon(7, 4, [line([pt(0.8, 0.7), pt(3.5, 3.2)], 1.2, W), line([pt(3.5, 3.2), pt(6.2, 0.7)], 1.2, W)]),
};

// --- the F1 help's pictures ------------------------------------------------------------------------------------------------

const MOUSE = { w: 15, h: 21 } as const;
const LIT: Readonly<Record<MouseGesture, readonly ('left' | 'wheel' | 'right')[]>> = { left: ['left'], middle: ['wheel'], right: ['right'], wheelUp: ['wheel'], drag: ['left'] };

/** Points round a quarter circle from angle `from`, clockwise, centred at (cx, cy). */
const corner = (cx: number, cy: number, r: number, from: number): Pt[] => Array.from({ length: 7 }, (_, i) => pt(cx + r * Math.cos(from + (i * Math.PI) / 12), cy + r * Math.sin(from + (i * Math.PI) / 12)));

/** The small mouse with what is pressed lit (`mouseArt`'s `gesturePicture`), and the wheel's or the drag's sign beside it. */
export function gestureShape(gesture: MouseGesture): SharpIcon {
  const lit = LIT[gesture];
  const x0 = 0.5, y0 = 0.5, x1 = MOUSE.w - 0.5, y1 = MOUSE.h - 0.5;
  const mid = MOUSE.w / 2, split = Math.round(MOUSE.h * 0.42) + 0.5;
  // round above (a half circle), its foot's corners a little tighter
  const top = (x1 - x0) / 2, foot = top - 1;
  const topRight = corner(x1 - top, y0 + top, top, -Math.PI / 2), topLeft = corner(x0 + top, y0 + top, top, Math.PI);
  const body = [...topRight, ...corner(x1 - foot, y1 - foot, foot, 0), ...corner(x0 + foot, y1 - foot, foot, Math.PI / 2), ...topLeft];
  const colour = (part: 'left' | 'wheel' | 'right') => (lit.includes(part) ? MOUSE_COLOURS[part] : C.cream);
  const parts: Parts = [
    polygon(body, C.cream),
    polygon([pt(x0, split), ...topLeft, pt(mid, split)], colour('left')),
    polygon([pt(mid, split), ...topRight, pt(x1, split)], colour('right')),
    line([pt(x0, split), pt(x1, split)], 1, K, 'butt'),
    line([pt(mid, y0), pt(mid, split)], 1, K, 'butt'),
    rect(mid - 1.5, 2, 3, split - 3.5, K, 1.5),
    rect(mid - 0.7, 2.8, 1.4, split - 5.1, colour('wheel'), 0.7),
    loop(body, 1, K),
  ];
  if (gesture === 'wheelUp') for (const y of [0.2, 4.2]) parts.push(polygon([pt(19.5, y), pt(21.9, y + 2.7), pt(17.1, y + 2.7)], C.teal));
  if (gesture === 'drag') parts.push(line([pt(17, 16.5), pt(20, 16.5)], 1, C.gold, 'butt'), polygon([pt(19.2, 14.1), pt(21.9, 16.5), pt(19.2, 18.9)], C.gold));
  return icon(GESTURE_SIZE.w, GESTURE_SIZE.h, parts);
}

/** The arrow from the staff before to the staff after (`HELP_ARROW`, 6 x 5). */
export const HELP_ARROW_SHAPE: SharpIcon = icon(6, 5, [line([pt(0, 2.5), pt(3.4, 2.5)], LINE, W, 'butt'), polygon([pt(2.9, 0), pt(6, 2.5), pt(2.9, 5)], W)]);

const LINE_Y = (place: number) => 18 - 2 * place + 0.5;
const BAR_X = [9.5, 24.5] as const;

/** The mouse's pointer with its tip at (x, y). */
function mousePointer(x: number, y: number): Parts {
  const arrow = [pt(x + 0.3, y + 0.3), pt(x + 0.3, y + 5.2), pt(x + 1.5, y + 4.1), pt(x + 2.6, y + 5.9), pt(x + 3.4, y + 5.5), pt(x + 2.3, y + 3.8), pt(x + 3.9, y + 3.8)];
  return [polygon(arrow, W), loop(arrow, 0.7, K)];
}

/** A strip cell with a note on it (`mouseArt`'s `cellSketch`). */
function cellShape(length: NonNullable<StaffSketch['cell']>): SharpIcon {
  const { x, y, size, noteX, noteY } = CELL_SKETCH;
  const cx = noteX + 0.5, cy = noteY + 0.5;
  return icon(SKETCH_SIZE.w, SKETCH_SIZE.h, [
    rect(x, y, size, size, C.purple, 2), rect(x + 1, y + 1, size - 2, size - 2, C.cream, 1.2),
    head(cx, cy, 2.6, 1.8, K), line([pt(cx + 2.3, cy - 0.4), pt(cx + 2.3, cy - 9.5)], 0.9, K, 'butt'),
    ...(length === 'dottedQuarter' ? [ellipse(cx + 5, cy, 0.9, 0.9, { fill: K })] : []),
    ...mousePointer(x + size - 1, y + size - 5.5),
  ]);
}

/** A sketched staff (`mouseArt`'s `staffSketch`): two bars on parchment, its notes (a lit one blue), the pointer, the lasso's box. */
export function sketchShape(sketch: StaffSketch): SharpIcon {
  if (sketch.cell) return cellShape(sketch.cell);
  const { w, h } = SKETCH_SIZE;
  const parts: Parts = [rect(0, 0, w, h, C.cream)];
  for (let place = 0; place <= 8; place += 2) parts.push(line([pt(1, LINE_Y(place)), pt(w - 1, LINE_Y(place))], 0.7, C.brownLight, 'butt'));
  for (const x of [1.5, 16.5, w - 1.5]) parts.push(line([pt(x, LINE_Y(8) - 0.35), pt(x, LINE_Y(0) + 0.35)], 0.7, C.brownLight, 'butt'));
  if (sketch.boxed) parts.push(loop([pt(0.5, 0.5), pt(w - 0.5, 0.5), pt(w - 0.5, h - 0.5), pt(0.5, h - 0.5)], 1, C.blue));
  for (const note of sketch.notes) {
    const ink = note.lit || sketch.boxed ? C.blue : K;
    const cx = BAR_X[note.bar], y = LINE_Y(note.place);
    parts.push(note.length === 'half' ? ellipse(cx, y, 1.75, 1.15, { stroke: ink, width: 0.8 }) : head(cx, y, 2.3, 1.5, ink));
    parts.push(line([pt(cx + 2.1, y - 0.3), pt(cx + 2.1, Math.max(0.2, y - 8.5))], 0.8, ink, 'butt'));
  }
  if (sketch.pointer) parts.push(...mousePointer(BAR_X[sketch.pointer.bar] + 1.5, LINE_Y(sketch.pointer.place) + 1.5));
  return icon(w, h, parts);
}
