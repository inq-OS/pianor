import { ART_DETAIL } from '../../../../core/layout/frame';
import type { Rect } from '../../../../core/layout/rect';

/**
 * The stages of the room's one map (ft_1_62) inked on its sheet as an old chart draws its places (the maintainer's pick,
 * look A): each stage a small hill with a landmark on it, the stages joined by a dashed trail. The player's totem stands
 * on the next stage instead of its landmark (`totem.ts`); the stage's number and medal are the application's marks over it
 * (d338). Drawn on the flat sheet before it is laid on the table, so they lie flat and turned with the paper.
 *
 * `AX-3 provisional:` which landmark a stage gets goes round a short list by its place on the road, not by its layer
 * (TODO(painter, R2) in ft_1_62: a landmark of its own for each layer).
 */

/** How the sheet is inked: a place set where the skin is, or the skin there `steps` darker. */
export interface Inker {
  ink(x: number, y: number, place: number): void;
  darken(x: number, y: number, steps: number): void;
}

/** The inks' places: the dark sepia, its lighter wash and the red. */
export interface Inks {
  readonly sepia: number;
  readonly light: number;
  readonly red: number;
}

/** One stage on the flat sheet, in its fine pixels: the middle of its mark, and whether the totem stands there. */
export interface StagePlace {
  readonly x: number;
  readonly y: number;
  readonly totem: boolean;
}

/** The sizes, in fine pixels: the hill's half width and height, how far its foot lies under the stage's middle, the trail's dash and bow, and how much larger a landmark is drawn than it is written below. */
export const STAGE_INK = { hill: 30, rise: 16, foot: 14, dash: 5, gap: 3, bow: 16, landmark: 1.8 } as const;

/** Where a stage's hill top lies for its mark `box` (layout cells): the middle of the box, a little lower. The totem stands there. */
export function hillTop(box: Rect): { x: number; y: number } {
  return { x: box.x + box.w / 2, y: box.y + box.h / 2 + (STAGE_INK.foot - STAGE_INK.rise) / ART_DETAIL };
}

type Landmark = (pen: Pen, x: number, y: number) => void;

interface Pen {
  line(x0: number, y0: number, x1: number, y1: number, place: number): void;
  fill(x0: number, y0: number, x1: number, y1: number, place: number): void;
  dot(x: number, y: number, place: number): void;
  inks: Inks;
}

/** Ink the stages on the sheet: the trail first, then each hill and its landmark (none where the totem stands). */
export function inkStages(inker: Inker, inks: Inks, stages: readonly StagePlace[]): void {
  stages.slice(1).forEach((b, i) => trail(inker, inks, stages[i]!, b));
  stages.forEach((s, i) => {
    const foot = s.y + STAGE_INK.foot, top = foot - STAGE_INK.rise + 2;
    hill(inker, inks, s.x, foot);
    if (!s.totem) LANDMARKS[i % LANDMARKS.length]!(penOf(inker, inks, { x: s.x, y: top }, STAGE_INK.landmark), s.x, top);
  });
}

/**
 * The pen draws two pixels broad: laid on the table the sheet is seen on fewer rows than it has (a far stage on about two
 * thirds), and a line one pixel broad would break up there.
 */
function penOf(inker: Inker, inks: Inks, at: { x: number; y: number }, scale: number): Pen {
  const X = (x: number) => at.x + (x - at.x) * scale, Y = (y: number) => at.y + (y - at.y) * scale;
  const stamp = (x: number, y: number, place: number): void => {
    for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [1, 1]] as const) inker.ink(x + dx, y + dy, place);
  };
  return {
    inks,
    dot: (x, y, place) => stamp(X(x), Y(y), place),
    line(x0, y0, x1, y1, place) {
      const ax = X(x0), ay = Y(y0), bx = X(x1), by = Y(y1);
      const n = Math.ceil(Math.max(Math.abs(bx - ax), Math.abs(by - ay), 1));
      for (let k = 0; k <= n; k++) stamp(ax + ((bx - ax) * k) / n, ay + ((by - ay) * k) / n, place);
    },
    fill(x0, y0, x1, y1, place) {
      const l = Math.round(X(Math.min(x0, x1))), r = Math.round(X(Math.max(x0, x1)) + scale - 1);
      const t = Math.round(Y(Math.min(y0, y1))), b = Math.round(Y(Math.max(y0, y1)) + scale - 1);
      for (let y = t; y <= b; y++) for (let x = l; x <= r; x++) inker.ink(x, y, place);
    },
  };
}

/** The dashed trail from one stage's hill to the next, bowing up between them, a light wash under each dash. */
function trail(inker: Inker, inks: Inks, a: StagePlace, b: StagePlace): void {
  const from = { x: a.x + STAGE_INK.hill + 2, y: a.y + STAGE_INK.foot - 3 }, to = { x: b.x - STAGE_INK.hill - 2, y: b.y + STAGE_INK.foot - 3 };
  const bend = { x: (from.x + to.x) / 2, y: Math.min(from.y, to.y) - STAGE_INK.bow };
  let walked = 0, last = from;
  const steps = Math.ceil(Math.hypot(to.x - from.x, to.y - from.y) * 2);
  for (let k = 0; k <= steps; k++) {
    const t = k / steps, u = 1 - t;
    const p = { x: u * u * from.x + 2 * u * t * bend.x + t * t * to.x, y: u * u * from.y + 2 * u * t * bend.y + t * t * to.y };
    walked += Math.hypot(p.x - last.x, p.y - last.y);
    last = p;
    if (walked % (STAGE_INK.dash + STAGE_INK.gap) >= STAGE_INK.dash) continue;
    inker.ink(p.x, p.y + 2, inks.light);
    inker.ink(p.x, p.y, inks.sepia);
    inker.ink(p.x, p.y + 1, inks.sepia);
  }
}

/** A hill: a mound's outline in sepia, a shaded band under its brow, hatched on its right side in the light wash, a short stroke of ground at each foot. */
function hill(inker: Inker, inks: Inks, cx: number, foot: number): void {
  const { hill: half, rise } = STAGE_INK;
  for (let i = -half; i <= half; i++) {
    const y = foot - rise * (1 - (i / half) ** 2);
    inker.ink(cx + i, y, inks.sepia);
    inker.ink(cx + i, y + 1, inks.sepia);
    // a band of the wash under its brow, and hatching down its right side
    for (let k = 2; k <= 4; k++) if (y + k < foot) inker.darken(cx + i, y + k, 3);
    if (i > -half / 3 && i < half - 4 && i % 3 === 0) for (let k = 2; k <= 7; k++) if (y + k + 1 < foot) { inker.ink(cx + i + k / 2, y + k + 1, inks.light); }
  }
  for (const side of [-1, 1]) for (let k = 2; k <= 7; k++) { inker.ink(cx + side * (half + k), foot, inks.sepia); inker.ink(cx + side * (half + k), foot + 1, k % 3 === 0 ? inks.light : inks.sepia); }
}

/** A round tower, its flag red. */
const tower: Landmark = (pen, x, y) => {
  const { sepia, light, red } = pen.inks;
  pen.fill(x - 5, y - 19, x - 3, y - 1, light);
  pen.line(x - 6, y, x - 6, y - 19, sepia); pen.line(x + 6, y, x + 6, y - 19, sepia); pen.line(x - 6, y - 19, x + 6, y - 19, sepia);
  for (const dx of [-6, -2, 2, 6]) pen.fill(x + dx - 1, y - 22, x + dx, y - 20, sepia);
  pen.fill(x - 1, y - 6, x + 1, y - 1, sepia);
  pen.fill(x - 1, y - 14, x, y - 12, sepia);
  pen.line(x, y - 22, x, y - 31, sepia);
  for (let k = 0; k < 4; k++) pen.line(x + 1, y - 31 + k, x + 8 - k * 2, y - 30 + k / 2, red);
};

/** A lighthouse on its rock: banded, its lamp with rays. */
const lighthouse: Landmark = (pen, x, y) => {
  const { sepia, light, red } = pen.inks;
  pen.line(x - 6, y, x - 4, y - 22, sepia); pen.line(x + 6, y, x + 4, y - 22, sepia);
  for (const band of [6, 14]) pen.fill(x - 5 + band / 12, y - band - 2, x + 5 - band / 12, y - band, red);
  pen.fill(x - 4, y - 20, x - 3, y - 3, light);
  pen.line(x - 5, y - 22, x + 5, y - 22, sepia);
  pen.fill(x - 3, y - 27, x + 3, y - 23, light); pen.line(x - 3, y - 27, x + 3, y - 27, sepia); pen.line(x - 3, y - 23, x - 3, y - 27, sepia); pen.line(x + 3, y - 23, x + 3, y - 27, sepia);
  pen.line(x - 2, y - 28, x, y - 30, sepia); pen.line(x + 2, y - 28, x, y - 30, sepia);
  for (const [dx, dy] of [[-1, 0], [1, 0], [-0.7, -0.7], [0.7, -0.7]] as const) pen.line(x + dx * 6, y - 25 + dy * 6, x + dx * 10, y - 25 + dy * 10, light);
};

/** A fisher's hut: a steep roof, a door and a chimney. */
const hut: Landmark = (pen, x, y) => {
  const { sepia, light } = pen.inks;
  pen.fill(x - 7, y - 9, x - 4, y - 1, light);
  pen.line(x - 8, y, x - 8, y - 9, sepia); pen.line(x + 8, y, x + 8, y - 9, sepia);
  pen.line(x - 10, y - 9, x, y - 19, sepia); pen.line(x + 10, y - 9, x, y - 19, sepia); pen.line(x - 10, y - 9, x + 10, y - 9, sepia);
  for (let k = 1; k < 8; k += 2) pen.line(x - 8 + k, y - 10, x - 1, y - 17 + k / 2, light);
  pen.fill(x - 1, y - 6, x + 2, y - 1, sepia);
  pen.fill(x + 4, y - 18, x + 6, y - 13, sepia);
};

/** A grove of three round trees. */
const grove: Landmark = (pen, x, y) => {
  const { sepia, light } = pen.inks;
  for (const [dx, r, h] of [[-7, 5, 10], [6, 5, 9], [0, 6, 15]] as const) {
    pen.line(x + dx, y, x + dx, y - h + r, sepia);
    for (let k = 0; k < 48; k++) {
      const a = (k / 48) * Math.PI * 2;
      pen.dot(x + dx + Math.cos(a) * r, y - h + Math.sin(a) * r * 0.9, sepia);
    }
    pen.fill(x + dx - r + 2, y - h - 1, x + dx - r + 3, y - h + 2, light);
  }
};

const LANDMARKS: readonly Landmark[] = [tower, lighthouse, hut, grove];
