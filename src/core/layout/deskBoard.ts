/**
 * The close-up of the student's board, the desk (ft_Y_17 step 6): in layout cells, pure. Three rows on one sheet: the open
 * list (each errand's picture over its tick box), the counts (finished lists, errand coins, copper coins, the level with its
 * XP bar under it), and the week (with the door that closes it in the corner) (a bar of minutes for each day from Monday, its number over it). The view only draws it.
 * AX-3 provisional: a placeholder sheet until the painter draws the close-up (TODO(painter) in ft_Y_17).
 */
import { rectRight, type Rect } from './rect';

/** The parts' sizes in cells: an errand's picture (24 fine pixels) and its tick box (28), a count's picture (56 by 40), a day's bar. */
export const DESK_BOARD = { pad: 8, gap: 6, errand: 12, box: 14, column: 18, countW: 28, countH: 20, countStep: 50, dayW: 14, dayGap: 6, dayH: 36, label: 9, doorW: 11, doorH: 10 } as const;
/** At most this many errands on a list (`MAX_ERRANDS`). */
const COLUMNS = 8;

export interface DeskBoardLayout {
  readonly panel: Rect;
  /** Per errand of the open list: its picture and its tick box below it. */
  readonly errands: readonly { readonly picture: Rect; readonly box: Rect }[];
  /** Finished lists, errand coins, copper coins, the level: each its picture, its number right of it. */
  readonly counts: readonly { readonly picture: Rect; readonly number: Rect }[];
  /** The level's XP bar, under the level. */
  readonly xp: Rect;
  /** The door that closes the sheet, in its top right corner (the quit icon's size). */
  readonly close: Rect;
  /** Per day from Monday: the bar's full height and the number over it. */
  readonly days: readonly { readonly bar: Rect; readonly number: Rect }[];
}

/** The close-up centred in `area` (the main area), below `top` rows. */
export function deskBoardLayout(area: { w: number; h: number }, top: number): DeskBoardLayout {
  const d = DESK_BOARD;
  const width = d.pad * 2 + Math.max(COLUMNS * d.column, 4 * d.countStep, 7 * d.dayW + 6 * d.dayGap);
  const rows = [d.errand + 2 + d.box, d.countH + 6, d.label + d.dayH];
  const height = d.pad * 2 + rows.reduce((a, b) => a + b, 0) + 2 * d.gap;
  const panel = { x: Math.floor((area.w - width) / 2), y: Math.max(top, top + Math.floor((area.h - top - height) / 2)), w: width, h: height };
  const inner = { x: panel.x + d.pad, w: width - 2 * d.pad };
  let y = panel.y + d.pad;
  const listLeft = inner.x + Math.floor((inner.w - COLUMNS * d.column) / 2);
  const errands = Array.from({ length: COLUMNS }, (_, i) => {
    const x = listLeft + i * d.column;
    return { picture: { x: x + Math.floor((d.column - d.errand) / 2), y, w: d.errand, h: d.errand }, box: { x: x + Math.floor((d.column - d.box) / 2), y: y + d.errand + 2, w: d.box, h: d.box } };
  });
  y += rows[0]! + d.gap;
  const counts = Array.from({ length: 4 }, (_, i) => {
    const x = inner.x + i * d.countStep;
    return { picture: { x, y, w: d.countW, h: d.countH }, number: { x: x + d.countW + 2, y: y + Math.floor((d.countH - d.label) / 2), w: d.countStep - d.countW - 4, h: d.label } };
  });
  const level = counts[3]!;
  const xp = { x: level.picture.x, y: y + d.countH + 2, w: d.countStep - 4, h: 3 };
  y += rows[1]! + d.gap;
  const weekLeft = inner.x + Math.floor((inner.w - (7 * d.dayW + 6 * d.dayGap)) / 2);
  const days = Array.from({ length: 7 }, (_, i) => {
    const x = weekLeft + i * (d.dayW + d.dayGap);
    return { number: { x, y, w: d.dayW, h: d.label }, bar: { x, y: y + d.label, w: d.dayW, h: d.dayH } };
  });
  const close = { x: rectRight(panel) - d.pad - d.doorW, y: panel.y + d.pad, w: d.doorW, h: d.doorH };
  return { panel, errands, counts, xp, close, days };
}
