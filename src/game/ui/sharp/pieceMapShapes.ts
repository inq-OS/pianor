import type { Gate } from '../../../core/learn/pieceMap';
import type { Medal } from '../../../core/learn/progress';
import type { MapLayout, StripLayout } from '../../../core/layout/pieceMap';
import type { Rect } from '../../../core/layout/rect';
import { C } from '../pixel/palette';
import { ellipse, line, polygon, pt, rect, text, type SharpIcon, type SharpPart } from './shapes';

/**
 * The piece map's look (ft_1_62, the application layer, d338): the strip's paper, the gate marks and the path between them,
 * as plain shapes. This file is the one view the painter swaps (TODO(painter, R2) in ft_1_62: the table, the paper, the gate
 * marks); the scenes only place what it draws. Pure data, no Phaser, so a test reads it.
 */

/** A won gate in its medal's colour (d139's colours, as the road's). */
export const MEDAL_FILL: Readonly<Record<Medal, number>> = { gold: C.gold, silver: C.cloudLight, bronze: C.orange };
/** The paper of the strip and of the map, and its ink. */
export const PAPER = { fill: C.cream, edge: C.umberDark, ink: C.umberDark, path: C.brown } as const;
/** The next gate: lit blue, with a ring round it. */
const NEXT = { fill: C.blue, ring: C.blueLight } as const;
const AHEAD = C.brownLight;

/** A gate's mark filling `box`: a rounded square in its state's colour with its number; the next one lit with a ring. */
export function gateMark(gate: Pick<Gate, 'n' | 'state' | 'medal' | 'next'>, box: Rect, play = false): SharpPart[] {
  const parts: SharpPart[] = [];
  const cx = box.x + box.w / 2, cy = box.y + box.h / 2;
  const round = box.w / 5;
  if (gate.next) parts.push(ellipse(cx, cy, box.w * 0.62, box.h * 0.62, { stroke: NEXT.ring, width: Math.max(1, box.w / 10) }));
  const fill = gate.medal !== null ? MEDAL_FILL[gate.medal] : gate.next ? NEXT.fill : AHEAD;
  parts.push(rect(box.x, box.y, box.w, box.h, PAPER.edge, round));
  const rim = Math.max(1, box.w / 12);
  parts.push(rect(box.x + rim, box.y + rim, box.w - 2 * rim, box.h - 2 * rim, fill, round - rim / 2));
  // a started gate not yet won: a band across its foot, the part begun
  if (gate.state === 'started' && !gate.next) parts.push(rect(box.x + rim, box.y + box.h * 0.7, box.w - 2 * rim, box.h * 0.3 - rim, C.gold, 0));
  // on the strip the lit gate shows a play triangle: one press plays (ft_1_62 rule 5); on the map every gate keeps its number
  if (play && gate.next) parts.push(polygon([pt(cx - box.w * 0.18, cy - box.h * 0.24), pt(cx + box.w * 0.26, cy), pt(cx - box.w * 0.18, cy + box.h * 0.24)], C.white));
  else parts.push(text(String(gate.n), cx, box.y + box.h * 0.25, box.h * 0.5, gate.next && gate.medal === null ? C.white : PAPER.ink));
  return parts;
}

/** The path from gate to gate: a line between their middles, drawn under the marks. */
function path(boxes: readonly Rect[], width: number): SharpPart[] {
  return boxes.slice(1).map((b, i) => {
    const a = boxes[i]!;
    return line([pt(a.x + a.w / 2, a.y + a.h / 2), pt(b.x + b.w / 2, b.y + b.h / 2)], width, PAPER.path);
  });
}

/** The strip at the room's foot (rule 5), as big as its box: the paper, the path and the gates in small; the title is the scene's. */
export function pieceStripPicture(layout: StripLayout, gates: readonly Gate[]): SharpIcon {
  const { box } = layout;
  const local = (r: Rect): Rect => ({ x: r.x - box.x, y: r.y - box.y, w: r.w, h: r.h });
  const marks = layout.gates.map(local);
  return {
    width: box.w, height: box.h,
    parts: [
      rect(0, 0, box.w, box.h, PAPER.edge, 3), rect(1, 1, box.w - 2, box.h - 2, PAPER.fill, 2.5),
      ...path(marks, 1.5),
      ...gates.flatMap((g, i) => (marks[i] ? gateMark(g, marks[i], true) : [])),
    ],
  };
}

/**
 * The empty sheet at the room's foot with no piece in hand (rule 1): the paper with an open music book and a plus beside it
 * (pick a piece to learn), which opens Kiur's Learn book.
 */
export function emptyStripPicture(box: Rect): SharpIcon {
  const cy = box.h / 2, arm = Math.min(box.w, box.h) * 0.18;
  const bx = box.w / 2 - 10, px = box.w / 2 + 12;
  const p = (dx: number, dy: number) => pt(bx + dx, cy + dy);
  return {
    width: box.w, height: box.h,
    parts: [
      rect(0, 0, box.w, box.h, PAPER.edge, 3), rect(1, 1, box.w - 2, box.h - 2, PAPER.fill, 2.5),
      // the open book: two pages from a spine, a line of music on each
      polygon([p(0, -6), p(-11, -8), p(-11, 7), p(0, 9), p(11, 7), p(11, -8)], PAPER.edge),
      polygon([p(0, -4.5), p(-9.5, -6.5), p(-9.5, 5.8), p(0, 7.6)], C.white), polygon([p(0, -4.5), p(9.5, -6.5), p(9.5, 5.8), p(0, 7.6)], C.white),
      ...[-2, 1, 4].flatMap((dy) => [line([p(-8, dy - 1), p(-1.5, dy)], 0.6, PAPER.path), line([p(1.5, dy), p(8, dy - 1)], 0.6, PAPER.path)]),
      line([pt(px - arm, cy), pt(px + arm, cy)], 2.5, PAPER.path), line([pt(px, cy - arm), pt(px, cy + arm)], 2.5, PAPER.path),
    ],
  };
}

/**
 * The map pulled out (rule 6) on a `w` by `h` screen: the paper over the room, the path, the gates, and an empty place in
 * the prize row for each prize not won (a won one is drawn by the scene in its medal).
 */
export function pieceMapPicture(layout: MapLayout, gates: readonly Gate[], w: number, h: number): SharpIcon {
  const boxes = layout.gates.map((g) => g.gate);
  return {
    width: w, height: h,
    parts: [
      rect(2, 2, w - 4, h - 4, PAPER.edge, 6), rect(3, 3, w - 6, h - 6, PAPER.fill, 5),
      ...path(boxes, 2.5),
      ...gates.flatMap((g, i) => (boxes[i] ? gateMark(g, boxes[i]) : [])),
      // a prize still to win of a layer whose symbol is not drawn yet: an empty place (the clef's outline is the scene's)
      ...layout.prizes.flatMap((p, i) => (gates[i] && gates[i].medal === null && gates[i].prize !== 'clef' ? [ellipse(p.x + p.w / 2, p.y + p.h / 2, p.w / 2 - 0.5, p.h / 2 - 0.5, { stroke: PAPER.ink, width: 1 })] : [])),
    ],
  };
}
