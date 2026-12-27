import type { NotePalette } from '../../../core/layout/noteColours';
import { C, NOTE_PALETTE_ART } from '../pixel/palette';
import { smoothPath, type Pt } from '../staff/glyphs';
import { arc, ellipse, line, loop, polygon, pt, rect, scaleParts, text, type SharpIcon, type SharpPart } from './shapes';

/**
 * The practice screen's, the score screens' and the trainers' button icons as sharp shapes (d338), in the one flat set of
 * `iconShapes.ts`: each in its pixel icon's box (`toolArt.ts` `TOOL_ICONS`) and colours, white for the buttons to tint, a
 * line a pixel and a little more. Drawn for this project after the pixel icons (AX-3 provisional: own shapes over a pack).
 * The ids are the pixel set's (`tool.<id>`).
 */
const W = C.white;
const K = C.ink;
const G = C.gold;
/** The weight of a drawn line. */
const LINE = 1.1;
/** A thin line: a staff line, a line of writing. */
const THIN = 0.9;
/**
 * A shape as wide as its half widths say on both sides of a straight axis, from `at` along `towards` (radians): each step is
 * how far along the axis and how far out to a side, joined by smooth curves.
 */
function turned(at: Pt, towards: number, steps: readonly (readonly [number, number])[]): Pt[] {
  const [dx, dy] = [Math.cos(towards), Math.sin(towards)];
  const side = smoothPath(steps.map(([along, out]) => pt(along, out)), 6);
  const place = (along: number, out: number) => pt(at.x + along * dx - out * dy, at.y + along * dy + out * dx);
  return [...side.map((p) => place(p.x, p.y)), ...side.map((p) => place(p.x, -p.y)).reverse()];
}
const GUITAR_TAIL = pt(1.2, 8.8), GUITAR_LEAN = -0.25 * Math.PI;
/** A guitar lying aslant: the body of one piece with its waist, the sound hole and the bridge cut out of it, a thin neck and the head. */
const GUITAR: readonly SharpPart[] = [
  {
    kind: 'polygon', fill: W,
    points: turned(GUITAR_TAIL, GUITAR_LEAN, [[0, 0], [0.15, 1.5], [1, 2.55], [2.3, 2.7], [3.6, 2.2], [4.5, 1.75], [5.4, 1.95], [6.4, 2], [7.2, 1.4], [7.5, 0]]),
    holes: [turned(GUITAR_TAIL, GUITAR_LEAN, [[4.1, 0], [4.35, 0.75], [5, 1], [5.65, 0.75], [5.9, 0]]), turned(GUITAR_TAIL, GUITAR_LEAN, [[1.5, 0], [1.5, 1.3], [2.2, 1.3], [2.2, 0]])],
  },
  line([pt(6.2, 3.8), pt(8.6, 1.4)], 1, W, 'butt'),
  line([pt(8.2, 1.8), pt(9.4, 0.6)], 1.7, W, 'butt'),
];

type Parts = SharpPart[];
const icon = (width: number, height: number, parts: Parts): SharpIcon => ({ width, height, parts });

/** A pixel row `row` from column x0 to x1 (both in) as a line through its middle. */
const row = (x0: number, x1: number, y: number, width = THIN, colour: number = W): SharpPart => line([pt(x0, y + 0.5), pt(x1 + 1, y + 0.5)], width, colour, 'butt');
/** A pixel column `x` from row y0 to y1 (both in) as a line through its middle. */
const column = (x: number, y0: number, y1: number, width = THIN, colour: number = W): SharpPart => line([pt(x + 0.5, y0), pt(x + 0.5, y1 + 1)], width, colour, 'butt');

/** A quarter note: its head centred at (cx, cy), its stem up on the right to `top`. */
export const quarterNote = (cx: number, cy: number, top: number, colour: number = W, { rx = 2, ry = 1.4, open = false } = {}): Parts => [
  open ? ellipse(cx, cy, rx - 0.45, ry - 0.45, { stroke: colour, width: 0.9 }) : ellipse(cx, cy, rx, ry, { fill: colour }),
  line([pt(cx + rx - 0.45, cy - 0.2), pt(cx + rx - 0.45, top)], 0.9, colour, 'butt'),
];

/** The four colours of a note palette as patches, as the pixel icon has them (`toolArt.ts`). */
function patches(palette: NotePalette): SharpIcon {
  const { right, retried, mistimed, wrong } = NOTE_PALETTE_ART[palette];
  return icon(13, 10, [rect(0, 0, 13, 10, C.cream, 1), rect(1, 1, 5, 3.5, right, 0.6), rect(7, 1, 5, 3.5, retried, 0.6), rect(1, 5.5, 5, 3.5, mistimed, 0.6), rect(7, 5.5, 5, 3.5, wrong, 0.6)]);
}

/** An arrow along a row from x0 to its tip at x1, its head `half` high each way. */
const arrowRight = (x0: number, x1: number, y: number, half: number, colour: number = W): Parts => [
  line([pt(x0, y), pt(x1 - half, y)], LINE, colour, 'butt'),
  polygon([pt(x1 - half * 1.2, y - half), pt(x1, y), pt(x1 - half * 1.2, y + half)], colour),
];

/** A capital in the shipped font, its capitals `cap` tall from `top`, centred on `x`. */
const letter = (value: string, x: number, top: number, cap: number, colour: number = W): SharpPart => text(value, x, top, cap, colour);

/** The loop of start over: round from its foot, over the top and down into its head at the right. */
const repeatLoop = (): Parts => [
  line(smoothPath([pt(6.8, 7.2), pt(2.6, 7.2), pt(0.8, 5.3), pt(0.8, 2.7), pt(2.6, 0.9), pt(8.2, 0.9), pt(10.2, 2.3), pt(10.5, 3.9)], 6), LINE, W),
  polygon([pt(8, 3.7), pt(13, 3.7), pt(10.5, 6.8)], W),
];

/** Rising bars, `level` of the five at their height and the rest a stub. */
const volume = (level: number): Parts => [0, 1, 2, 3, 4].map((i) => { const h = i < level ? 2 + 2 * i : 1; return rect(2.55 * i, 10 - h, 1.8, h, W, 0.3); });
/** The same bars with a minus or a plus in the corner they leave free. */
const step = (level: number, plus: boolean): Parts => [...volume(level), rect(0, 2, 5, 1.2, W, 0.3), ...(plus ? [rect(1.9, 0.1, 1.2, 5, W, 0.3)] : [])];

/** The hourglass of Wait and of the deadline, its glass between two plates. */
const hourglass = (width: number, height: number, sand: number): Parts => {
  const mid = height / 2, right = width - 0.9;
  return [
    rect(0, 0, width, 1.1, W, 0.3), rect(0, height - 1.1, width, 1.1, W, 0.3),
    loop([pt(0.9, 1.1), pt(right, 1.1), pt(width / 2 + 0.4, mid), pt(right, height - 1.1), pt(0.9, height - 1.1), pt(width / 2 - 0.4, mid)], THIN, W),
    polygon([pt(width / 2 - 1.6, height - 1.4), pt(width / 2 + 1.6, height - 1.4), pt(width / 2, height - 3)], sand),
  ];
};

/** The running note of Tempo: a note and an arrow running on from it, the note in `noteColour`. */
const runningNote = (noteColour: number, arrowY: number, height: number): Parts => [
  ...quarterNote(2.3, height - 1.6, 0, noteColour, { rx: 2.2 }),
  ...arrowRight(6.3, 13.9, arrowY, 2.6),
];

/** An open hand seen from above, palm down, its thumb on the left. */
export const handRight = (): Parts => [
  ...[3.5, 5.5, 7.5].map((x) => line([pt(x, 0.7), pt(x, 5)], 1.25, W)),
  line([pt(9.35, 1.7), pt(9.35, 5)], 1.2, W),
  line([pt(1.1, 3.6), pt(2.4, 6.4)], 1.25, W),
  polygon([pt(2.3, 4.6), pt(10, 4.6), pt(9.7, 8.2), pt(8.8, 10), pt(3.2, 10), pt(2.2, 7.2)], W),
];

/** Two white piano keys with the black one between them, and a lightbulb beside: an outline while off, gold while on (ft_Y_06). */
const keyAndBulb = (on: boolean): Parts => [
  rect(0, 0.2, 3.2, 9.6, W, 0.4), rect(3.8, 0.2, 3.2, 9.6, W, 0.4), rect(2.1, 0, 2.8, 5.8, K, 0.3),
  on ? ellipse(10.3, 3.2, 2.7, 2.7, { fill: G }) : ellipse(10.3, 3.2, 2.25, 2.25, { stroke: W, width: 0.9 }),
  rect(9.1, 6.2, 2.4, 0.9, W, 0.2), rect(9.5, 7.5, 1.6, 0.8, W, 0.3),
];

/** `parts` mirrored left to right in a box `width` wide. */
export const mirrored = (width: number, parts: Parts): Parts => parts.map((part): SharpPart => {
  const flip = (p: Pt) => pt(width - p.x, p.y);
  switch (part.kind) {
    case 'line': return { ...part, points: part.points.map(flip) };
    case 'polygon': return { ...part, points: part.points.map(flip), ...(part.holes ? { holes: part.holes.map((h) => h.map(flip)) } : {}) };
    case 'rect': return { ...part, x: width - part.x - part.w };
    case 'ellipse': return { ...part, cx: width - part.cx };
    case 'arc': return { ...part, cx: width - part.cx, from: Math.PI - part.to, to: Math.PI - part.from };
    case 'text': return { ...part, x: width - part.x };
  }
});

/** Five staff lines `gap` rows apart, the first at row `top`. */
const lines = (width: number, rows: readonly number[]): Parts => rows.map((y) => row(0, width - 1, y));

/** Four arrows at the corners, pointing out (`out`) or in. */
const corners = (out: boolean): Parts => {
  const one = (sx: number, sy: number): Parts => {
    const at = (x: number, y: number) => pt(5 + sx * (5 - x), 5 + sy * (5 - y));
    return out
      ? [line([at(0.8, 3.6), at(0.8, 0.8), at(3.6, 0.8)], LINE, W), line([at(0.8, 0.8), at(3.6, 3.6)], LINE, W)]
      : [line([at(0.7, 0.7), at(3.6, 3.6)], LINE, W), line([at(1.2, 3.6), at(3.6, 3.6), at(3.6, 1.2)], LINE, W)];
  };
  return [...one(1, 1), ...one(-1, 1), ...one(1, -1), ...one(-1, -1)];
};

/** The page arrow: a shaft and a head pointing down. */
const pageDown = (): Parts => [rect(3, 0, 3, 4, W), polygon([pt(0, 3.2), pt(9, 3.2), pt(4.5, 8)], W)];

/** The three voices of a chord from column `x`, `w` long, in a picture of how a backing is played. */
const chordAt = (x: number, w: number): Parts => [0, 2.5, 5].map((y) => rect(x, y, w, 1.3, W, 0.5));

/** The picture of `barsAgainIcon` by its id: the loop, and under it the bars' numbers, smaller when they are long; null for any other id. */
export function barsAgainPicture(id: string): SharpIcon | null {
  const bars = /^tool\.barsAgain\.(\d+(?:-\d+)?)$/.exec(id)?.[1];
  if (bars === undefined) return null;
  return icon(18, 14, [...scaleParts(repeatLoop(), 1, pt(0, 0), pt(3, 0)), letter(bars, 9, 9, Math.min(4.8, 20 / bars.length))]);
}

/** The open ring of the letter C, from its lower end round the left to its upper end. */
const NAME_ARC = [0.25 * Math.PI, 1.75 * Math.PI] as const;

export const PRACTICE_ICON_SHAPES: Readonly<Record<string, () => SharpIcon>> = {
  // the play modes (core_01): Wait's hourglass, Tempo's running note, the note under a fermata that waits, the gold first note
  'tool.wait': () => icon(7, 7, hourglass(7, 7, W)),
  'tool.tempo': () => icon(14, 10, runningNote(W, 4.5, 10)),
  'tool.tempoFirstNote': () => icon(14, 10, runningNote(G, 4.5, 10)),
  'tool.follow': () => icon(14, 10, [
    ...quarterNote(2.3, 8.4, 0, W, { rx: 2.2 }),
    ...arrowRight(6.3, 13.9, 6.5, 2.2),
    arc(9.5, 3.4, 2.6, Math.PI, 2 * Math.PI, 1, G),
    ellipse(9.5, 2.6, 0.65, 0.65, { fill: G }),
  ]),
  'tool.autoReset': () => icon(13, 8, [...repeatLoop(), letter('2', 4.6, 2.3, 4.4)]),
  'tool.repeat': () => icon(13, 8, repeatLoop()),
  // the metronome: its gold body on a dark foot, the rod across it
  'tool.click': () => icon(9, 10, [
    polygon([pt(3.1, 1), pt(5.3, 1), pt(7.9, 9), pt(1.1, 9)], G),
    rect(1.3, 7.3, 6.4, 1.4, C.goldDark),
    loop([pt(3.1, 1), pt(5.3, 1), pt(7.9, 9), pt(1.1, 9)], 1, K),
    line([pt(3.8, 7.2), pt(7.9, 1.4)], 1, K),
  ]),
  // a section: A, a bar line, an arrow, a bar line, B
  'tool.section': () => icon(18, 9, [letter('A', 1.9, 2.2, 4.6), column(4, 0, 8, 1), ...arrowRight(6, 11.2, 4.5, 1.6), column(13, 0, 8, 1), letter('B', 16.1, 2.2, 4.6)]),
  'tool.sectionShort': () => icon(13, 5, [letter('A', 1.75, 0.4, 4.2), ...arrowRight(4.4, 9.2, 2.5, 1.5), letter('B', 11.25, 0.4, 4.2)]),
  'tool.noteNames': () => icon(5, 10, quarterNote(2.1, 8.4, 0)),
  // the note drill (ft_1_51): a card with a note head, a second card behind it
  'tool.drill': () => icon(9, 9, [
    line([pt(3.5, 2), pt(3.5, 0.5), pt(8.5, 0.5), pt(8.5, 6.5), pt(6, 6.5)], THIN, W, 'butt'),
    loop([pt(0.5, 2.5), pt(5.5, 2.5), pt(5.5, 8.5), pt(0.5, 8.5)], THIN, W),
    ellipse(3, 5.8, 1.5, 1.1, { fill: W }),
  ]),
  'tool.noteNamesOn': () => icon(10, 10, [...quarterNote(2.1, 8.4, 0), letter('C', 8.25, 5.2, 4.2)]),
  // how strong the reading helps stand: the name's stroke thick, thin or in dots
  'tool.helpFull': () => icon(11, 9, [...quarterNote(2.1, 7.5, 0), arc(8.5, 5.9, 1.7, ...NAME_ARC, 1.6, W)]),
  'tool.helpSoft': () => icon(11, 9, [...quarterNote(2.1, 7.5, 0), arc(8.5, 5.9, 1.9, ...NAME_ARC, 0.7, W)]),
  'tool.helpFaint': () => icon(11, 9, [...quarterNote(2.1, 7.5, 0), ...[0, 1, 2, 3, 4].map((i) => {
    const at = NAME_ARC[0] + ((NAME_ARC[1] - NAME_ARC[0]) * i) / 4;
    return ellipse(8.5 + 1.95 * Math.cos(at), 5.9 + 1.95 * Math.sin(at), 0.42, 0.42, { fill: W });
  })]),
  // three fingers in skin with their numbers, outlined in ink
  'tool.fingers': () => icon(13, 10, [
    rect(0, 0.2, 13, 9.8, K, 1.6),
    ...[1, 5, 9].map((x) => rect(x, 1, 3, 7.8, C.skin, 1)),
    rect(1, 6.2, 11, 2.8, C.skin, 0.8),
    ...['1', '2', '3'].map((d, i) => letter(d, 2.5 + 4 * i, 2, 4.4, K)),
  ]),
  'tool.listenRepeat': () => icon(13, 8, [
    line(smoothPath([pt(1.2, 3.4), pt(1.7, 1.6), pt(3.4, 0.7), pt(5.2, 1.1), pt(6, 2.6), pt(5.6, 4.2), pt(4.5, 5.2), pt(4.1, 6.4), pt(3, 7.2), pt(1.9, 6.9)], 6), LINE, W),
    line(smoothPath([pt(2.9, 3.6), pt(3.3, 2.5), pt(4.3, 2.6), pt(4.4, 3.6)], 4), 0.8, W),
    arc(10.4, 3.4, 1.8, 0.15 * Math.PI, 1.75 * Math.PI, THIN, W),
    polygon([pt(11.1, 2), pt(13, 3.3), pt(11.1, 4.4)], W),
  ]),
  'tool.steps': () => icon(10, 6, [polygon([pt(1, 6), pt(1, 4), pt(4, 4), pt(4, 2), pt(7, 2), pt(7, 0), pt(10, 0), pt(10, 6)], W)]),
  // four bars rising, the last one gold: the latest plays
  'tool.statsPane': () => icon(11, 9, [rect(0, 6, 2, 2, W, 0.3), rect(3, 4, 2, 4, W, 0.3), rect(6, 2, 2, 6, W, 0.3), rect(9, 0, 2, 8, G, 0.3), rect(0, 8.1, 11, 0.9, W)]),
  'tool.bookOpen': () => icon(11, 8, [
    loop([pt(0.6, 7.4), pt(0.6, 1.3), pt(2.4, 0.6), pt(5.5, 1.6), pt(8.6, 0.6), pt(10.4, 1.3), pt(10.4, 7.4)], 1, W),
    line([pt(5.5, 1.6), pt(5.5, 7.4)], 1, W),
    ...[3.5, 5.5].flatMap((y) => [line([pt(2, y), pt(4, y)], 0.8, W), line([pt(7, y), pt(9, y)], 0.8, W)]),
  ]),
  // a bookmark with a note on it
  'tool.songs': () => icon(9, 10, [
    loop([pt(0.6, 0.6), pt(8.4, 0.6), pt(8.4, 9.3), pt(4.5, 7.2), pt(0.6, 9.3)], 1, W),
    ellipse(3.6, 5.3, 1.3, 0.9, { fill: W }), line([pt(4.6, 5.1), pt(4.6, 1.8)], 0.8, W, 'butt'), line([pt(4.6, 1.9), pt(5.8, 2.8), pt(6.1, 3.8)], 0.8, W),
  ]),
  'tool.handRight': () => icon(10, 10, handRight()),
  'tool.handLeft': () => icon(10, 10, mirrored(10, handRight())),
  // the left hand and the right side by side, each as big as one alone
  'tool.handsPair': () => icon(20, 10, [...mirrored(10, handRight()), ...mirrored(20, mirrored(10, handRight()))]),
  // two small hands side by side
  'tool.handsBoth': () => icon(12, 4, [
    rect(1.2, 0.9, 3.8, 3.1, W, 1), line([pt(0.6, 0.6), pt(1.1, 2)], 0.9, W), line([pt(2.5, 0.5), pt(2.5, 1.5)], 0.9, W), line([pt(4, 0.5), pt(4, 1.5)], 0.9, W),
    rect(7, 0.9, 3.8, 3.1, W, 1), line([pt(11.4, 0.6), pt(10.9, 2)], 0.9, W), line([pt(9.5, 0.5), pt(9.5, 1.5)], 0.9, W), line([pt(8, 0.5), pt(8, 1.5)], 0.9, W),
  ]),
  // three heads stacked on one stem; five heads climbing
  'tool.triad': () => icon(5, 10, [line([pt(4.3, 0), pt(4.3, 8.8)], 0.9, W, 'butt'), ...[3, 6, 9].map((cy) => ellipse(2.15, cy, 1.95, 1, { fill: W }))]),
  'tool.scale': () => icon(14, 9, [[1, 8], [4, 6], [7, 5], [10, 3], [13, 1]].map(([cx, cy]) => ellipse(cx!, cy!, 1, 0.95, { fill: W }))),
  'tool.play': () => icon(5, 9, [polygon([pt(0, 0), pt(5, 4.5), pt(0, 9)], W)]),
  'tool.stop': () => icon(7, 7, [rect(0.3, 0.3, 6.4, 6.4, W, 0.8)]),
  // the staff and its gaps: lines a row thick, as many as the pixel picture's
  'tool.staff': () => icon(10, 9, lines(10, [0, 2, 4, 6, 8])),
  'tool.gapShort': () => icon(10, 7, lines(10, [0, 2, 4, 6])),
  'tool.gapWide': () => icon(10, 9, lines(10, [0, 2, 6, 8])),
  'tool.barNumbers': () => icon(7, 5, [
    line([pt(0.5, 1.3), pt(1.5, 0.5), pt(1.5, 4.5)], THIN, W), line([pt(0.5, 4.5), pt(2.6, 4.5)], THIN, W, 'butt'),
    line([pt(4.1, 1.2), pt(4.8, 0.55), pt(5.8, 0.55), pt(6.4, 1.3), pt(6.1, 2.2), pt(4.4, 4.45), pt(6.55, 4.45)], THIN, W),
  ]),
  'tool.scoreColour': () => icon(9, 3, [rect(0, 0, 3, 3, C.leafLight, 0.5), rect(4, 0, 1, 3, W), rect(6, 0, 3, 3, G, 0.5)]),
  'tool.notes.standard': () => patches('standard'), 'tool.notes.redGreen': () => patches('redGreen'), 'tool.notes.blueYellow': () => patches('blueYellow'), 'tool.notes.lightDark': () => patches('lightDark'),
  'tool.scoreNumber': () => icon(5, 5, [letter('9', 2.5, 0, 5)]),
  'tool.markers': () => icon(10, 7, [ellipse(4, 3.5, 3.5, 3, { stroke: W, width: 1 }), ellipse(4, 3.5, 1.7, 1.15, { fill: W })]),
  'tool.keyLight': () => icon(13, 10, keyAndBulb(false)),
  'tool.keyLightOn': () => icon(13, 10, keyAndBulb(true)),
  // a magnifying glass over a played line
  'tool.analyse': () => icon(10, 10, [
    ellipse(3.8, 3.8, 3.2, 3.2, { stroke: W, width: 1.1 }),
    line([pt(1.8, 4.2), pt(2.9, 4.9), pt(4.3, 3.2), pt(5.6, 4.2)], 0.8, W),
    line([pt(6.3, 6.3), pt(9.2, 9.2)], 1.6, W),
  ]),
  // a gauge with its needle
  'tool.speed': () => icon(7, 5, [arc(3.5, 4, 2.9, Math.PI, 2 * Math.PI, 1, W), line([pt(3.5, 4.2), pt(5, 1.6)], 1, W), line([pt(0.2, 4.5), pt(6.8, 4.5)], 1, W, 'butt')]),
  'tool.wobble': () => icon(11, 3, [line(smoothPath([pt(0.5, 1.5), pt(1.5, 0.6), pt(2.5, 1.5), pt(3.5, 2.4), pt(4.5, 1.5), pt(5.5, 0.6), pt(6.5, 1.5), pt(7.5, 2.4), pt(8.5, 1.5), pt(9.5, 0.6), pt(10.4, 1.4)], 4), THIN, W)]),
  'tool.spread': () => icon(7, 5, [line([pt(1.5, 2.5), pt(5.5, 2.5)], 1, W), polygon([pt(0, 2.5), pt(2.2, 0.2), pt(2.2, 4.8)], W), polygon([pt(7, 2.5), pt(4.8, 0.2), pt(4.8, 4.8)], W)]),
  'tool.trash': () => icon(8, 8, [
    rect(2.3, 0, 3.4, 1, W, 0.3), row(0, 7, 1, 1),
    loop([pt(1.5, 3.5), pt(6.5, 3.5), pt(6.2, 7.5), pt(1.8, 7.5)], 1, W),
    line([pt(3.4, 4.6), pt(3.4, 6.4)], 0.8, W), line([pt(4.6, 4.6), pt(4.6, 6.4)], 0.8, W),
  ]),
  'tool.guitar': () => icon(10, 10, [...GUITAR]),
  // the same guitar, sounding: the song's band
  'tool.band': () => icon(14, 10, [...GUITAR, arc(5, 5, 5, -0.06 * Math.PI, 0.24 * Math.PI, LINE, W), arc(5, 5, 7.7, -0.06 * Math.PI, 0.18 * Math.PI, LINE, W)]),
  // the band goes after the student's note, which is gold (ft_1_83 rule 7, step 3)
  'tool.bandFollows': () => icon(20, 10, [...GUITAR, ...arrowRight(10.2, 14.4, 6.5, 1.8), ...quarterNote(16.6, 8.4, 0, G, { rx: 2.2 })]),
  // the same, after the student's chord (step 4)
  'tool.bandChords': () => icon(20, 10, [...GUITAR, ...arrowRight(10.2, 14.4, 6.5, 1.8), ...quarterNote(16.6, 8.7, 0, G, { rx: 2.1, ry: 1.2 }), ...quarterNote(16.6, 5.8, 0, G, { rx: 2.1, ry: 1.2 }), ...quarterNote(16.6, 2.9, 0, G, { rx: 2.1, ry: 1.2 })]),
  'tool.pianoKeys': () => icon(11, 9, [loop([pt(0.5, 0.5), pt(10.5, 0.5), pt(10.5, 8.5), pt(0.5, 8.5)], 1, W), column(3.4, 4.5, 7.5, 0.8), column(6.6, 4.5, 7.5, 0.8), rect(2.8, 0.5, 2.1, 4.6, W, 0.3), rect(6.1, 0.5, 2.1, 4.6, W, 0.3)]),
  'tool.volume1': () => icon(12, 10, volume(1)),
  'tool.volume2': () => icon(12, 10, volume(2)),
  'tool.volume3': () => icon(12, 10, volume(3)),
  'tool.volume4': () => icon(12, 10, volume(4)),
  'tool.volume5': () => icon(12, 10, volume(5)),
  'tool.softer1': () => icon(12, 10, step(1, false)),
  'tool.softer2': () => icon(12, 10, step(2, false)),
  'tool.softer3': () => icon(12, 10, step(3, false)),
  'tool.softer4': () => icon(12, 10, step(4, false)),
  'tool.softer5': () => icon(12, 10, step(5, false)),
  'tool.louder1': () => icon(12, 10, step(1, true)),
  'tool.louder2': () => icon(12, 10, step(2, true)),
  'tool.louder3': () => icon(12, 10, step(3, true)),
  'tool.louder4': () => icon(12, 10, step(4, true)),
  'tool.louder5': () => icon(12, 10, step(5, true)),
  'tool.chordLine': () => icon(11, 10, [letter('C7', 5.5, 0, 6), ...lines(11, [7, 9])]),
  'tool.halves': () => icon(13, 8, [loop([pt(0.5, 0.5), pt(12.5, 0.5), pt(12.5, 7.5), pt(0.5, 7.5)], 1, W), column(6.5, 1, 7, 1)]),
  // two beamed eighths over their lengths: long, short
  'tool.swing': () => icon(10, 10, [...quarterNote(2, 5.8, 0.6, W, { rx: 1.8, ry: 1.3 }), ...quarterNote(8.1, 5.8, 0.6, W, { rx: 1.8, ry: 1.3 }), rect(3, 0, 6.8, 1.6, W), rect(0.2, 8.6, 5.6, 1.3, W, 0.4), rect(7.4, 8.6, 2.4, 1.3, W, 0.4)]),
  // the ways a backing is played: a bar of it, the bass gold below, the chord white above
  'tool.feelHeld': () => icon(12, 9, [...chordAt(0.4, 11.2), rect(0.4, 7.5, 11.2, 1.3, G, 0.5)]),
  'tool.feelTurns': () => icon(12, 9, [...chordAt(3.6, 2), ...chordAt(9.6, 2), rect(0.4, 7.5, 2, 1.3, G, 0.5), rect(6.4, 7.5, 2, 1.3, G, 0.5)]),
  'tool.feelBroken': () => icon(12, 9, [rect(0.4, 7.5, 2, 1.3, G, 0.5), rect(3.4, 5, 2, 1.3, W, 0.5), rect(6.4, 2.5, 2, 1.3, W, 0.5), rect(9.4, 0, 2, 1.3, W, 0.5)]),
  'tool.feelPompe': () => icon(12, 9, [...chordAt(0.4, 1.1), ...chordAt(3.2, 2), ...chordAt(6.4, 1.1), ...chordAt(9.2, 2), rect(0.4, 7.5, 2, 1.3, G, 0.5), rect(6.4, 7.5, 2, 1.3, G, 0.5)]),
  // hard strokes in three, three and two, light ones between, over the bass
  'tool.feelStyle': () => icon(12, 9, [...[0.4, 4.8, 9.2].map((x) => rect(x, 0.2, 1.8, 5, W, 0.5)), ...[3, 7.4].map((x) => rect(x, 2.6, 1, 2.6, W, 0.4)), rect(0.4, 7.5, 3.4, 1.3, G, 0.5), rect(4.8, 7.5, 3.4, 1.3, G, 0.5), rect(9.2, 7.5, 2.4, 1.3, G, 0.5)]),
  'tool.feelWalk': () => icon(12, 9, [rect(0.4, 7.7, 2, 1.3, G, 0.5), rect(3.4, 6, 2, 1.3, G, 0.5), rect(6.4, 4.3, 2, 1.3, G, 0.5), rect(9.4, 2.6, 2, 1.3, G, 0.5), rect(3.4, 0.2, 2, 1.3, W, 0.5), rect(9.4, 0.2, 2, 1.3, W, 0.5)]),
  'tool.trade': () => icon(12, 10, [line([pt(0.4, 2.3), pt(9, 2.3)], 1.4, G, 'butt'), polygon([pt(8, 0), pt(12, 2.3), pt(8, 4.6)], G), line([pt(3, 7.7), pt(11.6, 7.7)], 1.4, W, 'butt'), polygon([pt(4, 5.4), pt(0, 7.7), pt(4, 10)], W)]),
  // a saxophone: mouthpiece and neck, the body growing wider down to its bow, the bell turned up and flared, two keys beside it
  'tool.saxophone': () => icon(10, 10, [
    line(smoothPath([pt(0.6, 1.9), pt(1.7, 1.1), pt(3, 0.75), pt(3.8, 1.3), pt(4.05, 2.6)], 5), 1.1, W),
    polygon(smoothPath([
      pt(3.5, 2.4), pt(3.35, 4.6), pt(3.2, 6.8), pt(3.5, 8.6), pt(5, 9.8), pt(7, 9.6), pt(8.3, 8.2), pt(8.7, 6), pt(9, 4.4), pt(9.9, 3.1),
      pt(8.2, 3.3), pt(6.2, 3.1), pt(6.9, 4.5), pt(6.75, 6.2), pt(6.2, 7), pt(5.6, 6.8), pt(5.2, 5.2), pt(4.6, 2.4), pt(3.5, 2.4),
    ], 4), W),
    ellipse(1.9, 4.6, 0.75, 0.75, { fill: G }), ellipse(1.7, 6.9, 0.75, 0.75, { fill: G }),
  ]),
  'tool.slower': () => icon(10, 2, [rect(0, 0, 10, 2, W, 0.4)]),
  'tool.faster': () => icon(10, 10, [rect(4, 0, 2, 10, W, 0.4), rect(0, 4, 10, 2, W, 0.4)]),
  'tool.pageDown': () => icon(9, 8, pageDown()),
  'tool.pageUp': () => icon(9, 8, pageDown().map((part) => (part.kind === 'rect' ? { ...part, y: 8 - part.y - part.h } : part.kind === 'polygon' ? { ...part, points: part.points.map((p) => pt(p.x, 8 - p.y)) } : part))),
  'tool.focus': () => icon(10, 10, corners(true)),
  'tool.focusOut': () => icon(10, 10, corners(false)),
  'tool.orderDeadline': () => icon(7, 9, hourglass(7, 9, G)),
  // a curled arrow: the piece again
  'tool.link': () => icon(7, 7, [arc(3.5, 3.6, 2.6, 0.75 * Math.PI, 2.2 * Math.PI, 1, W), polygon([pt(7, 3.3), pt(7, 6.3), pt(4, 6.3)], W)]),
  // a line graph over the gold dotted line of the piece's tempo, on its axes
  'tool.learnGraph': () => icon(11, 10, [
    line([pt(0.5, 0), pt(0.5, 9.5), pt(11, 9.5)], 1, W, 'butt'),
    ...[1, 3, 5, 7, 9].map((x) => ellipse(x + 0.5, 7.5, 0.5, 0.5, { fill: G })),
    line([pt(1.5, 6.4), pt(4.5, 3.5), pt(6.5, 5.4), pt(10.4, 1.5)], THIN, W),
  ]),
};
