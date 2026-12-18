import type { Gate } from '../../../core/learn/pieceMap';
import type { Medal } from '../../../core/learn/progress';
import type { MapLayout } from '../../../core/layout/pieceMap';
import type { Rect } from '../../../core/layout/rect';
import { C } from '../pixel/palette';
import { ellipse, line, polygon, pt, text, type SharpIcon, type SharpPart } from './shapes';

/**
 * The piece map's marks (ft_1_62, the application layer, d338): the lit play mark and the stages' numbers on the tucked map,
 * and the stages' seals on the pulled-out map, both of whose trails and stages are inked on their paper (`paint/mapPaper.ts`, the adventure
 * layer). The scenes only place what it draws. Pure data, no Phaser, so a test reads it.
 */

/** A won gate in its medal's colour (d139's colours, as the road's). */
export const MEDAL_FILL: Readonly<Record<Medal, number>> = { gold: C.gold, silver: C.cloudLight, bronze: C.orange };
/** The ink written on the map's paper; `fill` is the paper's own colour, for a thing that must look cut out of it. */
export const PAPER = { fill: C.cream, edge: C.umberDark, ink: C.umberDark, path: C.brown } as const;
/** The next gate: lit blue, with a ring round it. */
const NEXT = { fill: C.blue, ring: C.blueLight } as const;

/**
 * The marks on the tucked map at the room's lower left (rule 5), upright over its painted stages (`paint/mapStages.ts`): on
 * the next stage the lit play mark, one press plays it; beside every other built one its number in a small seal. The
 * picture is `box` (screen cells), the marks `gates` in it.
 */
export function tuckedMarks(gates: readonly Pick<Gate, 'n' | 'state' | 'medal' | 'next'>[], marks: readonly Rect[], box: Rect): SharpIcon {
  return {
    width: box.w, height: box.h,
    parts: gates.flatMap((gate, i) => {
      const m = marks[i];
      if (!m) return [];
      const cx = m.x - box.x + m.w / 2, cy = m.y - box.y + m.h / 2, r = m.w / 2;
      if (gate.next) {
        return [
          ellipse(cx, cy, r * 1.05, r * 1.05, { stroke: NEXT.ring, width: Math.max(1, m.w / 9) }),
          ellipse(cx, cy, r * 0.82, r * 0.82, { fill: NEXT.fill }),
          polygon([pt(cx - r * 0.3, cy - r * 0.42), pt(cx + r * 0.48, cy), pt(cx - r * 0.3, cy + r * 0.42)], C.white),
        ];
      }
      return seal(gate.n, cx + r * 0.95, cy + r * 0.55, r * 0.42);
    }),
  };
}

/** A stage's number in a small round seal of the paper's own colour, rimmed in ink. */
function seal(n: number, cx: number, cy: number, r: number): SharpPart[] {
  return [
    ellipse(cx, cy, r, r, { fill: PAPER.edge }),
    ellipse(cx, cy, r * 0.8, r * 0.8, { fill: PAPER.fill }),
    text(String(n), cx, cy - r * 0.62, r * 1.25, PAPER.ink),
  ];
}

/**
 * The empty sheet at the room's foot with no piece in hand (rule 1): an open music book and a plus beside it on the paper
 * (pick a piece to learn), which opens Kiur's Learn book.
 */
export function emptyStripPicture(box: Rect): SharpIcon {
  const cy = box.h / 2, arm = Math.min(box.w, box.h) * 0.18;
  const bx = box.w / 2 - 10, px = box.w / 2 + 12;
  const p = (dx: number, dy: number) => pt(bx + dx, cy + dy);
  return {
    width: box.w, height: box.h,
    parts: [
      // the open book: two pages from a spine, a line of music on each
      polygon([p(0, -6), p(-11, -8), p(-11, 7), p(0, 9), p(11, 7), p(11, -8)], PAPER.edge),
      polygon([p(0, -4.5), p(-9.5, -6.5), p(-9.5, 5.8), p(0, 7.6)], C.white), polygon([p(0, -4.5), p(9.5, -6.5), p(9.5, 5.8), p(0, 7.6)], C.white),
      ...[-2, 1, 4].flatMap((dy) => [line([p(-8, dy - 1), p(-1.5, dy)], 0.6, PAPER.path), line([p(1.5, dy), p(8, dy - 1)], 0.6, PAPER.path)]),
      line([pt(px - arm, cy), pt(px + arm, cy)], 2.5, PAPER.path), line([pt(px, cy - arm), pt(px, cy + arm)], 2.5, PAPER.path),
    ],
  };
}

/**
 * A stage's seal on the pulled-out map (look A, the maintainer's pick): its number in a small round seal beside its inked
 * prize (`paint/mapStages.ts`), which shows the stage's state itself (an empty circle, the prize's outline, the prize in
 * its medal's colours). On the next stage the player's totem stands beside the prize, a blue ring round its foot (the lit
 * stage to press) and its seal small beside the ring.
 */
export function stageSeal(gate: Pick<Gate, 'n' | 'state' | 'medal' | 'next'>, box: Rect, foot: { x: number; y: number }): SharpPart[] {
  const sealOf = (cx: number, cy: number, r: number): SharpPart[] => seal(gate.n, cx, cy, r);
  if (gate.next) {
    // the ring round the totem's foot, and its number small beside it, so every stage keeps its number
    const r = box.w * 0.34;
    return [
      ellipse(foot.x, foot.y, r, r, { stroke: NEXT.ring, width: Math.max(1.5, box.w / 11) }),
      ellipse(foot.x, foot.y, r * 0.84, r * 0.84, { stroke: NEXT.fill, width: Math.max(1, box.w / 18) }),
      ...sealOf(foot.x + r + box.w * 0.14, foot.y + box.w * 0.08, box.w * 0.16),
    ];
  }
  // beside the prize, clear of it: low at its right
  return sealOf(box.x + box.w * 1.05, box.y + box.h * 0.5, box.w * 0.22);
}

/**
 * The map pulled out (rule 6) on its `paper`: each stage's seal (the trail and the prizes are inked on the paper itself), as
 * big as the paper and placed on it. `foot` is where the totem stands on a stage of `box`.
 */
export function pieceMapPicture(layout: MapLayout, gates: readonly Gate[], paper: Rect, foot: (box: Rect) => { x: number; y: number }): SharpIcon {
  const local = (r: Rect): Rect => ({ x: r.x - paper.x, y: r.y - paper.y, w: r.w, h: r.h });
  const boxes = layout.gates.map((g) => local(g.gate));
  return {
    width: paper.w, height: paper.h,
    parts: [
      ...gates.flatMap((g, i) => (boxes[i] ? stageSeal(g, boxes[i], foot(boxes[i])) : [])),
    ],
  };
}
