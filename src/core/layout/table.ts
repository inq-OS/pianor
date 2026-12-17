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
} as const;

/** A flat sheet on the table: the screen row of its near edge (the screen's foot, where it runs off) and its middle column. */
export interface Table {
  /** The screen row (cells) of the near edge, where a flat cell is drawn its own width. */
  readonly near: number;
  /** The column the paper narrows toward: its middle. */
  readonly middle: number;
}

/** A flat point drawn on the screen: where it lands, and how much smaller than at the near edge it is drawn there. */
export interface OnTable {
  readonly x: number;
  readonly y: number;
  readonly scale: number;
}

/** How much smaller than at the near edge a flat point `depth` cells from it is drawn. */
function scaleAt(depth: number): number {
  return 1 / (1 + TABLE.narrow * TABLE.slant * Math.max(0, depth));
}

/** Where the flat point (`x`, `y`) lands on the screen; `y` is a flat row in the screen's frame, `table.near` the near edge. */
export function onTable(table: Table, x: number, y: number): OnTable {
  const scale = scaleAt(table.near - y);
  return { x: table.middle + (x - table.middle) * scale, y: table.near - (1 - scale) / TABLE.narrow, scale };
}

/** The flat point drawn at the screen point (`x`, `y`): the way back of `onTable`. */
export function offTable(table: Table, x: number, y: number): { x: number; y: number } {
  const scale = 1 - TABLE.narrow * (table.near - y);
  const depth = (1 / scale - 1) / (TABLE.narrow * TABLE.slant);
  return { x: table.middle + (x - table.middle) / scale, y: table.near - depth };
}

/**
 * The table under a paper whose drawn bounding box is `drawn` (its foot the near edge), and the flat plan of the paper: as
 * wide as the box at its foot and as deep as the rows it is drawn on hold.
 */
export function tableUnder(drawn: Rect): { table: Table; flat: Rect } {
  const table = { near: drawn.y + drawn.h, middle: drawn.x + drawn.w / 2 };
  const top = offTable(table, drawn.x, drawn.y).y;
  return { table, flat: { x: drawn.x, y: top, w: drawn.w, h: table.near - top } };
}

/** The screen box a flat rect is drawn in: the bounding box of its four corners on the table. */
export function drawnBox(table: Table, flat: Rect): Rect {
  const corners = [onTable(table, flat.x, flat.y), onTable(table, flat.x + flat.w, flat.y), onTable(table, flat.x, flat.y + flat.h), onTable(table, flat.x + flat.w, flat.y + flat.h)];
  const left = Math.min(...corners.map((c) => c.x)), right = Math.max(...corners.map((c) => c.x));
  const top = Math.min(...corners.map((c) => c.y)), bottom = Math.max(...corners.map((c) => c.y));
  return { x: left, y: top, w: right - left, h: bottom - top };
}

/** The table a flat paper lies on: its near edge the paper's foot, narrowing toward its middle. */
export function tableOf(flat: Rect): Table {
  return { near: flat.y + flat.h, middle: flat.x + flat.w / 2 };
}

/** The screen box (whole cells) the flat paper `flat` is drawn in on its table: as wide as it at its foot, fewer rows high. */
export function paperOnTable(flat: Rect): Rect {
  const table = tableOf(flat);
  const y = Math.floor(onTable(table, flat.x, flat.y).y);
  return { x: flat.x, y, w: flat.w, h: table.near - y };
}
