import type { BarHand, RhythmBox, RhythmStep } from '../../../core/rhythm';
import { C } from '../pixel/palette';
import { arc, ellipse, line, loop, polygon, pt, rect, type SharpIcon, type SharpPart } from './shapes';

/**
 * The rhythm trainer's marks (ft_1_78), the application layer (d338): the row over the staff, the round's three steps with the one
 * now lit and a box for each bar, and what stands before a lane. AX-3 provisional: own shapes.
 */
const STEPS: readonly RhythmStep[] = ['hear', 'read', 'play'];
/** A step's frame, the arrow's room between two, a bar's box and the gap after it, in art pixels. */
const FRAME = { w: 21, h: 14 };
const ARROW = 9;
const BOX = { w: 9, h: 7, gap: 2 };
const BOXES_FROM = 3 * FRAME.w + 2 * ARROW + 14;

/** A loudspeaker with two arcs of sound, `h` tall around `y` from `x`. */
function speaker(x: number, y: number, h: number, ink: number): SharpPart[] {
  const k = h / 9;
  return [
    polygon([pt(x, y - 1.9 * k), pt(x + 2.4 * k, y - 1.9 * k), pt(x + 5 * k, y - 4.3 * k), pt(x + 5 * k, y + 4.3 * k), pt(x + 2.4 * k, y + 1.9 * k), pt(x, y + 1.9 * k)], ink),
    arc(x + 4.8 * k, y, 2.6 * k, -0.85, 0.85, k, ink), arc(x + 4.6 * k, y, 4.8 * k, -0.75, 0.75, k, ink),
  ];
}

/** An eye: its two lids and the pupil. */
function eye(cx: number, cy: number, ink: number): SharpPart[] {
  const lid = (way: 1 | -1) => Array.from({ length: 13 }, (_, i) => { const t = i / 6 - 1; return pt(cx + 7 * t, cy + way * 3.9 * (1 - t * t)); });
  return [line(lid(-1), 1, ink), line(lid(1), 1, ink), ellipse(cx, cy, 2.2, 2.2, { fill: ink })];
}

/** A note on five lines. */
function onStaff(cx: number, cy: number, ink: number): SharpPart[] {
  return [
    ...[-2, -1, 0, 1, 2].map((i) => line([pt(cx - 7, cy + i * 1.9), pt(cx + 7, cy + i * 1.9)], 0.4, ink, 'butt')),
    ellipse(cx, cy + 1, 2, 1.5, { fill: ink }), line([pt(cx + 1.7, cy + 1), pt(cx + 1.7, cy - 5.2)], 0.8, ink, 'butt'),
  ];
}

const BOX_LOOK: Readonly<Record<RhythmBox, { fill?: number; edge: number }>> = {
  open: { edge: C.dim }, now: { edge: C.white }, right: { fill: C.green, edge: C.green }, back: { edge: C.orange }, returned: { fill: C.orange, edge: C.orange }, lost: { fill: C.red, edge: C.red },
};

/** The round over the staff: hear, read, play, the step now lit gold; then a box a bar, how each went, the one now ringed. */
export function roundRow(now: RhythmStep | null, boxes: readonly RhythmBox[]): SharpIcon {
  const parts: SharpPart[] = [], mid = FRAME.h / 2;
  STEPS.forEach((step, i) => {
    const x = i * (FRAME.w + ARROW), lit = step === now, ink = lit ? C.ink : C.dim;
    if (lit) parts.push(rect(x, 0, FRAME.w, FRAME.h, C.gold, 2));
    else parts.push(loop([pt(x + 0.4, 0.4), pt(x + FRAME.w - 0.4, 0.4), pt(x + FRAME.w - 0.4, FRAME.h - 0.4), pt(x + 0.4, FRAME.h - 0.4)], 0.5, C.dim));
    const cx = x + FRAME.w / 2;
    parts.push(...(step === 'hear' ? speaker(cx - 4.6, mid, 9, ink) : step === 'read' ? eye(cx, mid, ink) : onStaff(cx, mid, ink)));
    if (i < 2) {
      const from = x + FRAME.w + 2, to = from + ARROW - 4;
      parts.push(line([pt(from, mid), pt(to, mid)], 0.7, C.dim), line([pt(to - 1.8, mid - 1.8), pt(to, mid), pt(to - 1.8, mid + 1.8)], 0.7, C.dim));
    }
  });
  boxes.forEach((box, i) => {
    const x = BOXES_FROM + i * (BOX.w + BOX.gap) + (i >= 2 ? 2 : 0) + (i >= 4 ? 2 : 0), y = mid - BOX.h / 2, { fill, edge } = BOX_LOOK[box], thick = box === 'now' || box === 'back' ? 1.2 : 0.6;
    if (fill !== undefined) parts.push(rect(x, y, BOX.w, BOX.h, fill, 1));
    parts.push(loop([pt(x + thick / 2, y + thick / 2), pt(x + BOX.w - thick / 2, y + thick / 2), pt(x + BOX.w - thick / 2, y + BOX.h - thick / 2), pt(x + thick / 2, y + BOX.h - thick / 2)], thick, edge));
    // not by its colour alone: a bar that comes back wears a loop's arrow, one missed again a cross
    if (box === 'back' || box === 'returned') {
      const ink = box === 'back' ? C.orange : C.white, cx = x + BOX.w / 2;
      parts.push(arc(cx, mid, 1.7, 0.2 * Math.PI, 1.75 * Math.PI, 0.7, ink), polygon([pt(cx + 0.4, mid - 1.4), pt(cx + 2.7, mid - 1.4), pt(cx + 1.6, mid + 0.4)], ink));
    }
    if (box === 'lost') parts.push(line([pt(x + 2.8, y + 1.8), pt(x + 6.2, y + 5.2)], 0.8, C.white), line([pt(x + 6.2, y + 1.8), pt(x + 2.8, y + 5.2)], 0.8, C.white));
  });
  return { width: BOXES_FROM + boxes.length * (BOX.w + BOX.gap) + 4, height: FRAME.h, parts };
}

/** The click over a measure: a metronome, struck out where it falls silent and the student keeps the beat alone. */
export function clickSign(clicks: boolean): SharpIcon {
  const ink = clicks ? C.umberDark : C.buffDark;
  const parts: SharpPart[] = [loop([pt(4.4, 1), pt(7.6, 1), pt(10, 11), pt(2, 11)], 0.8, ink), line([pt(2.8, 8), pt(9.2, 8)], 0.6, ink, 'butt'), line([pt(6, 8), pt(8.8, 2.4)], 0.8, ink)];
  if (!clicks) parts.push(line([pt(1, 1.5), pt(11, 11)], 1.4, C.red));
  return { width: 12, height: 12, parts };
}

/** What stands before a lane: the loudspeaker (the game's) or keys (the student's); bright while it is that one's turn; `side`: the half of the keys that is one hand's. */
export function laneSign(who: 'game' | 'student', turn: boolean, side: BarHand | null = null): SharpIcon {
  const ink = turn ? C.umberDark : C.buffDark;
  if (who === 'game') return { width: 12, height: 12, parts: speaker(1, 6, 10, ink) };
  const frame = loop([pt(0.5, 1), pt(11.5, 1), pt(11.5, 11), pt(0.5, 11)], 0.8, ink);
  if (side) {
    // the hand's half of the keyboard is gold, parted from the other's in the middle
    const half = rect(side === 'LH' ? 0.5 : 6, 1, 5.5, 10, turn ? C.gold : C.goldLight);
    return { width: 12, height: 12, parts: [half, frame, line([pt(6, 1), pt(6, 11)], 1.2, ink, 'butt'), ...[3.25, 8.75].flatMap((x) => [line([pt(x, 1), pt(x, 11)], 0.5, ink, 'butt'), rect(x - 1, 1, 2, 6, ink)])] };
  }
  const parts: SharpPart[] = [frame];
  for (const x of [4.17, 7.83]) parts.push(line([pt(x, 1), pt(x, 11)], 0.6, ink, 'butt'), rect(x - 1.2, 1, 2.4, 6, ink));
  return { width: 12, height: 12, parts };
}
