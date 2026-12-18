import type { Rect } from './rect';

/**
 * Where the piece map's parts go (ft_1_62), in layout cells: the strip at the foot of the room (rule 5) and the map pulled
 * out over it (rule 6). Pure: the scenes draw and place buttons on these boxes, and `pieceMapShapes` draws inside them.
 */

/**
 * The tucked map at the room's lower left (the maintainer's call: in place of the chest, its books and its rolled charts):
 * a sheet lying on the floor, its flat plan in layout cells (`x`, its top row `h` rows over the screen's foot, `w` wide, its
 * foot running off the screen) turned `turn` radians on the table, so it lies askew with its top edge rising to the right and
 * its far left corner and foot off the screen. The title goes along its top row from `titleX` (left of it the sheet is off
 * the screen), `title` rows high; the gate marks, `gate` cells, run down it from `from` to `to` (flat points, their rows under the sheet's top), zig-zagging
 * `zig` cells to each side, closer and smaller for many gates, never under `least`. `AX-3 provisional:` the sizes.
 */
export const STRIP = { x: -6, h: 106, w: 100, turn: -0.35, titleX: 8, title: 9, gate: 14, least: 9, from: { x: 44, y: 26 }, to: { x: 30, y: 88 }, zig: 10 } as const;

export interface StripLayout {
  /** What is written on the tucked map, the title and the gates (flat cells): a press here that is not on the lit gate pulls the map out. */
  readonly box: Rect;
  /** The title's line, along the sheet's top row. */
  readonly title: Rect;
  /** Each gate's mark, in order. */
  readonly gates: readonly Rect[];
}

/**
 * The tucked map at the room's lower left (rule 5) for `gates` gate marks: the title along the sheet's top, the gates down
 * it in order on a path that zig-zags, as the pulled-out map's does; laid on the table turned `STRIP.turn` (`table.ts`).
 */
export function stripLayout(screen: { w: number; h: number }, gates: number): StripLayout {
  const top = screen.h - STRIP.h;
  const title = { x: STRIP.titleX, y: top + 5, w: STRIP.x + STRIP.w - 4 - STRIP.titleX, h: STRIP.title };
  const run = Math.hypot(STRIP.to.x - STRIP.from.x, STRIP.to.y - STRIP.from.y);
  const size = Math.max(STRIP.least, Math.min(STRIP.gate, Math.floor(run / Math.max(1, gates - 1)) - 2));
  const marks = Array.from({ length: gates }, (_, i) => {
    const t = gates > 1 ? i / (gates - 1) : 0.15;
    const side = gates > 1 ? (i % 2 === 0 ? -1 : 1) : 0;
    const cx = STRIP.from.x + (STRIP.to.x - STRIP.from.x) * t + side * STRIP.zig, cy = top + STRIP.from.y + (STRIP.to.y - STRIP.from.y) * t;
    return { x: Math.round(cx - size / 2), y: Math.round(cy - size / 2), w: size, h: size };
  });
  const left = Math.min(title.x, ...marks.map((g) => g.x)), right = Math.max(title.x + title.w, ...marks.map((g) => g.x + g.w));
  const bottom = Math.max(title.y + title.h, ...marks.map((g) => g.y + g.h));
  return { box: { x: left, y: title.y, w: right - left, h: bottom - title.y }, title, gates: marks };
}

/** The flat sheet the tucked map is written on (ft_1_62 rule 5): its foot running off the bottom of `screen`. */
export function stripPaper(_strip: StripLayout, screen: { w: number; h: number }): Rect {
  return { x: STRIP.x, y: screen.h - STRIP.h, w: STRIP.w, h: STRIP.h };
}

/**
 * The map pulled out over the room (the maintainer's two states, ft_1_62): across the whole lower part of the screen, its
 * foot and both sides running off it, only its top left corner shown, curled up (the maintainer's sketch): its flat plan,
 * in cells of a 320 by 180 screen, centred on others; laid on the table (`table.ts`) its far edge is drawn narrower, so
 * the far corners come in onto the screen. `head` is the room over the top row: the words there stand upright on the flat
 * paper. Its middle lies `right` cells right of the screen's, so its far left corner comes in onto the screen while its far
 * right one runs off. `curl` keeps the title clear of the curled-up far left corner (`paint/mapPaper.ts`). `side` keeps the stages that
 * far in from the paper's sides, on the screen. The stages zig-zag `swing` rows apart, each with `under` rows of words
 * under it. `stages` is how many stages the road shows, built or still ahead (the maintainer's call: three for now).
 */
export const ROOM_MAP = { w: 400, h: 110, right: 22, edge: 5, head: 13, curl: 38, side: 40, swing: 22, under: 30, stages: 3 } as const;

/** Where the pulled-out map's paper lies on `screen`. */
export function roomMapPaper(screen: { w: number; h: number }): Rect {
  const h = Math.min(ROOM_MAP.h, screen.h);
  return { x: Math.floor((screen.w - ROOM_MAP.w) / 2) + ROOM_MAP.right, y: screen.h - h, w: ROOM_MAP.w, h };
}

/** The map's gates, the rows of words under a gate, the prize row's places, the swap button. */
export const MAP = { gate: 24, under: 30, prize: 12, prizeGap: 3, swap: { w: 20, h: 16 }, margin: 8, swing: 22 } as const;

export interface MapLayout {
  /** The title's line, from the left margin (right of the corner door) to the prize row. */
  readonly title: Rect;
  /** One place per built layer along the top right, left to right. */
  readonly prizes: readonly Rect[];
  /** Each gate on the path, in order, with the box under it for its numbers; then the places of the layers still ahead. */
  readonly gates: readonly { readonly gate: Rect; readonly under: Rect }[];
  /** The swap control, bottom right. */
  readonly swap: Rect;
}

/**
 * The map pulled out over the room (rule 6) on `screen` cells, `top` rows under the corner door and gear, `left` the first
 * column clear of the door: the title and the prize row along the top, the gates across the middle in order on a path that
 * swings up and down, as the map's sketch, and the swap control in the bottom right corner.
 */
export function mapLayout(screen: { w: number; h: number }, top: number, left: number, gates: number): MapLayout {
  const prizeWidth = gates * MAP.prize + Math.max(0, gates - 1) * MAP.prizeGap;
  const prizeX = screen.w - MAP.margin - prizeWidth;
  const prizes = Array.from({ length: gates }, (_, i) => ({ x: prizeX + i * (MAP.prize + MAP.prizeGap), y: top + 2, w: MAP.prize, h: MAP.prize }));
  const title = { x: left, y: top + 2, w: Math.max(0, prizeX - 6 - left), h: MAP.prize };
  const swap = { x: screen.w - MAP.margin - MAP.swap.w, y: screen.h - MAP.margin - MAP.swap.h, w: MAP.swap.w, h: MAP.swap.h };
  const bandTop = top + MAP.prize + 10;
  const bandBottom = swap.y - 4;
  const middle = Math.round((bandTop + bandBottom) / 2 - MAP.under / 2);
  const slot = (screen.w - 2 * MAP.margin) / Math.max(1, gates);
  const swing = gates > 1 ? MAP.swing : 0;
  return {
    title, prizes, swap,
    gates: Array.from({ length: gates }, (_, i) => {
      const cx = Math.round(MAP.margin + slot * (i + 0.5));
      const cy = middle + (i % 2 === 0 ? swing / 2 : -swing / 2);
      const gate = { x: cx - MAP.gate / 2, y: cy - MAP.gate / 2, w: MAP.gate, h: MAP.gate };
      // the words start below the next gate's ring (`gateMark`), which stands out round the gate
      return { gate, under: { x: cx - slot / 2 + 2, y: gate.y + MAP.gate + 6, w: slot - 4, h: MAP.under } };
    }),
  };
}

/**
 * The map pulled out on its `paper` over the room (rule 6): the title at the top left, clear of the curled corner, the swap
 * at the top right, and the stages across the paper's lower part in order on a strong zig-zag, low, high, low (the
 * maintainer's sketch), each with its words under it; the first `gates` are built, then `ahead` places more for the layers
 * not built yet, sketched in on the paper (no words). No prize row: each stage shows its prize itself (the maintainer's
 * call, `paint/mapStages.ts`).
 */
export function roomMapLayout(paper: Rect, gates: number, ahead = 0): MapLayout {
  const top = paper.y + ROOM_MAP.head;
  const swap = { x: paper.x + paper.w - ROOM_MAP.side - MAP.swap.w, y: top - 2, w: MAP.swap.w, h: MAP.swap.h };
  const left = paper.x + ROOM_MAP.edge + ROOM_MAP.curl;
  const title = { x: left, y: top, w: Math.max(0, swap.x - 6 - left), h: MAP.prize };
  const stages = gates + ahead;
  const swing = stages > 1 ? ROOM_MAP.swing : 0;
  // the low stages as low as lets their words end on the paper; the high ones `swing` rows over them
  const low = paper.y + paper.h - ROOM_MAP.under - MAP.gate;
  const from = paper.x + ROOM_MAP.side, slot = (paper.w - 2 * ROOM_MAP.side) / Math.max(1, stages);
  return {
    title, prizes: [], swap,
    gates: Array.from({ length: stages }, (_, i) => {
      const cx = Math.round(from + slot * (i + 0.5));
      const gate = { x: cx - MAP.gate / 2, y: low - (i % 2 === 1 ? swing : 0), w: MAP.gate, h: MAP.gate };
      return { gate, under: { x: cx - slot / 2 + 2, y: gate.y + MAP.gate, w: slot - 4, h: ROOM_MAP.under } };
    }),
  };
}

/**
 * A long piece's bars as one filled bar under its gate (ft_1_62 rule 4): a track centred in `box` from its top, filled from the
 * left by the share of bars done, so `3/24` never has to be written (TODO(painter, R2) in ft_1_62: a plain track and fill until painted).
 */
export function barMeter(done: number, of: number, box: { x: number; y: number; w: number }): { x: number; y: number; w: number; h: number; fillW: number } {
  const w = Math.min(box.w, 32);
  const share = of > 0 ? Math.min(1, Math.max(0, done / of)) : 0;
  return { x: box.x + (box.w - w) / 2, y: box.y, w, h: 3, fillW: w * share };
}

/** At most this many bars are drawn as pips under a gate; a longer piece gets `barMeter` instead. */
export const MAX_BAR_PIPS = 16;

/**
 * A gate's bars as pips under its name (ft_1_62 rule 4): one dot per bar of the piece, filled when done, eight to a row,
 * centred in `box` from its top; null for a piece of more than `MAX_BAR_PIPS` bars. Dots, not "3/4", so the count never reads
 * as a time signature beside Pulse's prize (ft_1_64).
 */
export function barPips(done: number, of: number, box: { x: number; y: number; w: number }): { cx: number; cy: number; r: number; filled: boolean }[] | null {
  if (of > MAX_BAR_PIPS || of <= 0) return null;
  const perRow = Math.min(8, of);
  const step = Math.min(4, box.w / perRow);
  const r = step * 0.38;
  return Array.from({ length: of }, (_, i) => {
    const row = Math.floor(i / 8);
    const inRow = Math.min(8, of - row * 8);
    const left = box.x + box.w / 2 - (inRow * step) / 2;
    return { cx: left + ((i % 8) + 0.5) * step, cy: box.y + (row + 0.5) * step, r, filled: i < done };
  });
}
