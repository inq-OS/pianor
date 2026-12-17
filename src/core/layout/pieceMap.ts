import type { Rect } from './rect';

/**
 * Where the piece map's parts go (ft_1_62), in layout cells: the strip at the foot of the room (rule 5) and the map pulled
 * out over it (rule 6). Pure: the scenes draw and place buttons on these boxes, and `pieceMapShapes` draws inside them.
 */

/** The strip's gate marks: their size, the gap between two, the room round them, the title's row, the gap to the screen's foot. */
export const STRIP = { gate: 14, gap: 8, pad: 5, title: 9, foot: 3, minWidth: 60, maxWidth: 130, paper: 3, paperTop: 7 } as const;

export interface StripLayout {
  /** The whole strip: a press here that is not on the lit gate pulls the map out. */
  readonly box: Rect;
  /** The title's line, top-left of the strip. */
  readonly title: Rect;
  /** Each gate's mark, in order. */
  readonly gates: readonly Rect[];
}

/**
 * The strip at the room's foot for `gates` gate marks under a title `titleWidth` cells wide, centred under the rug on a
 * `screen` of layout cells (rule 5): as narrow as the title and the gates allow and never wider than `STRIP.maxWidth`, so
 * the room's sides (the books, the bed, the stove, the door) stay free; a longer title is cut. `AX-3 provisional:` the sizes. The paper round it is `stripPaper`, laid flat on the table (`table.ts`).
 */
export function stripLayout(screen: { w: number; h: number }, gates: number, titleWidth = 0): StripLayout {
  const row = gates * STRIP.gate + Math.max(0, gates - 1) * STRIP.gap;
  const w = Math.min(STRIP.maxWidth, Math.max(STRIP.minWidth, row + 2 * STRIP.pad, Math.ceil(titleWidth) + 2 * STRIP.pad));
  const h = STRIP.pad + STRIP.title + STRIP.gate + STRIP.pad;
  const box = { x: Math.floor((screen.w - w) / 2), y: screen.h - STRIP.foot - h, w, h };
  const gateTop = box.y + STRIP.pad + STRIP.title;
  const first = box.x + STRIP.pad;
  // many gates close up so the strip keeps its width
  const gap = gates > 1 ? Math.min(STRIP.gap, Math.floor((w - 2 * STRIP.pad - gates * STRIP.gate) / (gates - 1))) : 0;
  return {
    box,
    title: { x: box.x + STRIP.pad, y: box.y + STRIP.pad - 2, w: w - 2 * STRIP.pad, h: STRIP.title },
    gates: Array.from({ length: gates }, (_, i) => ({ x: first + i * (STRIP.gate + gap), y: gateTop, w: STRIP.gate, h: STRIP.gate })),
  };
}

/**
 * The flat paper the strip is written on (the tucked map, ft_1_62): `STRIP.paper` cells wider than the strip on each side and
 * `STRIP.paperTop` over it (the title stands upright on the paper lying flat, so it needs more room over it), its foot running
 * off the bottom of `screen`, so the map lies tucked half off the screen.
 */
export function stripPaper(strip: StripLayout, screen: { w: number; h: number }): Rect {
  const { box } = strip;
  const y = box.y - STRIP.paperTop;
  return { x: box.x - STRIP.paper, y, w: box.w + 2 * STRIP.paper, h: screen.h - y };
}

/**
 * The map pulled out over the room (the maintainer's two states, ft_1_62): from the books at the left to the pile of sheets
 * at the right, over the rug, its foot running off the screen's bottom: its flat plan, in cells of a 320 by 180 screen,
 * centred on others; laid on the table (`table.ts`) it is drawn on fewer rows. `head` is the room over the top row: the
 * words there stand upright on the flat paper. `curl` keeps the title clear of the curled-up far left corner
 * (`paint/mapPaper.ts`); `lower` sets the stages that much
 * lower, their words nearer the foot, so the totem standing on a stage stays clear of the title. `ahead` is the share of a
 * built gate's width a stage still ahead takes.
 */
export const ROOM_MAP = { w: 246, h: 97, edge: 5, head: 13, swing: 4, curl: 14, lower: 4, ahead: 0.5 } as const;

/** Where the pulled-out map's paper lies on `screen`. */
export function roomMapPaper(screen: { w: number; h: number }): Rect {
  const h = Math.min(ROOM_MAP.h, screen.h);
  return { x: Math.floor((screen.w - ROOM_MAP.w) / 2), y: screen.h - h, w: ROOM_MAP.w, h };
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
 * The map pulled out on its `paper` over the room (rule 6): the title at the top left, then the swap and the prize row at the
 * top right, and the gates across the paper's lower part in order on a path that swings a little up and down, each with its
 * words under it, then `ahead` places more for the layers not built yet, sketched in on the paper (no prize place, no words).
 * Kept low, so the room shows over it (`ROOM_MAP`).
 */
export function roomMapLayout(paper: Rect, gates: number, ahead = 0): MapLayout {
  const top = paper.y + ROOM_MAP.head, right = paper.x + paper.w - ROOM_MAP.edge - 3;
  const prizeWidth = gates * MAP.prize + Math.max(0, gates - 1) * MAP.prizeGap;
  const prizeX = right - prizeWidth;
  const prizes = Array.from({ length: gates }, (_, i) => ({ x: prizeX + i * (MAP.prize + MAP.prizeGap), y: top, w: MAP.prize, h: MAP.prize }));
  const swap = { x: prizeX - 6 - MAP.swap.w, y: top - 2, w: MAP.swap.w, h: MAP.swap.h };
  const left = paper.x + ROOM_MAP.edge + ROOM_MAP.curl;
  const title = { x: left, y: top, w: Math.max(0, swap.x - 6 - left), h: MAP.prize };
  const stages = gates + ahead;
  const swing = stages > 1 ? ROOM_MAP.swing : 0;
  const bandTop = Math.max(title.y + title.h, swap.y + swap.h) + 4;
  // the gates' middle row: as low as lets the words under the swung-down gate end on the paper, never so high that the
  // swung-up gate meets the top row
  const middle = Math.max(bandTop + MAP.gate / 2 + swing / 2, paper.y + paper.h - MAP.gate / 2 - (MAP.under - ROOM_MAP.lower) - swing / 2);
  // a built gate takes a full slot, room for its words; a stage ahead, with no words, a narrower one
  const inner = paper.x + paper.w - ROOM_MAP.edge - 5 - left;
  const weight = (i: number) => (i < gates ? 1 : ROOM_MAP.ahead);
  const unit = inner / Math.max(1, gates + ahead * ROOM_MAP.ahead);
  const starts = Array.from({ length: stages }, (_, i) => Array.from({ length: i }, (_, k) => weight(k)).reduce((a, b) => a + b, 0) * unit);
  return {
    title, prizes, swap,
    gates: Array.from({ length: stages }, (_, i) => {
      const slot = weight(i) * unit;
      const cx = Math.round(left + starts[i]! + slot / 2);
      const cy = middle + (i % 2 === 0 ? swing / 2 : -swing / 2);
      const gate = { x: cx - MAP.gate / 2, y: cy - MAP.gate / 2, w: MAP.gate, h: MAP.gate };
      // the words right under the stage: its hill's foot lies low in its box (`paint/mapStages.ts`)
      return { gate, under: { x: cx - slot / 2 + 2, y: gate.y + MAP.gate, w: slot - 4, h: MAP.under - ROOM_MAP.lower } };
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
