import type { RoadLayout, RoadLayoutNode } from '../../../core/layout/road';
import { ROAD_NODE } from '../../../core/layout/road';
import type { NodeKind } from '../../../core/plans/plan';
import type { Pt } from '../staff/glyphs';
import { C } from '../pixel/palette';
import { ellipse, line, loop, polygon, pt, rect, text, type SharpIcon, type SharpPart } from './shapes';

/**
 * The student's road drawn sharp (ft_1_45 rules 2 and 3, d338: an application screen): a needs link a solid line, a
 * suggests link a dotted one, a test a small gate on its link (filled once passed); each node a ring with its kind's symbol
 * inside and its state by colour and mark: done filled in its medal's colour, ready a light ring, suggested a gold ring
 * with a pointer beside it, due a red ring, ahead filled like done with a small neutral arrow, open a plain ring. The only
 * text is numbers: a closed group's count and the days left to a due day (AC3, d312). Plain on purpose: TODO(painter, R3) in ft_1_45.
 * Pure data, no Phaser, so a test reads it.
 */

/** What the picture needs beyond the layout: each node's medal colour once done, and the days left to its due day. */
export interface RoadLook {
  /** A palette colour for a done or ahead node (a lesson's medal), by node id; gold when left out. */
  readonly medal?: Readonly<Record<string, number>>;
  /** The whole days left to a node's due day, by node id: drawn under the node from `DAYS_SHOWN` days before it to the day. */
  readonly daysLeft?: Readonly<Record<string, number>>;
}

const LINK = C.dim;
/** `AX-3 provisional:` the days left are drawn from this many days before the due day (a far deadline is no count to watch). */
export const DAYS_SHOWN = 30;
const RING: Readonly<Record<RoadLayoutNode['state'], number>> = { done: C.cream, ready: C.white, suggested: C.gold, due: C.red, ahead: C.cream, open: C.dim };

/** A kind's symbol, about 10 art pixels across, centred on (x, y). */
function symbol(kind: NodeKind, x: number, y: number, colour: number): SharpPart[] {
  const p = (dx: number, dy: number): Pt => pt(x + dx, y + dy);
  switch (kind) {
    // an open book: two pages from a spine
    case 'lesson': return [loop([p(0, -2), p(-5, -3.5), p(-5, 3), p(0, 4.5), p(5, 3), p(5, -3.5)], 1.2, colour), line([p(0, -2), p(0, 4.5)], 1, colour)];
    // a note on its stem: what a piece is played from
    case 'piece': return [ellipse(x - 1.5, y + 3, 2.6, 1.9, { fill: colour }), line([p(1, 3), p(1, -5)], 1.2, colour), line([p(1, -5), p(4, -2.5)], 1.2, colour)];
    // a gate: two posts and a bar
    case 'test': return [line([p(-4, 5), p(-4, -4)], 1.4, colour), line([p(4, 5), p(4, -4)], 1.4, colour), line([p(-4, -2), p(4, -2)], 1.2, colour), line([p(-4, 1.5), p(4, 1.5)], 1.2, colour)];
    // a circling arrow: what comes round again
    case 'review': return [{ kind: 'arc', cx: x, cy: y, r: 4, from: -Math.PI * 0.35, to: Math.PI * 1.45, width: 1.3, stroke: colour }, polygon([p(2.2, -5.6), p(5.6, -3.4), p(2, -1.6)], colour)];
    // a chest: a box with a lid
    case 'milestone': return [rect(x - 5, y - 1, 10, 6, colour, 1), polygon([p(-5, -1.5), p(-4, -4.5), p(4, -4.5), p(5, -1.5)], colour), rect(x - 1, y, 2, 2.5, C.night)];
    // a small figure with a folder: a helper the teacher sent
    case 'helper': return [ellipse(x, y - 3, 2, 2, { fill: colour }), line([p(0, -1), p(0, 3.5)], 1.3, colour), line([p(-3.5, 0.5), p(3.5, 0.5)], 1.2, colour), line([p(0, 3.5), p(-2.5, 6)], 1.2, colour), line([p(0, 3.5), p(2.5, 6)], 1.2, colour)];
    // a music stand: a sheet on its leg, where the trainers are
    case 'trainer': return [polygon([p(-5, -5), p(5, -5), p(4, 1), p(-4, 1)], colour), line([p(0, 1), p(0, 5)], 1.3, colour), line([p(0, 4), p(-3, 6)], 1.2, colour), line([p(0, 4), p(3, 6)], 1.2, colour)];
    // a stack of three: the nodes a closed group holds
    case 'group': return [-3, 0, 3].map((dy) => rect(x - 4.5, y + dy - 1, 9, 2, colour, 0.8));
  }
}

/** A dotted line from a to b: short dashes with gaps. */
function dotted(a: Pt, b: Pt, colour: number): SharpPart[] {
  const length = Math.hypot(b.x - a.x, b.y - a.y);
  const steps = Math.max(1, Math.floor(length / 4));
  const at = (s: number): Pt => pt(a.x + ((b.x - a.x) * s) / length, a.y + ((b.y - a.y) * s) / length);
  return Array.from({ length: steps }, (_, i) => line([at(i * 4), at(Math.min(length, i * 4 + 1.5))], 1, colour));
}

/** The road of `layout` in a picture `w` by `h` art pixels. */
export function roadPicture(layout: RoadLayout, w: number, h: number, look: RoadLook = {}): SharpIcon {
  const parts: SharpPart[] = [];
  const at = new Map(layout.nodes.map((n) => [n.id, n]));
  for (const link of layout.links) {
    const from = at.get(link.from)!, to = at.get(link.to)!;
    const length = Math.hypot(to.x - from.x, to.y - from.y) || 1;
    const ux = (to.x - from.x) / length, uy = (to.y - from.y) / length;
    const a = pt(from.x + ux * ROAD_NODE, from.y + uy * ROAD_NODE), b = pt(to.x - ux * ROAD_NODE, to.y - uy * ROAD_NODE);
    parts.push(...(link.kind === 'needs' ? [line([a, b], 1.2, LINK)] : dotted(a, b, LINK)));
    if (link.test !== undefined) {
      // the test's gate in the link's middle: filled once passed, gold when it is the step to take next
      const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
      const colour = link.test === 'suggested' ? C.gold : link.test === 'passed' ? C.cream : C.white;
      parts.push(rect(mx - 3.5, my - 3.5, 7, 7, C.night, 1));
      if (link.test === 'passed') parts.push(rect(mx - 3, my - 3, 6, 6, colour, 1));
      parts.push(...symbol('test', mx, my, link.test === 'passed' ? C.night : colour).map((part) => scaled(part, mx, my, 0.6)));
    }
  }
  for (const node of layout.nodes) {
    const filled = node.state === 'done' || node.state === 'ahead';
    const fill = look.medal?.[node.id] ?? C.gold;
    parts.push(ellipse(node.x, node.y, ROAD_NODE, ROAD_NODE, { fill: filled ? fill : C.night, stroke: RING[node.state], width: node.state === 'suggested' || node.state === 'due' ? 2 : 1.2 }));
    parts.push(...symbol(node.kind, node.x, node.y, filled ? C.night : RING[node.state]));
    // the suggested node's pointer, to its left; Kiur's own mark in its place: TODO(painter, R3) in ft_1_45
    if (node.state === 'suggested') parts.push(polygon([pt(node.x - ROAD_NODE - 7, node.y - 4), pt(node.x - ROAD_NODE - 2, node.y), pt(node.x - ROAD_NODE - 7, node.y + 4)], C.gold));
    // a node done ahead of its needs: a small neutral arrow on its upper right, never a forbidding sign
    if (node.state === 'ahead') parts.push(polygon([pt(node.x + 5, node.y - 11), pt(node.x + 10, node.y - 6), pt(node.x + 5, node.y - 6)], C.cream));
    const under = node.count !== undefined ? `${node.count.done}/${node.count.of}` : look.daysLeft?.[node.id] !== undefined && look.daysLeft[node.id]! >= 0 && look.daysLeft[node.id]! <= DAYS_SHOWN && node.state !== 'done' ? String(look.daysLeft[node.id]) : null;
    if (under !== null) parts.push(text(under, node.x, node.y + ROAD_NODE + 2, 4, node.state === 'due' ? C.red : C.dim));
  }
  return { width: w, height: h, parts };
}

/** A part shrunk by `k` about (cx, cy): the test's gate drawn small on its link. */
function scaled(part: SharpPart, cx: number, cy: number, k: number): SharpPart {
  const s = (p: Pt): Pt => pt(cx + (p.x - cx) * k, cy + (p.y - cy) * k);
  return part.kind === 'line' ? { ...part, points: part.points.map(s), width: part.width * k } : part;
}
