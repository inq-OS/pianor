import type { Rect } from './rect';
import { offTable, onTable, tableOf, type Table } from './table';

/**
 * Where the piece map's parts go (ft_1_62), in layout cells: the strip at the foot of the room (rule 5) and the map pulled
 * out over it (rule 6). Pure: the scenes draw and place buttons on these boxes, and the painters draw inside them.
 */

/**
 * The tucked map at the room's lower left (the maintainer's sketch): the pulled-out map's own sheet swung round its curled
 * far left corner, down onto the room's floor, as if the map were circled shut about that corner. On the screen its top
 * edge runs from that corner down to the left, off the screen's left side, and its right edge (the grand map's top edge)
 * down to the right, off the screen's foot, so it covers the lower left corner with no floor showing. Its flat plan, in
 * layout cells: the sheet `w` by `h` (only the part near the corner shows) lying with that corner `corner` on the screen
 * (`up` rows over its foot), turned `turn` radians on the table (`table.ts`); its corner curls up less than the big
 * one's (`curl`, a share of the sheet's shown height), so the title has room. On the flat sheet the title stands along
 * the sheet's left column (`title`: its baseline `x` cells in, from row `from`, near the corner, to `to` or as far as keeps
 * it `margin` cells in from the screen's left side), so on the screen it runs along the top edge, rising to the corner; the stages lie along the sheet's top row
 * (`path`: `y` rows in, the first `from` cells along, then every `step`, zig-zagging `zig` rows to each side), so they run
 * down the right edge, as the big map's run along its top. Each built stage takes an upright mark `gate` cells square,
 * smaller for many stages, never under `least`. The title's letters stand up to `tall` flat cells over their baseline. A
 * press on it ends `foot` rows over the screen's foot and reaches `press` cells across at least.
 * `AX-3 provisional:` the sizes.
 */
export const TUCKED = {
  corner: { x: 56, up: 79 },
  turn: 0.9,
  w: 220,
  h: 90,
  curl: 0.3,
  title: { x: 28, from: 14, to: 74, margin: 9 },
  path: { y: 38, from: 76, step: 40, zig: 12 },
  gate: 12,
  least: 9,
  tall: 9,
  foot: 4,
  press: 72,
} as const;

export interface TuckedLayout {
  /** The sheet's flat plan, its top left the corner. */
  readonly flat: Rect;
  /** The table it lies on, turned about that corner. */
  readonly table: Table;
  /** The title's baseline on the flat sheet: from its first letter (left on the screen) to its end (near the corner). */
  readonly title: { readonly from: { readonly x: number; readonly y: number }; readonly to: { readonly x: number; readonly y: number } };
  /** Each stage's middle on the flat sheet, built and ahead, in order. */
  readonly stages: readonly { readonly x: number; readonly y: number }[];
  /** Each built stage's upright mark on the screen, in order. */
  readonly gates: readonly Rect[];
  /** Where a press pulls the map out (when not on the lit gate): what of it shows under the title. */
  readonly box: Rect;
}

/**
 * The tucked map at the room's lower left (rule 5) on `screen`, for `gates` built stages and `ahead` more not built: the
 * title along its top edge, the stages down its right edge in order, on a path that zig-zags as the big map's does.
 */
export function tuckedLayout(screen: { w: number; h: number }, gates: number, ahead = 0): TuckedLayout {
  const base: Table = { near: screen.h, middle: tableOf(roomMapPaper(screen)).middle, turn: 0, pivot: { x: 0, y: 0 } };
  const corner = offTable(base, TUCKED.corner.x, screen.h - TUCKED.corner.up);
  const flat = { x: corner.x, y: corner.y, w: TUCKED.w, h: TUCKED.h };
  const table: Table = { ...base, turn: TUCKED.turn, pivot: corner };
  const n = gates + ahead;
  // many stages come closer, as far as the last still shows over the screen's foot
  const { y, from, zig } = TUCKED.path;
  const step = n > 1 ? Math.min(TUCKED.path.step, Math.floor((tuckedReach(table, flat, screen.h) - from) / (n - 1))) : 0;
  const stages = Array.from({ length: n }, (_, i) => ({ x: flat.x + from + i * step, y: flat.y + y + (n > 1 ? (i % 2 === 0 ? zig : -zig) : 0) }));
  // the marks as big as the two closest stages leave room for on the screen
  const seen = stages.slice(0, gates).map((s) => onTable(table, s.x, s.y));
  const apart = Math.min(Infinity, ...seen.flatMap((a, i) => seen.slice(i + 1).map((b) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y)))));
  const size = Math.max(TUCKED.least, Math.min(TUCKED.gate, Math.floor(apart) - 2));
  const marks = seen.map((c) => ({ x: Math.round(c.x - size / 2), y: Math.round(c.y - size / 2), w: size, h: size }));
  // the title starts where its baseline is still `TUCKED.title.margin` cells in from the screen's left side
  let start = TUCKED.title.to;
  while (start > TUCKED.title.from && onTable(table, flat.x + TUCKED.title.x, flat.y + start).x < TUCKED.title.margin) start--;
  const title = { from: { x: flat.x + TUCKED.title.x, y: flat.y + start }, to: { x: flat.x + TUCKED.title.x, y: flat.y + TUCKED.title.from } };
  // the title's line: its baseline, and its letters standing up from it toward the sheet's edge
  const line = [title.from, title.to].flatMap((p) => [onTable(table, p.x, p.y), onTable(table, p.x - TUCKED.tall, p.y)]);
  const xs = [...line.map((p) => p.x), ...marks.flatMap((m) => [m.x, m.x + m.w])], ys = [...line.map((p) => p.y), ...marks.flatMap((m) => [m.y, m.y + m.h])];
  // the press: from the screen's left side and the title's top down to `foot` rows over the screen's foot (a press at the
  // very foot of a tablet's screen is a swipe), as far right as what is written reaches, and at least `press` cells, over
  // the paper below the telephone
  const top = Math.min(...ys), right = Math.max(...xs);
  const box = { x: 0, y: top, w: Math.max(right, TUCKED.press), h: screen.h - TUCKED.foot - top };
  return { flat, table, stages, gates: marks, title, box };
}

/** How far along the sheet's top row (flat cells from its corner) a stage on the path still shows a mark's height over the foot. */
function tuckedReach(table: Table, flat: Rect, foot: number): number {
  let along = TUCKED.path.from;
  while (along < flat.w && onTable(table, flat.x + along + 1, flat.y + TUCKED.path.y + TUCKED.path.zig).y < foot - TUCKED.gate) along++;
  return along;
}

/**
 * The map pulled out over the room (the maintainer's two states, ft_1_62): across the whole lower part of the screen, its
 * foot and both sides running off it, only its top left corner shown, curled up (the maintainer's sketch): its flat plan,
 * in cells of a 320 by 180 screen, centred on others; laid on the table (`table.ts`) its far edge is drawn narrower, so
 * the far corners come in onto the screen. `head` is the room over the top row: the words there stand upright on the flat
 * paper. The title's letters stand on a line `baseline` rows under the title's top, their tails ending `foot` rows under it.
 * Its middle lies `right` cells right of the screen's, so its far left corner comes in onto the screen while its far
 * right one runs off. `curl` keeps the title clear of the curled-up far left corner (`paint/mapPaper.ts`). `side` keeps the stages that
 * far in from the paper's sides, on the screen. The stages zig-zag `swing` rows apart (a prize on a high one ends under the title), each with `under` rows for the
 * words under it, which start `words.up` rows over the gate's foot at `words.scale` of the sharp text's size: as many as keep the
 * name, the bars and one number more of the leftmost stage on the screen, where the turned sheet lies lowest. `stages` is how many stages the road shows, built or still ahead (the maintainer's call: three for now). `legend`
 * is the map's legend box at its top right (the maintainer's sketch), `rows` rows of `row` cells inside `pad`, one per
 * thing the map does, its top `up` rows over the title's: `w` wide, in the paper's top right corner, its right side `side`
 * in from the paper's (inside the frame), or further in as keeps its foot `screen` cells in from the screen's right side;
 * the stages kept `gap` cells left of it.
 */
export const ROOM_MAP = { w: 380, h: 124, right: 32, edge: 5, head: 13, title: { baseline: 17, foot: 20 }, curl: 38, side: 40, swing: 12, under: 37, words: { scale: 0.75, up: 3 }, stages: 3, legend: { w: 60, row: 11, rows: 4, pad: 3, up: 0, side: 12, gap: 48, screen: 4 } } as const;

/**
 * The days practised on the room's map (rule 10): a calendar leaf `leaf` cells across, its number `count` cells wide and `line` high
 * `gap` cells right of it, the leaf's foot `foot` cells over the paper's.
 */
export const DAYS = { leaf: 11, count: 20, line: 8, gap: 2, foot: 21 } as const;

/**
 * The trinkets of the side quests won, on the room's map (rule 11): `places` of them in a row along the paper's foot under the
 * days' leaf, each `w` x `h` cells and `gap` apart, the first `left` cells left of the leaf, their feet `foot` cells over the paper's.
 */
export const TRINKET = { places: 4, w: 17, h: 12, gap: 1, left: 30, foot: 3 } as const;

/** How many places the road shows for layers not built yet, of `layers` in all with `built` of them built: up to `ROOM_MAP.stages`. */
export function stagesAhead(built: number, layers: number): number {
  return Math.max(0, Math.min(layers, ROOM_MAP.stages) - built);
}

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
  /** The swap control, bottom right; on the room's map the legend's first row. */
  readonly swap: Rect;
  /** The room's map's legend (ft_1_62 rule 6): its inked box, and its rows, each the press of one thing the map does. */
  readonly legend?: { readonly box: Rect; readonly rows: readonly Rect[] };
  /** On the room's map: the days the piece was practised (rule 10), a calendar leaf and its number, right of the last stage. */
  readonly days?: { readonly leaf: Rect; readonly count: Rect };
  /** On the room's map: the places of the trinkets of the side quests won (rule 11), each standing on its box's foot. */
  readonly trinkets?: readonly Rect[];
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
      // the words start below the next gate's ring, which stands out round the gate
      return { gate, under: { x: cx - slot / 2 + 2, y: gate.y + MAP.gate + 6, w: slot - 4, h: MAP.under } };
    }),
  };
}

/**
 * The map pulled out on its `paper` over the room (rule 6): the title at the top left, clear of the curled corner, the
 * legend with the swap at the top right, and the stages across the paper's lower part in order on a strong zig-zag, low, high, low (the
 * maintainer's sketch), each with its words under it; the first `gates` are built, then `ahead` places more for the layers
 * not built yet, sketched in on the paper (no words). No prize row: each stage shows its prize itself (the maintainer's
 * call, `paint/mapStages.ts`).
 */
export function roomMapLayout(paper: Rect, gates: number, ahead = 0, screenW = Infinity): MapLayout {
  const top = paper.y + ROOM_MAP.head;
  const { w, row, rows: n, pad, up } = ROOM_MAP.legend;
  const h = n * row + 2 * pad;
  // in the corner, as far right as the frame and the screen's side let its foot lie (the paper widens toward the eye)
  const table = tableOf(paper);
  let right = paper.x + paper.w - ROOM_MAP.legend.side;
  while (right > paper.x + w && onTable(table, right, top - up + h).x > screenW - ROOM_MAP.legend.screen) right--;
  const box = { x: right - w, y: top - up, w, h };
  const rows = Array.from({ length: n }, (_, i) => ({ x: box.x + pad, y: box.y + pad + i * row, w: w - 2 * pad, h: row }));
  const swap = rows[0]!;
  const left = paper.x + ROOM_MAP.edge + ROOM_MAP.curl;
  const title = { x: left, y: top, w: Math.max(0, box.x - 6 - left), h: MAP.prize };
  const stages = gates + ahead;
  const swing = stages > 1 ? ROOM_MAP.swing : 0;
  // the low stages as low as lets their words end on the paper; the high ones `swing` rows over them
  const low = paper.y + paper.h - ROOM_MAP.under - MAP.gate;
  const from = paper.x + ROOM_MAP.side, slot = (box.x - ROOM_MAP.legend.gap - from) / Math.max(1, stages);
  const leaf = { x: Math.round(box.x - ROOM_MAP.legend.gap), y: paper.y + paper.h - DAYS.foot - DAYS.leaf, w: DAYS.leaf, h: DAYS.leaf };
  return {
    days: { leaf, count: { x: leaf.x + leaf.w + DAYS.gap, y: leaf.y + (leaf.h - DAYS.line) / 2, w: DAYS.count, h: DAYS.line } },
    trinkets: Array.from({ length: TRINKET.places }, (_, i) => ({ x: leaf.x - TRINKET.left + i * (TRINKET.w + TRINKET.gap), y: paper.y + paper.h - TRINKET.foot - TRINKET.h, w: TRINKET.w, h: TRINKET.h })),
    title, prizes: [], swap, legend: { box, rows },
    gates: Array.from({ length: stages }, (_, i) => {
      const cx = Math.round(from + slot * (i + 0.5));
      const gate = { x: cx - MAP.gate / 2, y: low - (i % 2 === 1 ? swing : 0), w: MAP.gate, h: MAP.gate };
      return { gate, under: { x: cx - slot / 2 + 2, y: gate.y + MAP.gate - ROOM_MAP.words.up, w: slot - 4, h: ROOM_MAP.under } };
    }),
  };
}

/**
 * A side quest's mark on the room's map (ft_1_68 rule 1): a counter `size` cells across and `tall` rows deep, smaller than a
 * gate (`MAP.gate`), its count `count` cells wide and `line` high under it (one object, so the count never reads as a
 * stage's), `gap` cells off a low stage, `off` cells right of a high one with its top `rise` cells over that stage's, `apart`
 * cells between two quests beside one stage, and at least `clear` cells from every other stage's gate.
 */
export const QUEST = { size: 14, tall: 13, count: 18, line: 8, gap: 1, off: 2, rise: 8, apart: 8, clear: 8 } as const;

/**
 * Where the `k`th side quest beside the stage `stage` (its gate and the words under it) lies, off the path and under the
 * title's letters, the count under the counter: over a low stage's gate at its right, clear of its prize, of the totem on the
 * hill's left shoulder and the prize on its top; at a high stage's gate's upper right, over the path down to the next stage
 * (the zig-zag leaves that room free) and clear of that stage's totem.
 */
export function questPlace(stage: { readonly gate: Rect }, low: boolean, k: number): { mark: Rect; count: Rect } {
  const { size, tall, count: w, line: h, gap, off, rise, apart } = QUEST;
  const x = (low ? stage.gate.x + stage.gate.w / 2 + MAP.prize / 2 + 10 : stage.gate.x + stage.gate.w + off) + k * (w + apart);
  const y = stage.gate.y - (low ? gap + h + tall : rise);
  return { mark: { x: x + (w - size) / 2, y, w: size, h: tall }, count: { x, y: y + tall, w, h } };
}

/**
 * The pin with a stage's counted mistakes (ft_1_67 rule 10), in flat cells: its head `head` cells across standing `tall` over
 * its tip, the tip `off` cells from the gate's right side (on its rim), and its count (`✗12`) `count` cells wide and `line` high beside it.
 */
export const MISTAKE_PIN = { off: -2, head: 7, tall: 12, count: 15, line: 8 } as const;

/**
 * Where a stage's pin stands and its count is written: at the foot of its gate's right side, under a side quest's counter
 * (`questPlace`), clear of the totem on the hill's left shoulder and of the next stage's gate and name.
 */
export function pinPlace(stage: { readonly gate: Rect }): { tip: { x: number; y: number }; pin: Rect; count: Rect } {
  const { off, head, tall, count, line } = MISTAKE_PIN;
  const tip = { x: stage.gate.x + stage.gate.w + off, y: stage.gate.y + stage.gate.h - ROOM_MAP.words.up };
  return { tip, pin: { x: tip.x - head / 2, y: tip.y - tall, w: head, h: tall }, count: { x: tip.x + head / 2, y: tip.y - line, w: count, h: line } };
}

/**
 * Where a stage's small pin stands on the tucked map, its mark there `mark`: its tip on the mark's right edge, clear of the
 * brass note on the mark's middle and of the other marks. No count there: nothing is written on the tucked map but the title.
 */
export function tuckedPin(mark: Rect): { x: number; y: number } {
  return { x: mark.x + mark.w + 2, y: mark.y + mark.h / 2 - 1 };
}

/**
 * A long piece's bars as one filled bar under its gate (ft_1_62 rule 4): a track centred in `box` from its top, filled from the
 * left by the share of bars done, so `3/24` never has to be written.
 */
export function barMeter(done: number, of: number, box: { x: number; y: number; w: number }): { x: number; y: number; w: number; h: number; fillW: number } {
  const w = Math.min(box.w, 32);
  const share = of > 0 ? Math.min(1, Math.max(0, done / of)) : 0;
  return { x: box.x + (box.w - w) / 2, y: box.y, w, h: 3, fillW: w * share };
}

/** At most this many bars are drawn as pips under a gate; a longer piece gets `barMeter` instead. */
export const MAX_BAR_PIPS = 16;

/**
 * A gate's bars as pips under its name (ft_1_62 rule 4): one dot per bar of the piece, filled when done, in one row
 * centred in `box` at its top, closer together for a longer piece; null for a piece of more than `MAX_BAR_PIPS` bars. Dots, not "3/4", so the count never reads
 * as a time signature beside Pulse's prize (ft_1_64).
 */
export function barPips(done: number, of: number, box: { x: number; y: number; w: number }): { cx: number; cy: number; r: number; filled: boolean }[] | null {
  if (of > MAX_BAR_PIPS || of <= 0) return null;
  const step = Math.min(4, box.w / of);
  const r = step * 0.38;
  return Array.from({ length: of }, (_, i) => {
    const left = box.x + box.w / 2 - (of * step) / 2;
    return { cx: left + (i + 0.5) * step, cy: box.y + step / 2, r, filled: i < done };
  });
}
