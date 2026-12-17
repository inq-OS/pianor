import { C } from '../pixel/palette';
import { smoothPath, type Pt } from '../staff/glyphs';
import { arc, ellipse, line, loop, polygon, pt, rect, type SharpIcon, type SharpPart } from './shapes';

/**
 * The application layer's button icons as one flat sharp set (d338): plain shapes of one line weight, each in its pixel
 * icon's box and colours (`toolArt.ts` `TOOL_ICONS`, `iconArt.ts` `ICONS`), so a button tints it the same way. Drawn for this
 * project after the pixel icons; no icon pack, as each is a few lines and must fit the pixel icon's box exactly (d084, AX-3
 * provisional: own shapes over a pack). The ids are the pixel sets' (`tool.<id>`, `icon.<id>`).
 */
const W = C.white;
const K = C.ink;
/** The line weight of the white line icons: a pixel's width and a little more, so they read as bold as the pixel ones. */
const LINE = 1.25;

const icon = (width: number, height: number, parts: SharpPart[]): SharpIcon => ({ width, height, parts });

/** A rectangle's outline through the middle of its pixel border: columns x0 to x1 and rows y0 to y1, both in. */
const box = (x0: number, y0: number, x1: number, y1: number, width = 1, colour = W): SharpPart => loop([pt(x0 + 0.5, y0 + 0.5), pt(x1 + 0.5, y0 + 0.5), pt(x1 + 0.5, y1 + 0.5), pt(x0 + 0.5, y1 + 0.5)], width, colour);

/** Points round a circle, for a hole or a gear. */
const circle = (cx: number, cy: number, r: number, steps = 24): Pt[] => Array.from({ length: steps }, (_, i) => pt(cx + r * Math.cos((2 * Math.PI * i) / steps), cy + r * Math.sin((2 * Math.PI * i) / steps)));

/** A filled polygon with a hole cut through it. */
const holed = (points: readonly Pt[], hole: readonly Pt[], fill: number): SharpPart => ({ kind: 'polygon', points, fill, holes: [hole] });

/** A gear: eight teeth round a hole. */
function gear(): SharpIcon {
  const cx = 7, cy = 7;
  const outline: Pt[] = [];
  for (let k = 0; k < 8; k++) {
    const a = (k * Math.PI) / 4;
    for (const [da, r] of [[-0.36, 4.9], [-0.2, 6.2], [0.2, 6.2], [0.36, 4.9]] as const) outline.push(pt(cx + r * Math.cos(a + da), cy + r * Math.sin(a + da)));
  }
  const hole = circle(cx, cy, 2.1);
  return icon(14, 14, [loop(outline, 1.4, K), loop(hole, 1.4, K), holed(outline, hole, C.dim)]);
}

/** A key, its bit down: a ring, a shaft and two teeth, gold with an ink line. */
function key(): SharpIcon {
  const head = circle(3.6, 3.6, 2.7);
  const hole = circle(3.7, 3.7, 0.95, 16);
  const shaft = [pt(5.6, 2.7), pt(15.1, 2.7), pt(15.1, 5.1), pt(5.6, 5.1)];
  const teeth = [pt(9.8, 5), pt(11.6, 5), pt(11.6, 7.7), pt(9.8, 7.7)];
  const tooth = [pt(12.6, 5), pt(14.2, 5), pt(14.2, 7), pt(12.6, 7)];
  const outline = (points: Pt[]) => loop(points, 1.8, K);
  return icon(16, 9, [outline(head), outline(shaft), outline(teeth), outline(tooth), loop(hole, 1.6, K), polygon(shaft, C.gold), polygon(teeth, C.gold), polygon(tooth, C.gold), holed(head, hole, C.gold)]);
}

/** Four white keys with the two black keys of C and D. */
function keyboard(): SharpIcon {
  return icon(17, 9, [
    rect(0, 0, 17, 9, K, 0.8),
    ...[0, 1, 2, 3].map((k) => rect(1 + k * 4 - (k === 0 ? 0 : 0.2), 1, k === 0 ? 2.8 : 3, 7, W, 0.3)),
    rect(3.2, 0.5, 2.6, 4.6, K, 0.4),
    rect(7.2, 0.5, 2.6, 4.6, K, 0.4),
  ]);
}

/** A door, its knob gold, with an arrow going out of it. */
function door(): SharpIcon {
  return icon(11, 10, [
    rect(0, 0, 7, 10, K, 0.6),
    rect(1, 1, 5, 8, C.brown, 0.3),
    ellipse(4.5, 4.6, 0.65, 0.65, { fill: C.gold }),
    line([pt(5.6, 4.5), pt(8.8, 4.5)], 2.4, K, 'butt'),
    polygon([pt(7.8, 1.6), pt(10.95, 4.5), pt(7.8, 7.4)], K),
    line([pt(5.8, 4.5), pt(8.6, 4.5)], 1, W, 'butt'),
    polygon([pt(8.3, 2.9), pt(10.0, 4.5), pt(8.3, 6.1)], W),
  ]);
}

/** An arrow pointing left, white with an ink line: one step back (ft_1_20 rule 3). */
function back(): SharpIcon {
  const arrow = [pt(0.9, 4.5), pt(4.6, 0.8), pt(4.6, 3.3), pt(10.4, 3.3), pt(10.4, 5.7), pt(4.6, 5.7), pt(4.6, 8.2)];
  return icon(11, 9, [loop(arrow, 1.2, K), polygon(arrow, W)]);
}

/** A folded map: cream panels, two folds, a path of dots to a red cross (ft_1_20 rule 3). */
function map(): SharpIcon {
  return icon(12, 9, [
    rect(0, 0, 12, 9, K, 0.6),
    rect(1, 1, 10, 7, C.cream, 0.3),
    line([pt(4.5, 1), pt(4.5, 8)], 1, C.brown, 'butt'),
    line([pt(8.5, 1), pt(8.5, 8)], 1, C.brown, 'butt'),
    ...[[2.5, 6.5], [3.5, 5.5], [6.5, 4.5], [7.5, 3.5]].map(([x, y]) => ellipse(x!, y!, 0.5, 0.5, { fill: C.dim })),
    line([pt(8.6, 2.1), pt(10.4, 3.9)], 0.9, C.red, 'butt'),
    line([pt(10.4, 2.1), pt(8.6, 3.9)], 0.9, C.red, 'butt'),
  ]);
}

/** An ear: the rim a thick curve, cream with an ink line, round to the lobe, and the curl inside it in ink. */
function ear(): SharpIcon {
  const rim = smoothPath([pt(1.7, 4), pt(2.3, 2.3), pt(4.1, 1.3), pt(6.1, 1.35), pt(7.4, 2.7), pt(7.3, 4.5), pt(6.3, 5.8), pt(5.7, 7.1), pt(4.9, 8.3), pt(3.4, 8.75)], 6);
  const curl = smoothPath([pt(3.6, 4.4), pt(4.0, 3.1), pt(5.1, 3.0), pt(5.5, 4.1), pt(4.7, 5.3), pt(4.5, 6.2)], 6);
  return icon(9, 10, [line(rim, 2.4, K), line(rim, 1, C.cream), line(curl, 0.9, K)]);
}

export const ICON_SHAPES: Readonly<Record<string, () => SharpIcon>> = {
  'icon.quit': door,
  'icon.back': back,
  'icon.map': map,
  'icon.settings': gear,
  'icon.admin': key,
  'icon.freePlay': keyboard,
  'icon.ear': ear,
  'tool.close': () => icon(7, 7, [line([pt(0.9, 0.9), pt(6.1, 6.1)], LINE, W), line([pt(6.1, 0.9), pt(0.9, 6.1)], LINE, W)]),
  'tool.tick': () => icon(10, 8, [line([pt(0.9, 4.2), pt(3.5, 6.9), pt(9.1, 1)], 1.4, W)]),
  // two cards and a line: the list of pieces
  'tool.pieces': () => icon(9, 9, [box(0, 0, 8, 2), box(0, 4, 8, 6), line([pt(0, 8.5), pt(9, 8.5)], 1, W, 'butt')]),
  // a notebook with a label and its rings: the learning page
  'tool.learn': () => icon(10, 10, [holed([pt(2, 0.2), pt(9.8, 0.2), pt(9.8, 9.8), pt(2, 9.8)], [pt(4, 2.4), pt(8, 2.4), pt(8, 4.4), pt(4, 4.4)], W), ...[2, 5, 8].map((y) => line([pt(0.5, y), pt(2.4, y)], 1, W))]),
  // a loudspeaker and two waves
  'tool.sound': () => icon(10, 9, [polygon([pt(0, 2.6), pt(2.4, 2.6), pt(5, 0.2), pt(5, 8.8), pt(2.4, 6.4), pt(0, 6.4)], W), arc(4.6, 4.5, 2.4, -0.85, 0.85, 1, W), arc(4.4, 4.5, 4.3, -0.75, 0.75, 1, W)]),
  // nine dots, a ring round one: more
  'tool.more': () => icon(10, 10, [ellipse(5, 5, 1, 1, { fill: W }), ...Array.from({ length: 8 }, (_, k) => ellipse(5 + 3.9 * Math.cos((k * Math.PI) / 4 - Math.PI / 2), 5 + 3.9 * Math.sin((k * Math.PI) / 4 - Math.PI / 2), 1, 1, { fill: W }))]),
  // a floppy disk: its shutter and label
  'tool.save': () => icon(10, 10, [loop([pt(0.5, 0.5), pt(8.3, 0.5), pt(9.5, 1.7), pt(9.5, 9.5), pt(0.5, 9.5)], 1, W), box(2, 0, 6, 3), box(2, 5, 7, 9)]),
};
