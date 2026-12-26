/**
 * A stage's won prize on its way to the book (ft_1_32.AC22, d287): on the practice screen it lifts off the prize column and
 * grows into the middle of the sheet (`prizeStage`); the screen closes and the book opens; there it starts where the practice
 * screen left it and drops smoothly onto the piece's sign, into the empty place or onto the one that was there. Pure: the
 * screens only play it. Times in milliseconds.
 */
export const CLEF_FLIGHT = {
  /** How long the prize takes from the column to the middle of the sheet. */
  growMs: 700,
  /** The book stands open this long before the clef drops, the drop takes this long, and a piece that goes on to its character waits this long after the landing. */
  waitMs: 300,
  dropMs: 900,
  afterMs: 1200,
} as const;

/**
 * Over from one layer to the other in a sitting (ft_1_64 rule 17): the new layer's sign stands big on the sheet, then drops onto
 * the prize column, so the same bars asked again read as a new task, not a repeat. The first key takes it away.
 */
export const SIGN_ARRIVAL = { grow: 5, holdMs: 600, dropMs: 600, besideSpaces: 10 } as const;

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Where the clef is drawn at one moment: its centre on the screen and its scale against the grown one. */
export interface ClefPose {
  x: number;
  y: number;
  scale: number;
}

/**
 * The drop in the book, in screen pixels: from the grown clef's box (`from`, where the practice screen left it) to the box of
 * the piece's clef sign (`to`). The clef starts as it was left and shrinks to the sign's height as it drops onto it.
 */
export function clefDrop(from: Box, to: Box): { start: ClefPose; end: ClefPose } {
  return {
    start: { x: from.x + from.w / 2, y: from.y + from.h / 2, scale: 1 },
    end: { x: to.x + to.w / 2, y: to.y + to.h / 2, scale: to.h / from.h },
  };
}

/**
 * `AX-3 provisional:` the won prize in the middle of the sheet, in shares of the sheet: the box it fills, whatever the size of
 * the staff, where its centre stands (`across`: the middle, else a side that hides less of what went wrong), and the sign under it that a key goes on: its centre and its height.
 */
export const PRIZE_STAGE = { width: 0.3, height: 0.5, across: [0.5, 0.25, 0.75], middle: 0.42, cueMiddle: 0.82, cueHeight: 0.13 } as const;

/**
 * Where a won prize of `box` on the column stands in the middle of `sheet`, grown as large as its share of the sheet allows and
 * never shrunk, so it keeps off the bar above the sheet and reads the same from a small staff and a large one. `marked` are the bars the run marks
 * as wrong or uneven: the prize stands where it hides the least of them.
 */
export function prizeStage(box: Box, sheet: Box, marked: readonly Box[] = []): { scale: number; box: Box } {
  const scale = Math.max(1, Math.min((sheet.w * PRIZE_STAGE.width) / box.w, (sheet.h * PRIZE_STAGE.height) / box.h));
  const w = box.w * scale, h = box.h * scale;
  const places = PRIZE_STAGE.across.map((share) => ({ x: sheet.x + sheet.w * share - w / 2, y: sheet.y + sheet.h * PRIZE_STAGE.middle - h / 2, w, h }));
  const hidden = (at: Box) => marked.reduce((sum, bar) => sum + shared(at.x, at.w, bar.x, bar.w) * shared(at.y, at.h, bar.y, bar.h), 0);
  // the first of the least hiding: the middle when nothing is marked
  return { scale, box: places.reduce((best, at) => (hidden(at) < hidden(best) ? at : best)) };
}

/** How much of two stretches is the same. */
const shared = (a: number, aLong: number, b: number, bLong: number): number => Math.max(0, Math.min(a + aLong, b + bLong) - Math.max(a, b));

/** The place of the sign that a key goes on, under the `prize` standing on `sheet`: its centre and its height. */
export function goOnPlace(sheet: Box, prize: Box): { x: number; y: number; h: number } {
  return { x: prize.x + prize.w / 2, y: sheet.y + sheet.h * PRIZE_STAGE.cueMiddle, h: sheet.h * PRIZE_STAGE.cueHeight };
}
