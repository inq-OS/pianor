/**
 * The backing screen (ft_1_81): the form's sections in a row, the open section's bars four to a row with their chords, and the
 * staff with the notes that fit under them. Pure, in layout cells of the main area.
 */
import type { Rect } from './rect.ts';

/** A lead sheet has four bars to a line. */
export const BARS_A_ROW = 4;
/** `AX-3 provisional:` lines of bars shown at once; a longer section turns over to the line that plays. */
export const BAR_ROWS = 3;

const CARD = { x: 6, foot: 4 } as const;
const PAD = 8;
const TURN = { w: 18, h: 15, gap: 3 } as const;
const CHORDS_W = 46;
/** The staff takes at least this share of the card's height, and all that few bars leave. */
const STAFF_SHARE = 0.42;
const ROW_MOST = 36;

export interface BackingLayout {
  readonly card: Rect;
  /** The form's turns in order and the place to add one; at the right end, clear of it, to take the open one out, to undo and to fill it from the progressions. */
  readonly turns: readonly Rect[];
  readonly add: Rect;
  readonly remove: Rect;
  readonly undo: Rect;
  readonly chords: Rect;
  /** The shown lines of bars: each bar's box and its number in the section. */
  readonly bars: readonly { readonly bar: number; readonly box: Rect }[];
  readonly staff: Rect;
}

/** The first line of bars shown, so that the line `bar` is on is in sight. */
export function firstRow(bars: number, bar: number): number {
  const rows = Math.ceil(bars / BARS_A_ROW);
  const at = Math.floor(bar / BARS_A_ROW);
  return Math.floor(at / BAR_ROWS) * BAR_ROWS > rows - BAR_ROWS ? Math.max(0, rows - BAR_ROWS) : Math.floor(at / BAR_ROWS) * BAR_ROWS;
}

/** `top` is the first free row under the door and the gear. */
export function backingLayout(area: { width: number; rows: number; top: number }, held: { turns: number; bars: number; bar: number }): BackingLayout {
  const card = { x: CARD.x, y: area.top, w: area.width - 2 * CARD.x, h: area.rows - area.top - CARD.foot };
  const left = card.x + PAD, right = card.x + card.w - PAD;
  const y = card.y + PAD - 1;
  const chords = { x: right - CHORDS_W, y, w: CHORDS_W, h: TURN.h };
  const undo = { x: chords.x - TURN.gap - TURN.w, y, w: TURN.w, h: TURN.h };
  const remove = { ...undo, x: undo.x - TURN.gap - TURN.w };
  // a long form keeps on one line: its boxes draw together
  const step = Math.min(TURN.w + TURN.gap, (remove.x - TURN.w - 2 * TURN.gap - left) / held.turns);
  const box = (i: number, w = TURN.w): Rect => ({ x: Math.round(left + i * step), y, w: Math.min(w, Math.floor(step) - 1), h: TURN.h });
  const after = left + Math.ceil(held.turns * step);
  const add = { x: after, y, w: TURN.w, h: TURN.h };
  const top = y + TURN.h + 5;
  const bottom = card.y + card.h - 4;
  const rows = Math.min(BAR_ROWS, Math.ceil(held.bars / BARS_A_ROW));
  const rowH = Math.min(ROW_MOST, Math.floor((bottom - Math.round(card.h * STAFF_SHARE) - 3 - top) / rows));
  const staffTop = top + rows * rowH + 4;
  const staff = { x: left, y: staffTop, w: right - left, h: bottom - staffTop };
  const barW = Math.floor((right - left) / BARS_A_ROW);
  const first = firstRow(held.bars, held.bar) * BARS_A_ROW;
  const shown = Math.min(held.bars - first, rows * BARS_A_ROW);
  return {
    card, turns: Array.from({ length: held.turns }, (_, i) => box(i)), add, remove, undo, chords, staff,
    bars: Array.from({ length: shown }, (_, i) => ({ bar: first + i, box: { x: left + (i % BARS_A_ROW) * barW, y: top + Math.floor(i / BARS_A_ROW) * rowH, w: barW, h: rowH } })),
  };
}
