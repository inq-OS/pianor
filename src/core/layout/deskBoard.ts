/**
 * The close-up of the student's board, the desk (ft_Y_17 step 6): in layout cells, pure. The desk top fills the main area,
 * seen from the chair at a slight slant: the open list lies on the left as its tall sheet (each errand's picture beside its
 * tick box); in the middle, small, the counts each with its number on a paper slip (finished lists, errand coins, copper
 * coins, the level with its XP bar under it) and the week's card under them (a bar of minutes for each day from Monday, its
 * number over it and the day's mark under it); on the right a notice for each of the teacher's pieces. The door that closes it is in the top right corner. The view only draws it;
 * the picture under it is `deskCloseUpPicture` (`deskArt.ts`).
 */
import { rectRight, type Rect } from './rect';

/** The parts' sizes in cells: an errand's picture (24 fine pixels) and its tick box (28), a count's picture (56 by 40), a day's bar. */
export const DESK_BOARD = {
  errand: 12, box: 14, row: 14, sheetW: 112, spine: 14, sheetPad: 5,
  countW: 28, countH: 20, countStep: 26, countCol: 52, slipW: 20, label: 9, xpW: 46, gap: 8,
  dayW: 12, dayGap: 2, dayH: 24, mark: 6, cardPad: 5,
  noticeH: 34, daysW: 14,
  doorW: 11, doorH: 10, lip: 6, margin: 8,
} as const;
/** How far above the desk's far edge its lines meet, in desk depths: 4 makes the far edge four fifths as wide as the near. */
const SLANT = 4;
/** How many of the teacher's pieces the desk shows a notice for: the most urgent first. */
export const NOTICES = 3;
/** At most this many errands on a list (`MAX_ERRANDS`). */
const ROWS = 8;

export interface DeskBoardLayout {
  /** The whole picture: the main area. */
  readonly panel: Rect;
  /** The row where the desk's far edge meets the wall, and the row where its near edge drops to its front lip. */
  readonly far: number;
  readonly near: number;
  /** The point the desk's lines run back to (cells): a thing on the desk at row `y` is `deskScale(l, y)` of its near width. */
  readonly vanish: { readonly x: number; readonly y: number };
  /** The list's sheet, the week's card, and the paper slip each count's number is written on. */
  readonly sheet: Rect;
  readonly card: Rect;
  readonly slips: readonly Rect[];
  /** Per errand of the open list: its picture and its tick box beside it, and between them the cell a snippet's goal is written in (ft_Y_21). */
  readonly errands: readonly { readonly picture: Rect; readonly box: Rect; readonly goal: Rect }[];
  /** Finished lists, errand coins, copper coins, the level: each its picture, its number right of it on its slip. */
  readonly counts: readonly { readonly picture: Rect; readonly number: Rect }[];
  /** The level's XP bar, under the level. */
  readonly xp: Rect;
  /** The door that closes the close-up, in its top right corner (the quit icon's size). */
  readonly close: Rect;
  /** Per day from Monday: the bar's full height, the number over it and the day's mark under it. */
  readonly days: readonly { readonly bar: Rect; readonly number: Rect; readonly mark: Rect }[];
  /**
   * A notice for each of the teacher's pieces, most urgent first: its paper, the piece's name, the bar of its level against
   * the expected one, the calendar leaf painted beside the days left, and that number.
   */
  readonly notices: readonly { readonly paper: Rect; readonly title: Rect; readonly level: Rect; readonly calendar: Rect; readonly days: Rect }[];
}

/** The close-up over the whole of `area` (the main area); its parts below `top` rows, where the corners' buttons end. */
export function deskBoardLayout(area: { w: number; h: number }, top: number): DeskBoardLayout {
  const d = DESK_BOARD;
  const panel = { x: 0, y: 0, w: area.w, h: area.h };
  const near = area.h - d.lip, far = top + 8;
  const vanish = { x: area.w / 2, y: far - SLANT * (near - far) };
  const scale = (y: number) => (y - vanish.y) / (near - vanish.y);
  // a part on a paper keeps its place on it at the slant: moved toward the middle as it lies further back than the paper's middle
  const slant = (r: Rect, ref: number): Rect => ({ ...r, x: Math.round(vanish.x + ((r.x + r.w / 2 - vanish.x) * scale(r.y + r.h / 2)) / scale(ref) - r.w / 2) });
  // the papers lie on the desk, below its far edge, where the wall and the sill leave room for the mug's steam
  const room = near - (far + 2);
  const middle = (height: number) => far + 2 + Math.max(0, Math.floor((room - height) / 2));

  const sheetH = ROWS * d.row + 2 * d.sheetPad;
  const sheet = { x: d.margin + 10, y: middle(sheetH), w: d.sheetW, h: sheetH };
  const errands = Array.from({ length: ROWS }, (_, i) => {
    const y = sheet.y + d.sheetPad + i * d.row;
    const mid = sheet.y + sheet.h / 2;
    return {
      picture: slant({ x: sheet.x + 8 + d.spine, y: y + 1, w: d.errand, h: d.errand }, mid), box: slant({ x: rectRight(sheet) - 8 - d.box, y, w: d.box, h: d.box }, mid),
      goal: slant({ x: sheet.x + 8 + d.spine + d.errand + 6, y: y + 2, w: d.sheetW - 16 - d.spine - d.errand - d.box - 20, h: d.row - 4 }, mid),
    };
  });

  // the counts are small things beside the list: a 2 x 2 block, each picture with its number on a slip, the level's XP bar
  // under the level; the week's card under them, small too
  const midX = rectRight(sheet) + 16;
  const weekW = 7 * d.dayW + 6 * d.dayGap;
  const cardH = 2 * d.cardPad + d.label + 2 + d.dayH + 2 + d.mark;
  const countsH = 2 * d.countStep - (d.countStep - d.countH) + 5;
  const countY = middle(countsH + d.gap + cardH);
  const counts = Array.from({ length: 4 }, (_, i) => {
    const x = midX + (i % 2) * d.countCol, y = countY + (i >> 1) * d.countStep;
    return { picture: { x, y, w: d.countW, h: d.countH }, number: { x: x + d.countW + 3, y: y + Math.floor((d.countH - d.label) / 2), w: d.slipW - 4, h: d.label } };
  });
  const slips = counts.map((c) => ({ x: c.number.x - 2, y: c.number.y - 2, w: d.slipW, h: d.label + 4 }));
  const level = counts[3]!;
  const xp = { x: level.picture.x, y: level.picture.y + d.countH + 2, w: d.xpW, h: 3 };
  const card = { x: midX, y: countY + countsH + d.gap, w: weekW + 2 * d.cardPad, h: cardH };
  const days = Array.from({ length: 7 }, (_, i) => {
    const x = card.x + d.cardPad + i * (d.dayW + d.dayGap), y = card.y + d.cardPad;
    const mid = card.y + card.h / 2;
    return { number: slant({ x, y, w: d.dayW, h: d.label }, mid), bar: slant({ x, y: y + d.label + 2, w: d.dayW, h: d.dayH }, mid), mark: slant({ x, y: y + d.label + 2 + d.dayH + 2, w: d.dayW, h: d.mark }, mid) };
  });

  // the teacher's pieces on the right, the most room on the desk: a notice for each, with the piece's name, a bar of its
  // level against the expected one, and the days left to its deadline
  const noticeX = rectRight(card) + 14, noticeW = area.w - d.margin - 4 - noticeX;
  const noticesH = NOTICES * d.noticeH + (NOTICES - 1) * d.gap;
  const noticeY = middle(noticesH);
  const notices = Array.from({ length: NOTICES }, (_, i) => {
    const paper = { x: noticeX, y: noticeY + i * (d.noticeH + d.gap), w: noticeW, h: d.noticeH };
    const mid = paper.y + paper.h / 2;
    return {
      paper,
      title: slant({ x: paper.x + 6, y: paper.y + 5, w: paper.w - 12, h: d.label }, mid),
      level: slant({ x: paper.x + 6, y: paper.y + 21, w: paper.w - 12 - 6 - d.daysW - 8, h: 4 }, mid),
      calendar: slant({ x: rectRight(paper) - 6 - d.daysW - 8, y: paper.y + 18, w: 7, h: 9 }, mid),
      days: slant({ x: rectRight(paper) - 6 - d.daysW, y: paper.y + 18, w: d.daysW, h: d.label }, mid),
    };
  });
  const close = { x: area.w - d.margin - d.doorW, y: top, w: d.doorW, h: d.doorH };
  return { panel, far, near, vanish, sheet, card, slips, errands, counts, xp, close, days, notices };
}
