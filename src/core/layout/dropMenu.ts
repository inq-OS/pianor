import type { Rect } from './rect';

/**
 * A drop-down menu: a panel of choices that opens from a button, so a setting with many values (the 15 key
 * signatures) is one press on the choice itself instead of a cycle that a single extra press throws past. Pure.
 */
export interface DropMenuSpec {
  /** The button the menu opens from. */
  anchor: Rect;
  /** Every cell has this size; a menu of choices reads as a grid of equal buttons. */
  cell: { w: number; h: number };
  /** How low a cell may be made on a small screen, where the menu fits on neither side of its button otherwise. */
  least?: number;
  /** Cells, empty ones included (a gap in a grid keeps a column lined up). */
  count: number;
  /** So many of the last cells share one row of the menu's width, however many columns the others have: a short scale under a list. */
  foot?: number;
  /** Cells per row; rows fill left to right, top to bottom. */
  columns: number;
  /** Between cells, and from the panel's frame to the cells. */
  gap: number;
  pad: number;
  /** The rows (from 0) that begin a group of their own: a little more room stands over them (`GROUP`). */
  groups?: readonly number[];
  /** The screen the panel must stay on. */
  bounds: Rect;
  /** Which side of the button the menu opens on when it fits there (default below); a band item's opens above, toward the staff. */
  open?: 'below' | 'above';
}

export interface DropMenuLayout {
  panel: Rect;
  cells: Rect[];
}

/** Space between the button and its menu. */
const DROP = 1;
/** Space over a row that begins a group, besides the gap between rows. */
const GROUP = 3;

/**
 * Where the menu and each cell go: under the button (or above it, with `open: 'above'`) from its left edge, moved left to
 * stay on the screen, or on the other side when there is no room on the first. The panel never covers its button, so the choice it opened from stays in view;
 * a menu too tall for either side makes its cells lower, down to `least`, before it does.
 */
export function dropMenuLayout(spec: DropMenuSpec): DropMenuLayout {
  const { anchor, count, gap, pad, bounds } = spec;
  const foot = spec.foot ?? 0;
  const listed = count - foot;
  const columns = Math.max(1, Math.min(spec.columns, listed));
  const rows = Math.max(1, Math.ceil(listed / columns) + (foot > 0 ? 1 : 0));
  const apart = (row: number): number => GROUP * (spec.groups ?? []).filter((first) => first > 0 && first <= row).length;
  const right = bounds.x + bounds.w;
  const bottom = bounds.y + bounds.h;
  const between = (rows - 1) * gap + apart(rows - 1) + 2 * pad;
  // the most room on one side of the button
  const room = Math.max(bottom - (anchor.y + anchor.h + DROP), anchor.y - DROP - bounds.y);
  const fitting = Math.floor((room - between) / rows);
  const cell = { w: spec.cell.w, h: fitting < (spec.least ?? spec.cell.h) ? spec.cell.h : Math.min(spec.cell.h, fitting) };
  const w = columns * cell.w + (columns - 1) * gap + 2 * pad;
  const h = rows * cell.h + between;
  const x = Math.max(bounds.x, Math.min(right - w, anchor.x));
  const below = anchor.y + anchor.h + DROP;
  const above = anchor.y - DROP - h;
  const y = spec.open === 'above' ? (above >= bounds.y ? above : below) : below + h <= bottom ? below : Math.max(bounds.y, above);
  const rowY = (row: number): number => y + pad + row * (cell.h + gap) + apart(row);
  const shared = Math.floor((w - 2 * pad - (foot - 1) * gap) / foot);
  const cells = Array.from({ length: count }, (_, i) => (i < listed
    ? { x: x + pad + (i % columns) * (cell.w + gap), y: rowY(Math.floor(i / columns)), w: cell.w, h: cell.h }
    : { x: x + pad + (i - listed) * (shared + gap), y: rowY(rows - 1), w: shared, h: cell.h }));
  return { panel: { x, y, w, h }, cells };
}

/**
 * How a long list of choices stands in a menu under its button (`room` rows to the screen's foot, `width` cells across): as
 * few columns as show every choice, the cells narrower than `cell` only when that many columns would not fit side by side.
 */
export function listGrid(count: number, cell: { w: number; h: number }, space: { gap: number; pad: number; room: number; width: number }): { columns: number; cell: { w: number; h: number } } {
  const { gap, pad } = space;
  const rows = Math.max(1, Math.floor((space.room - DROP - 2 * pad + gap) / (cell.h + gap)));
  const columns = Math.max(1, Math.ceil(count / rows));
  const widest = Math.floor((space.width - 2 * pad - (columns - 1) * gap) / columns);
  return { columns, cell: { w: Math.min(cell.w, widest), h: cell.h } };
}

/** The choice a row on (`by` the choices of a row) or back (`-by`) from `at` of `count`: a short last row gives its last one, and the first and last row end the way. */
export function rowStep(at: number, by: number, count: number): number {
  const to = at + by, size = Math.abs(by);
  if (to < 0) return at;
  return to < count ? to : Math.floor(at / size) < Math.floor((count - 1) / size) ? count - 1 : at;
}
