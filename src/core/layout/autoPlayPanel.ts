import type { Tunable } from '../autoplay/grades.ts';
import type { Rect } from './rect.ts';

/** The tunable numbers the panel shows, one row each, in this order (ft_1_57 rule 7). */
export const AUTO_PANEL_ROWS: readonly Tunable[] = ['rightShare', 'spreadMs', 'tempoScale', 'hesitateShare', 'comfortStepsPerSecond', 'slipShare'];

const PAD = 3;
const GAP = 3;
const ROW_H = 12;
const ROW_GAP = 2;
const LABEL_W = 22;
const STEP_W = 14;
const VALUE_W = 36;

export interface AutoPlayPanel {
  box: Rect;
  grades: Rect[];
  dice: Rect;
  rows: { label: Rect; minus: Rect; value: Rect; plus: Rect }[];
  /** The drawn player's seed: pressed, the player as the dice drew them again. */
  seed: Rect;
  /** Back to the grade's own numbers. */
  reset: Rect;
  /** Start: the biggest target. */
  play: Rect;
}

/**
 * The power user's auto-player panel (ft_1_57 rule 5), hung centred under the hand at the top (`hand`, a top-bar
 * corner's size), as far as the screen's sides let it: grades 1 to 5 and the dice in a row, then one row per tunable number with its minus and plus, and on
 * the right the seed, the reset and the play key. It is open only while choosing; play closes it.
 */
export function autoPlayPanel(width: number, hand: Rect): AutoPlayPanel {
  const chipsW = 6 * hand.w + 5 * GAP;
  const w = chipsW + 2 * PAD;
  const box = { x: Math.max(GAP, Math.min(width - w - GAP, Math.round(hand.x + hand.w / 2 - w / 2))), y: hand.y + hand.h + GAP, w, h: 0 };
  const left = box.x + PAD;
  const chipAt = (i: number) => ({ x: left + i * (hand.w + GAP), y: box.y + PAD, w: hand.w, h: hand.h });
  const grades = [0, 1, 2, 3, 4].map(chipAt);
  const dice = chipAt(5);
  const top = box.y + PAD + hand.h + 4;
  const rowY = (i: number) => top + i * (ROW_H + ROW_GAP);
  const rows = AUTO_PANEL_ROWS.map((_, i) => {
    const y = rowY(i);
    const label = { x: left, y, w: LABEL_W, h: ROW_H };
    const minus = { x: left + LABEL_W + 2, y, w: STEP_W, h: ROW_H };
    const value = { x: minus.x + STEP_W + 2, y, w: VALUE_W, h: ROW_H };
    const plus = { x: value.x + VALUE_W + 2, y, w: STEP_W, h: ROW_H };
    return { label, minus, value, plus };
  });
  const sideX = rows[0]!.plus.x + STEP_W + 6;
  const side = (y: number, h: number) => ({ x: sideX, y, w: box.x + box.w - PAD - sideX, h });
  const seed = side(rowY(0), ROW_H);
  const reset = side(rowY(1), ROW_H);
  const lastRow = rowY(AUTO_PANEL_ROWS.length - 1) + ROW_H;
  const play = side(rowY(2) + ROW_GAP, lastRow - rowY(2) - ROW_GAP);
  box.h = lastRow + PAD - box.y;
  return { box, grades, dice, rows, seed, reset, play };
}
