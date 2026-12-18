import type { Rect } from './rect';

/**
 * The room's one map lies flat, as a map laid on a table seen from above at an angle (the maintainer's call, ft_1_62), never
 * held up in front of the eye. Its paper is laid out flat (the flat plan: what the paper says where, in layout cells, as if
 * seen square on at its near edge) and this plane carries every point of the flat plan to the screen: rows further from the
 * near edge come closer together and the paper narrows toward its far edge, its sides straight lines.
 *
 * The plane is not the room's own camera: a sheet on the room's floor or a table at the camera's height would narrow to a
 * third over the rows the map takes and its far marks would no longer read (AX-0). It is the hand's perspective, as the
 * 1991 game draws a map on a table: enough to lie flat, no more.
 */
export const TABLE = {
  /** How much narrower the paper is drawn for each screen row (cell) above its near edge: a share of its width. */
  narrow: 0.0045,
  /** How tall a flat cell is drawn at the near edge, as a share of its width there: under 1, the paper is seen at a slant. */
  slant: 0.8,
  /** How far the map is turned on the table, in radians: a little, its far edge rising to the right (the maintainer's sketch). */
  turn: -0.09,
} as const;

/**
 * A flat sheet on the table: the screen row of its near edge (the screen's foot, where it runs off) and its middle column,
 * and how far the sheet is turned on the table (radians) about its `pivot` (a flat point), before the table is seen.
 */
export interface Table {
  /** The screen row (cells) of the near edge, where a flat cell is drawn its own width. */
  readonly near: number;
  /** The column the paper narrows toward: its middle. */
  readonly middle: number;
  readonly turn: number;
  readonly pivot: { readonly x: number; readonly y: number };
}

/** A flat point drawn on the screen: where it lands, and how much smaller than at the near edge it is drawn there. */
export interface OnTable {
  readonly x: number;
  readonly y: number;
  readonly scale: number;
}

/** How much smaller than at the near edge a flat point `depth` cells from it is drawn. */
function scaleAt(depth: number): number {
  return 1 / (1 + TABLE.narrow * TABLE.slant * depth);
}

/** A flat point turned by `turn` about `pivot`. */
function turned(turn: number, pivot: { x: number; y: number }, x: number, y: number): { x: number; y: number } {
  const c = Math.cos(turn), s = Math.sin(turn), dx = x - pivot.x, dy = y - pivot.y;
  return { x: pivot.x + dx * c - dy * s, y: pivot.y + dx * s + dy * c };
}

/**
 * Where the flat point (`x`, `y`) of the sheet lands on the screen; `y` is a flat row in the screen's frame, `table.near`
 * the near edge. The sheet is turned on the table first, then the table is seen.
 */
export function onTable(table: Table, x: number, y: number): OnTable {
  const p = turned(table.turn, table.pivot, x, y);
  const scale = scaleAt(table.near - p.y);
  return { x: table.middle + (p.x - table.middle) * scale, y: table.near - (1 - scale) / TABLE.narrow, scale };
}

/** The flat point of the sheet drawn at the screen point (`x`, `y`): the way back of `onTable`. */
export function offTable(table: Table, x: number, y: number): { x: number; y: number } {
  const scale = 1 - TABLE.narrow * (table.near - y);
  const depth = (1 / scale - 1) / (TABLE.narrow * TABLE.slant);
  return turned(-table.turn, table.pivot, table.middle + (x - table.middle) / scale, table.near - depth);
}

/** The screen angle (radians) of the sheet's own rows at the flat point (`x`, `y`): a line of words written there turns with it. */
export function angleOnTable(table: Table, x: number, y: number): number {
  const a = onTable(table, x - 0.5, y), b = onTable(table, x + 0.5, y);
  return Math.atan2(b.y - a.y, b.x - a.x);
}

/** The screen box a flat rect is drawn in: the bounding box of its four corners on the table. */
export function drawnBox(table: Table, flat: Rect): Rect {
  const corners = [onTable(table, flat.x, flat.y), onTable(table, flat.x + flat.w, flat.y), onTable(table, flat.x, flat.y + flat.h), onTable(table, flat.x + flat.w, flat.y + flat.h)];
  const left = Math.min(...corners.map((c) => c.x)), right = Math.max(...corners.map((c) => c.x));
  const top = Math.min(...corners.map((c) => c.y)), bottom = Math.max(...corners.map((c) => c.y));
  return { x: left, y: top, w: right - left, h: bottom - top };
}

/** The table a flat paper lies on: its near edge the paper's foot (the screen's), narrowing toward its middle, the paper turned `turn` (a little, by default) about its middle. */
export function tableOf(flat: Rect, turn: number = TABLE.turn): Table {
  return { near: flat.y + flat.h, middle: flat.x + flat.w / 2, turn, pivot: { x: flat.x + flat.w / 2, y: flat.y + flat.h / 2 } };
}

/** How far the paper's foot reaches on past the screen's, so that turned it still runs off the screen at both sides (cells). */
export const PAPER_FOOT = 60;

/**
 * The screen box (whole cells) the flat paper `flat` is drawn in on its table, turned `turn`: round its far corners and its foot,
 * which runs on `PAPER_FOOT` past the near edge and is cut there, at the screen's foot.
 */
export function paperOnTable(flat: Rect, turn: number = TABLE.turn): Rect {
  const table = tableOf(flat, turn);
  const box = drawnBox(table, { ...flat, h: flat.h + PAPER_FOOT });
  const x = Math.floor(box.x), y = Math.floor(box.y);
  return { x, y, w: Math.ceil(box.x + box.w) - x, h: table.near - y };
}
