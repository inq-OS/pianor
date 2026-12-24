/**
 * The backing screen (ft_1_81): the form's sections in a row, the open section's bars four to a row with their chords, and the
 * staff with the notes that fit under them. Pure, in layout cells of the main area.
 */
import type { Rect } from './rect.ts';

/** A lead sheet has four bars to a line. */
export const BARS_A_ROW = 4;
/** `AX-3 provisional:` lines of bars shown at once; a longer section turns over to the line that plays. */
export const BAR_ROWS = 3;
/** The bars of a section shown at once. */
export const PAGE_BARS = BARS_A_ROW * BAR_ROWS;

const CARD = { x: 6, foot: 4 } as const;
const PAD = 8;
const TURN = { w: 18, h: 15, gap: 3 } as const;
const CHORDS_W = 46;
/** The staff takes at least this share of the card's height, and all that few bars leave. */
const STAFF_SHARE = 0.42;
const ROW_MOST = 36;
/** While bars are traded the staff's part is larger and one line of bars is shown, the one that plays, as high as a chord's name: the two lines of the trade over the notes that fit, which need no whole line. */
const TRADE = { rowH: 13, rows: 1, fitShare: 0.72, fitH: 0.3, mark: 18, gap: 4 } as const;

export interface BackingLayout {
  readonly card: Rect;
  /** The form's turns in order and the place to add one; at the right end, clear of it, to take the open one out, to undo and to fill it from the progressions. */
  readonly turns: readonly Rect[];
  readonly add: Rect;
  /** For a section longer than the lines shown: the lines before and after them; null for a shorter one, and while bars are traded, where the bars turn by themselves. */
  readonly pages: { readonly previous: Rect; readonly next: Rect } | null;
  readonly remove: Rect;
  readonly undo: Rect;
  readonly chords: Rect;
  /** The shown lines of bars: each bar's box and its number in the section. */
  readonly bars: readonly { readonly bar: number; readonly box: Rect }[];
  /** The staff of the notes that fit, and while bars are traded the name of their chord beside it. */
  readonly staff: Rect;
  readonly chord: Rect | null;
  /** While bars are traded: the game's four bars and under them the player's, each with a mark of whose it is at its left. */
  readonly trade: readonly { readonly mark: Rect; readonly staff: Rect }[];
}

/** The first line of bars shown, so that the line `bar` is on is in sight, with `lines` of them shown at once. */
export function firstRow(bars: number, bar: number, lines: number = BAR_ROWS): number {
  const rows = Math.ceil(bars / BARS_A_ROW);
  const page = Math.floor(bar / BARS_A_ROW / lines) * lines;
  return Math.max(0, Math.min(page, rows - lines));
}

/** `top` is the first free row under the door and the gear. */
export function backingLayout(area: { width: number; rows: number; top: number }, held: { turns: number; bars: number; bar: number; trades?: boolean }): BackingLayout {
  const card = { x: CARD.x, y: area.top, w: area.width - 2 * CARD.x, h: area.rows - area.top - CARD.foot };
  const left = card.x + PAD, right = card.x + card.w - PAD;
  const y = card.y + PAD - 1;
  const chords = { x: right - CHORDS_W, y, w: CHORDS_W, h: TURN.h };
  const undo = { x: chords.x - TURN.gap - TURN.w, y, w: TURN.w, h: TURN.h };
  const remove = { ...undo, x: undo.x - TURN.gap - TURN.w };
  const next = { ...remove, x: remove.x - TURN.gap - TURN.w };
  const pages = !held.trades && held.bars > PAGE_BARS ? { previous: { ...next, x: next.x - TURN.gap - TURN.w }, next } : null;
  const formEnd = (pages?.previous ?? remove).x;
  // a long form keeps on one line: its boxes draw together
  const step = Math.min(TURN.w + TURN.gap, (formEnd - TURN.w - 2 * TURN.gap - left) / held.turns);
  const box = (i: number, w = TURN.w): Rect => ({ x: Math.round(left + i * step), y, w: Math.min(w, Math.floor(step) - 1), h: TURN.h });
  const after = left + Math.ceil(held.turns * step);
  const add = { x: after, y, w: TURN.w, h: TURN.h };
  const top = y + TURN.h + 5;
  const bottom = card.y + card.h - 4;
  const lines = held.trades ? TRADE.rows : BAR_ROWS;
  const rows = Math.min(lines, Math.ceil(held.bars / BARS_A_ROW));
  const rowH = held.trades ? TRADE.rowH : Math.min(ROW_MOST, Math.floor((bottom - Math.round(card.h * STAFF_SHARE) - 3 - top) / rows));
  const staffTop = top + rows * rowH + 4;
  const staffH = bottom - staffTop;
  const from = left + TRADE.mark + TRADE.gap;
  const fitH = Math.floor(staffH * TRADE.fitH);
  const lineH = Math.floor((staffH - fitH) / 2);
  const staff = held.trades ? { x: from, y: bottom - fitH, w: Math.floor((right - from) * TRADE.fitShare), h: fitH } : { x: left, y: staffTop, w: right - left, h: staffH };
  const chord = held.trades ? { x: staff.x + staff.w + TRADE.gap, y: staff.y, w: right - staff.x - staff.w - TRADE.gap, h: staff.h } : null;
  const trade = !held.trades ? [] : [0, 1].map((i) => {
    const at = staffTop + i * lineH;
    return { mark: { x: left, y: at + Math.round((lineH - TRADE.mark) / 2), w: TRADE.mark, h: TRADE.mark }, staff: { x: from, y: at, w: right - from, h: lineH } };
  });
  const barW = Math.floor((right - left) / BARS_A_ROW);
  const first = firstRow(held.bars, held.bar, lines) * BARS_A_ROW;
  const shown = Math.min(held.bars - first, rows * BARS_A_ROW);
  return {
    card, turns: Array.from({ length: held.turns }, (_, i) => box(i)), add, pages, remove, undo, chords, staff, chord, trade,
    bars: Array.from({ length: shown }, (_, i) => ({ bar: first + i, box: { x: left + (i % BARS_A_ROW) * barW, y: top + Math.floor(i / BARS_A_ROW) * rowH, w: barW, h: rowH } })),
  };
}
