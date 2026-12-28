import { C } from '../pixel/palette';
import { QUARTER_REST_STROKE, smoothPath, type Pt } from '../staff/glyphs';
import { BUTTON_ICONS } from './buttonIcons';
import { EDITOR_ICONS } from './editorIcons';
import { handRight, mirrored, PRACTICE_ICON_SHAPES, quarterNote } from './practiceIcons';
import { ellipse, line, loop, polygon, pt, rect, text, type SharpIcon, type SharpPart } from './shapes';

/**
 * The trainers' and the learning's other pictures as sharp shapes (d338), each in its pixel picture's box and colours: first
 * sight's (`sightArt.ts`, `sight.<id>`), the beat lane's bubble (`laneArt.ts`, `lane.<id>`), the note and rest lengths
 * (`lengthArt.ts`, `note.<id>`, `rest.<id>`), the two pictures of a half-learned piece (`settingArt.ts` `resumeSymbol`,
 * `resume.<choice>`) and the practice bubble's settings with their value under them (`toolArt.ts` `valueIcon`,
 * `<tool>.value.<glyph>`). AX-3 provisional: own shapes.
 */
const W = C.white;
const G = C.gold;
const LG = C.goldLight;
const THIN = 0.9;

type Parts = SharpPart[];
const icon = (width: number, height: number, parts: Parts): SharpIcon => ({ width, height, parts });
const row = (x0: number, x1: number, y: number, colour: number = W, width = THIN): SharpPart => line([pt(x0, y + 0.5), pt(x1 + 1, y + 0.5)], width, colour, 'butt');
const column = (x: number, y0: number, y1: number, colour: number = W, width = THIN): SharpPart => line([pt(x + 0.5, y0), pt(x + 0.5, y1 + 1)], width, colour, 'butt');
const dot = (x: number, y: number, colour: number, r = 0.5): SharpPart => ellipse(x + 0.5, y + 0.5, r, r, { fill: colour });
/** A dotted row: a dot on every second pixel from x0 to x1. */
const dotted = (x0: number, x1: number, y: number, colour: number): Parts => Array.from({ length: Math.floor((x1 - x0) / 2) + 1 }, (_, i) => dot(x0 + 2 * i, y, colour));
const translate = (parts: Parts, dx: number, dy: number): Parts => parts.map((part): SharpPart => {
  const move = (p: Pt) => pt(p.x + dx, p.y + dy);
  switch (part.kind) {
    case 'line': return { ...part, points: part.points.map(move) };
    case 'polygon': return { ...part, points: part.points.map(move), ...(part.holes ? { holes: part.holes.map((h) => h.map(move)) } : {}) };
    case 'rect': return { ...part, x: part.x + dx, y: part.y + dy };
    case 'ellipse': case 'arc': return { ...part, cx: part.cx + dx, cy: part.cy + dy };
    case 'text': return { ...part, x: part.x + dx, top: part.top + dy };
  }
});

/** The staff's sharp from column x (its two strokes and two rising bars), `width` wide and `height` tall. */
const sharpSign = (x: number, width: number, height: number): Parts => [
  line([pt(x + width * 0.3, 0.2), pt(x + width * 0.3, height - 0.2)], 0.8, W, 'butt'), line([pt(x + width * 0.7, 0), pt(x + width * 0.7, height - 0.4)], 0.8, W, 'butt'),
  polygon([pt(x, height * 0.3), pt(x + width, height * 0.2), pt(x + width, height * 0.36), pt(x, height * 0.46)], W),
  polygon([pt(x, height * 0.68), pt(x + width, height * 0.58), pt(x + width, height * 0.74), pt(x, height * 0.84)], W),
];

/** A staff of lines on the pixel rows `rows`, `width` wide. */
const staffRows = (width: number, rows: readonly number[], colour: number = W): Parts => rows.map((y) => row(0, width - 1, y, colour));

/** A gold card over the staff from its left edge, `cols` wide: the cover of first sight. */
const cover = (cols: number): Parts => [...staffRows(10, [0, 2, 4, 6, 8]), rect(0, 1, cols, 7, G)];

const SIGHT: Readonly<Record<string, () => SharpIcon>> = {
  // a die's five
  any: () => icon(9, 9, [loop([pt(0.5, 0.5), pt(8.5, 0.5), pt(8.5, 8.5), pt(0.5, 8.5)], 1, W), ...[[2.5, 2.5], [6.5, 2.5], [4.5, 4.5], [2.5, 6.5], [6.5, 6.5]].map(([x, y]) => ellipse(x!, y!, 0.8, 0.8, { fill: W }))]),
  // two notes apart, a bracket over the gap
  intervals: () => icon(9, 8, [line([pt(0.5, 2), pt(0.5, 0.5), pt(8.5, 0.5), pt(8.5, 2)], 1, W), ellipse(7.4, 3.7, 1.5, 1, { fill: W }), ellipse(1.6, 6.7, 1.5, 1, { fill: W })]),
  // a note on the staff, the middle line parted round its head
  noteOnStaff: () => icon(10, 8, [
    ...[1.5, 7.5].map((y) => line([pt(0, y), pt(10, y)], THIN, W, 'butt')), line([pt(0, 4.5), pt(1.2, 4.5)], THIN, W, 'butt'), line([pt(6.8, 4.5), pt(10, 4.5)], THIN, W, 'butt'),
    ellipse(3.9, 4.6, 2, 1.45, { fill: W }), line([pt(5.6, 0), pt(5.6, 4.4)], THIN, W, 'butt'),
  ]),
  // two eighths under one beam, and a quarter
  rhythm: () => icon(10, 7, [
    rect(1.1, 0, 4.9, 1.2, W),
    ...[1, 5, 9].flatMap((x) => [ellipse(x, 5.95, 1, 0.95, { fill: W }), line([pt(x + 0.55, 0.1), pt(x + 0.55, 5.6)], THIN, W, 'butt')]),
  ]),
  key: () => icon(7, 8, sharpSign(0, 7, 8)),
  chromatic: () => icon(10, 8, [...sharpSign(0, 5, 8), line([pt(6.5, 0), pt(6.5, 8)], 1, W, 'butt'), line([pt(6.5, 4.4), pt(7.8, 3.4), pt(9, 3.6), pt(9.3, 4.6), pt(8.4, 6.1), pt(6.7, 7.4)], 1, W)]),
  coverNone: () => icon(10, 9, staffRows(10, [0, 2, 4, 6, 8])),
  coverBeat: () => icon(10, 9, cover(3)),
  coverBar: () => icon(10, 9, cover(6)),
  // the pulse: a beat line with one peak
  pulse: () => icon(10, 6, [line(smoothPath([pt(0.5, 3.4), pt(1.5, 4.5), pt(2.6, 4.4), pt(3.6, 3.3), pt(4.6, 1.4), pt(5.5, 0.5), pt(6.4, 1.4), pt(7.4, 3.3), pt(8.5, 4.5), pt(9.5, 3.4)], 4), THIN, W)]),
  // recovery: an arrow down, then up again
  recovery: () => icon(10, 6, [line([pt(0.6, 0.6), pt(3.5, 5.3), pt(8.2, 1.7)], 1, W), polygon([pt(6.4, 0.2), pt(9.9, 0.1), pt(9.8, 3.6)], W)]),
  // an eye: its lids and the iris
  eye: () => icon(10, 7, [loop([...smoothPath([pt(0.4, 3.5), pt(2.4, 1.4), pt(5, 0.6), pt(7.6, 1.4), pt(9.6, 3.5)], 4), ...smoothPath([pt(9.6, 3.5), pt(7.6, 5.6), pt(5, 6.4), pt(2.4, 5.6), pt(0.4, 3.5)], 4).slice(1, -1)], THIN, W), ellipse(5, 3.5, 1.4, 1.4, { fill: W })]),
  // a ruler
  baseline: () => icon(10, 5, [loop([pt(0.5, 0.5), pt(9.5, 0.5), pt(9.5, 4.5), pt(0.5, 4.5)], 1, W), ...[2, 4, 6, 8].map((x, i) => line([pt(x + 0.5, 0.5), pt(x + 0.5, i % 2 === 0 ? 2.6 : 1.8)], 0.8, W, 'butt'))]),
  // a fresh sheet with its corner turned
  newPassage: () => icon(8, 9, [
    loop([pt(0.5, 0.5), pt(4.5, 0.5), pt(7.5, 3), pt(7.5, 8.5), pt(0.5, 8.5)], 1, W), line([pt(4.5, 0.5), pt(4.5, 3), pt(7.5, 3)], THIN, W),
    line([pt(2, 4.5), pt(6, 4.5)], 0.8, W, 'butt'), line([pt(2, 6.5), pt(6, 6.5)], 0.8, W, 'butt'),
  ]),
  level: () => PRACTICE_ICON_SHAPES['tool.steps']!(),
  // bars: a bar line, a space, a bar line
  bars: () => icon(9, 7, [0, 4, 8].map((x) => column(x, 0, 6, W, 1))),
};

const LINE: SharpPart[] = [...staffRows(13, [1, 3, 5, 7]), column(6, 0, 8, LG, 1)];
const FRAME: SharpPart[] = [loop([pt(0.5, 0.5), pt(12.5, 0.5), pt(12.5, 8.5), pt(0.5, 8.5)], 1, LG), ...[2, 4, 6].map((y) => line([pt(2.5, y + 0.5), pt(10.5, y + 0.5)], THIN, W, 'butt'))];
const STRUCK: SharpPart = line([pt(0.6, 8.4), pt(12.4, 0.6)], 1, C.red);

const LANE: Readonly<Record<string, () => SharpIcon>> = {
  above: () => icon(13, 8, [...dotted(0, 12, 0, LG), ...staffRows(13, [3, 5, 7])]),
  between: () => icon(13, 9, [...staffRows(13, [0, 2, 6, 8]), ...dotted(0, 12, 4, LG)]),
  ghost: () => icon(13, 6, dotted(0, 12, 3, LG)),
  beat: () => icon(13, 3, [...[1, 6, 11].map((x) => ellipse(x, 1, 1, 1, { fill: LG })), ...[2, 4, 7, 9, 12].map((x) => dot(x, 2, C.dim, 0.45))]),
  top: () => icon(8, 9, [...quarterNote(2.1, 4.4, 0, W, { rx: 2.1, ry: 1.3 }), ellipse(2, 8, 1, 0.95, { fill: LG })]),
  bottom: () => icon(8, 9, [ellipse(2, 1, 1, 0.95, { fill: LG }), ellipse(2.1, 4.4, 2.1, 1.3, { fill: W }), line([pt(3.75, 4.6), pt(3.75, 9)], THIN, W, 'butt')]),
  // a tall wave over the lane, a gold line up its side
  height: () => icon(14, 8, [column(0, 0, 7, LG, 1), line(smoothPath([pt(1.6, 7.4), pt(3.6, 5), pt(5.6, 2), pt(7.5, 0.6), pt(9.4, 2), pt(11.4, 5), pt(13.4, 7.4)], 4), THIN, W)]),
  // a wide wave, a gold line along its foot
  reach: () => icon(13, 9, [
    line(smoothPath([pt(0.5, 4.5), pt(2.5, 2.2), pt(4.5, 1), pt(6.5, 0.5), pt(8.5, 1), pt(10.5, 2.2), pt(12.5, 4.5)], 4), THIN, W),
    row(0, 12, 7, LG, 1), column(0, 6, 8, LG, 1), column(12, 6, 8, LG, 1),
  ]),
  // a lane whose dots grow from faint to strong, and the wave alone over its lane: the two groups of sliders
  dots: () => icon(13, 5, [...dotted(0, 12, 2, C.dim), ellipse(5.2, 2.5, 1.2, 1.2, { fill: W }), ellipse(10.4, 2.5, 2.4, 2.4, { fill: LG })]),
  wave: () => icon(13, 7, [line(smoothPath([pt(0.5, 4.6), pt(2.6, 4.2), pt(4.4, 2), pt(6.5, 0.6), pt(8.6, 2), pt(10.4, 4.2), pt(12.5, 4.6)], 4), THIN, W), ...dotted(0, 12, 6, LG)]),
  // the lane with an arrow up and an arrow down
  move: () => icon(13, 9, [
    ...dotted(0, 12, 4, W),
    line([pt(6.5, 0.5), pt(6.5, 3.6)], THIN, LG), line([pt(4.6, 2.4), pt(6.5, 0.5), pt(8.4, 2.4)], THIN, LG),
    line([pt(6.5, 5.4), pt(6.5, 8.5)], THIN, LG), line([pt(4.6, 6.6), pt(6.5, 8.5), pt(8.4, 6.6)], THIN, LG),
  ]),
  // a note with light round its head
  blink: () => icon(10, 9, [...quarterNote(5, 4.6, 0, W, { rx: 2.4, ry: 1.5 }), ...[[0, 0], [2, 1], [0, 3], [9, 5], [0, 7], [8, 7], [3, 8], [6, 8]].map(([x, y]) => dot(x!, y!, LG, 0.5))]),
  // the lanes, the next one lit, an arrow down to it
  next: () => icon(13, 6, [...dotted(0, 12, 0, W), ...dotted(0, 6, 3, LG), line([pt(10.5, 0.8), pt(10.5, 3)], THIN, LG, 'butt'), polygon([pt(9, 2.9), pt(12, 2.9), pt(10.5, 4.8)], LG), ...dotted(0, 12, 5, W)]),
  // a lane and a plus
  add: () => icon(13, 7, [line([pt(9.5, 0.2), pt(9.5, 4.8)], 1, LG, 'butt'), line([pt(7.2, 2.5), pt(11.8, 2.5)], 1, LG, 'butt'), ...dotted(0, 12, 6, W)]),
  // a staff with the moving line through it, and a staff in its lit frame; each struck through while off
  line: () => icon(13, 9, LINE),
  lineOff: () => icon(13, 9, [...LINE, STRUCK]),
  flash: () => icon(13, 9, FRAME),
  flashOff: () => icon(13, 9, [...FRAME, STRUCK]),
};

/** An eighth's flag from the top of a stem at x. */
const flag = (x: number, y: number, length = 4.6): SharpPart => line(smoothPath([pt(x, y), pt(x + 1.2, y + length * 0.25), pt(x + 2.5, y + length * 0.6), pt(x + 2.7, y + length)], 4), THIN, W);

const NOTE: Readonly<Record<string, () => SharpIcon>> = {
  whole: () => icon(7, 4, [ellipse(3.5, 2, 2.9, 1.45, { stroke: W, width: 1.1 })]),
  half: () => icon(6, 10, [ellipse(2.3, 8.4, 1.55, 1, { stroke: W, width: 0.9 }), line([pt(5.4, 8.2), pt(5.4, 0)], THIN, W, 'butt')]),
  dottedHalf: () => icon(8, 10, [ellipse(2.3, 8.4, 1.55, 1, { stroke: W, width: 0.9 }), line([pt(5.4, 8.2), pt(5.4, 0)], THIN, W, 'butt'), dot(7, 8, W, 0.5)]),
  quarter: () => icon(5, 10, quarterNote(2.1, 8.4, 0)),
  dottedQuarter: () => icon(7, 10, [...quarterNote(2.1, 8.4, 0), dot(6, 8, W, 0.5)]),
  eighth: () => icon(8, 10, [...quarterNote(2.1, 8.4, 0), flag(4.1, 0.5)]),
  dottedEighth: () => icon(10, 10, [...quarterNote(2.1, 8.4, 0), flag(4.1, 0.5), dot(9, 8, W, 0.5)]),
  sixteenth: () => icon(8, 10, [...quarterNote(2.1, 8.4, 0), flag(4.1, 0.5, 3.2), flag(4.1, 2.5, 3.6)]),
};

/** The quarter rest of the staff fitted into the box from (x0, y0) to (x1, y1). */
const quarterRest = (x0: number, y0: number, x1: number, y1: number): SharpPart => {
  const xs = QUARTER_REST_STROKE.map((p) => p.x), ys = QUARTER_REST_STROKE.map((p) => p.y);
  const [minX, maxX, minY, maxY] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  return line(QUARTER_REST_STROKE.map((p) => pt(x0 + ((p.x - minX) / (maxX - minX)) * (x1 - x0), y0 + ((p.y - minY) / (maxY - minY)) * (y1 - y0))), 1.1, W);
};
/** An eighth rest: its blob at (x, y) and its stem slanting down to the left to `bottom`. */
const eighthRest = (x: number, y: number, bottom: number): Parts => [ellipse(x + 1.1, y + 1, 1.1, 0.95, { fill: W }), line([pt(x + 1.3, y + 1.6), pt(x + 3, y + 1.5), pt(x + 4.3, y + 0.5)], THIN, W), line([pt(x + 4.2, y + 0.8), pt(x + 1.6, bottom)], THIN, W)];

const REST: Readonly<Record<string, () => SharpIcon>> = {
  whole: () => icon(9, 3, [row(0, 8, 0, W, 1), rect(2, 1, 5, 2, W)]),
  half: () => icon(9, 3, [rect(2, 0, 5, 2, W), row(0, 8, 2, W, 1)]),
  dottedHalf: () => icon(11, 3, [rect(2, 0, 5, 2, W), row(0, 8, 2, W, 1), dot(9, 1, W, 0.5)]),
  quarter: () => icon(5, 10, [quarterRest(0.7, 0.6, 4.3, 9.4)]),
  dottedQuarter: () => icon(7, 10, [quarterRest(0.7, 0.6, 4.3, 9.4), dot(6, 4, W, 0.5)]),
  eighth: () => icon(5, 7, eighthRest(0, 0, 6.5)),
  dottedEighth: () => icon(7, 7, [...eighthRest(0, 0, 6.5), dot(6, 2, W, 0.5)]),
  sixteenth: () => icon(7, 9, [...eighthRest(2, 0, 8.5), ellipse(1.1, 4, 1.1, 0.95, { fill: W }), line([pt(1.3, 4.6), pt(3, 4.5), pt(4.1, 3.6)], THIN, W)]),
};

/** The resume pictures' size and their staff, as `settingArt.ts` draws them. */
const RESUME_W = 50;
const RESUME_H = 30;
const RESUME_TOP = 12;
const INK = C.ink;
const resumeNote = (x: number, y: number, colour: number = INK): Parts => [ellipse(x + 1, y + 0.5, 1.95, 1.5, { fill: colour }), line([pt(x + 2.6, y + 0.5), pt(x + 2.6, y - 7)], 0.65, colour, 'butt')];

function resumeShape(choice: 'continue' | 'over'): SharpIcon {
  const parts: Parts = [rect(0, 0, RESUME_W, RESUME_H, C.cream)];
  for (let i = 0; i < 5; i++) parts.push(row(1, RESUME_W - 2, RESUME_TOP + 3 * i, INK, 0.6));
  const middle = 25;
  for (const x of [1, middle, RESUME_W - 2]) parts.push(column(x, RESUME_TOP, RESUME_TOP + 12, INK, 0.65));
  const learned = choice === 'continue' ? G : INK;
  parts.push(...resumeNote(5, RESUME_TOP + 9, learned), ...resumeNote(11, RESUME_TOP + 6, learned), ...resumeNote(17, RESUME_TOP + 3, learned));
  if (choice === 'continue') {
    // the bookmark stuck in at the bar line where the learning stopped, its tail notched; a thick arrow onward
    const arrow = [pt(30, 16.6), pt(40.5, 16.6), pt(40.5, 13), pt(46, 18.5), pt(40.5, 24), pt(40.5, 20.4), pt(30, 20.4)];
    parts.push(
      polygon([pt(23, 0), pt(28, 0), pt(28, 16), pt(25.5, 14), pt(23, 16)], C.red), line([pt(27.5, 0), pt(27.5, 14)], 1, C.redDark, 'butt'),
      loop(arrow, 2, C.cream), polygon(arrow, C.blue),
    );
    return icon(RESUME_W, RESUME_H, parts);
  }
  parts.push(...resumeNote(30, RESUME_TOP + 6), ...resumeNote(36, RESUME_TOP + 9), ...resumeNote(42, RESUME_TOP + 6));
  // an arrow from the final bar line arching back over the music down onto the first note
  const back = [pt(48, 12), pt(48, 4), pt(47.4, 2.6), pt(46, 2), pt(7.5, 2), pt(6.1, 2.6), pt(5.5, 4), pt(5.5, 9.5)];
  const head = [pt(1.4, 9.2), pt(9.6, 9.2), pt(5.5, 13.4)];
  parts.push(line(back, 3, C.cream), line(back, 2, C.blue), loop(head, 1.2, C.cream), polygon(head, C.blue));
  return icon(RESUME_W, RESUME_H, parts);
}

/** The value glyphs `valueIcon` writes under a setting's picture: 3 pixels wide, 5 tall. */
function valueGlyph(value: string, cx: number, y: number): Parts {
  switch (value) {
    case 'x': return [line([pt(cx - 1.2, y + 0.8), pt(cx + 1.2, y + 4.2)], THIN, W), line([pt(cx + 1.2, y + 0.8), pt(cx - 1.2, y + 4.2)], THIN, W)];
    case 'v': return [line([pt(cx - 1.3, y + 2.8), pt(cx - 0.3, y + 4.3), pt(cx + 1.3, y + 0.6)], THIN, W)];
    case '-': return [line([pt(cx - 1.5, y + 2.5), pt(cx + 1.5, y + 2.5)], THIN, W, 'butt')];
    case '#': return [
      line([pt(cx - 0.7, y + 0.3), pt(cx - 0.7, y + 4.7)], 0.8, W, 'butt'), line([pt(cx + 0.7, y + 0.3), pt(cx + 0.7, y + 4.7)], 0.8, W, 'butt'),
      line([pt(cx - 1.5, y + 1.6), pt(cx + 1.5, y + 1.6)], 0.8, W, 'butt'), line([pt(cx - 1.5, y + 3.4), pt(cx + 1.5, y + 3.4)], 0.8, W, 'butt'),
    ];
    default: return [text(value, cx, value.length > 1 ? y + 0.4 : y, value.length > 1 ? 4.2 : 5, W)];
  }
}

/** The settings of the practice bubble that `valueIcon` writes a value under, and every glyph it may write. */
const VALUED = ['tool.handsPair', 'tool.staff', 'tool.barNumbers', 'tool.scoreNumber', 'tool.follow', 'tool.steps', 'tool.markers', 'tool.speed', 'tool.click', 'tool.insertBars', 'tool.clickSound'] as const;
const VALUE_GLYPHS = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9', '-', 'x', 'v', '#', 'A', '100', '75', '50'] as const;

function valued(base: SharpIcon, value: string): SharpIcon {
  const width = Math.max(base.width, 4 * value.length - 1);
  return icon(width, base.height + 6, [...translate([...base.parts], Math.floor((width - base.width) / 2), 0), ...valueGlyph(value, width / 2, base.height + 1)]);
}

/** The two hands side by side, each a good two thirds of the one alone. */
function smallHands(): Parts {
  const k = 0.65, small = handRight().map((part): SharpPart => {
    const by = (p: Pt) => pt(p.x * k, p.y * k);
    return part.kind === 'line' ? { ...part, points: part.points.map(by), width: part.width * k } : part.kind === 'polygon' ? { ...part, points: part.points.map(by) } : part;
  });
  return [...mirrored(6.7, small), ...translate(small, 7.3, 0)];
}

export const TRAINER_ICON_SHAPES: Readonly<Record<string, () => SharpIcon>> = {
  // the beats' numbers under a rhythm (ft_1_78)
  'rhythm.numbers': () => icon(11, 5, [text('123', 5.5, 0.3, 4.4, W)]),
  // three bar lines on the rhythm's one line: how many bars it has
  'rhythm.bars': () => icon(11, 5, [row(0, 10, 2, W), ...[0.5, 5.5, 10.5].map((x) => line([pt(x, 0), pt(x, 5)], 1, W, 'butt'))]),
  // both hands, small enough for one button; by turns an arrow leads from one to the other
  'rhythm.both': () => icon(14, 7, smallHands()),
  'rhythm.turns': () => icon(14, 10, [...smallHands(), line([pt(3, 8.5), pt(10, 8.5)], 0.9, W), polygon([pt(9.3, 7.1), pt(11.5, 8.5), pt(9.3, 9.9)], W)]),
  ...Object.fromEntries(Object.entries(SIGHT).map(([id, shape]) => [`sight.${id}`, shape])),
  ...Object.fromEntries(Object.entries(LANE).map(([id, shape]) => [`lane.${id}`, shape])),
  ...Object.fromEntries(Object.entries(NOTE).map(([id, shape]) => [`note.${id}`, shape])),
  ...Object.fromEntries(Object.entries(REST).map(([id, shape]) => [`rest.${id}`, shape])),
  'resume.continue': () => resumeShape('continue'),
  'resume.over': () => resumeShape('over'),
  ...Object.fromEntries(VALUED.flatMap((id) => VALUE_GLYPHS.map((value) => [`${id}.value.${value}`, () => valued((PRACTICE_ICON_SHAPES[id] ?? BUTTON_ICONS[id] ?? EDITOR_ICONS[id])!(), value)]))),
};
