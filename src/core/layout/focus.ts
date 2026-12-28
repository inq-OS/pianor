/**
 * Keyboard focus over a screen's buttons (ft_Y_13). Pure: it works on button rectangles and says which one is
 * focused next, so the scene only has to draw the outline. The same moves can later come from another source
 * (piano keys, a gamepad), because they are abstract directions.
 */

export type FocusMove = 'up' | 'down' | 'left' | 'right';

export interface FocusRect {
  x: number;
  y: number;
  width: number;
  height: number;
  disabled?: boolean;
  /** A sign of the frame's corners (Back, the backpack, the gear), not one of the screen's own things. */
  corner?: boolean;
}

const centre = (r: FocusRect) => ({ x: r.x + r.width / 2, y: r.y + r.height / 2 });
const enabled = (r: FocusRect) => r.disabled !== true;

/** The first enabled button in the order the scene made them, or -1 when there is none. */
export function initialFocus(rects: readonly FocusRect[]): number {
  return rects.findIndex(enabled);
}

/** Distance from `from` to `to` along the move (positive when `to` lies in its direction) and sideways. */
function offsets(from: FocusRect, to: FocusRect, move: FocusMove): { along: number; across: number } {
  const a = centre(from);
  const b = centre(to);
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  switch (move) {
    case 'up': return { along: -dy, across: Math.abs(dx) };
    case 'down': return { along: dy, across: Math.abs(dx) };
    case 'left': return { along: -dx, across: Math.abs(dy) };
    case 'right': return { along: dx, across: Math.abs(dy) };
  }
}

/** How a screen's buttons stand, for the arrow keys: how much sideways drift counts against a button ahead, and how far aside one may lie and still come first. */
export interface FocusLayout {
  /** Sideways drift counts this many times the distance ahead. */
  across: number;
  /** A button drifting more than this many times its distance ahead is taken only when nothing lies nearer the line. */
  cone: number;
  /** The corners' signs are taken only when none of the screen's own things lies that way; from one of them they are like any other. */
  cornersLast: boolean;
  /** Up and Down never leave the screen's own things for a corner's sign, not even round the end; Left and Right do. */
  cornersAside?: boolean;
}

/**
 * The layouts (ft_Y_13): on a screen of rows and columns (`grid`) drift counts double, so a move keeps its row; over a
 * picture whose things stand in no rows (the room, `picture`) it counts half, so Left and Right go through the things in
 * their order across the screen, a corner, or a thing far above or below, only when nothing else lies that way.
 * On a list with signs in the corners round it (`list`, the main menu) Up and Down go round the list alone, so a step past its
 * end never lands on the door that leaves. AX-3 provisional: the weights.
 */
export const FOCUS_LAYOUT = {
  grid: { across: 2, cone: Infinity, cornersLast: false },
  picture: { across: 0.5, cone: 3, cornersLast: true },
  list: { across: 0.5, cone: Infinity, cornersLast: true, cornersAside: true },
} as const satisfies Record<string, FocusLayout>;

/**
 * The index focused after `move` from `current`: the nearest enabled button in that direction, sideways drift counted by
 * `layout` (a grid's by default, so a button straight ahead beats one far to the side). With nothing ahead the focus wraps
 * to the far side (the enabled button farthest back, nearest in line) when `wrap` is true, and stays put otherwise. With
 * no valid current focus the first enabled button is chosen; with nothing enabled the answer is -1.
 */
export function moveFocus(rects: readonly FocusRect[], current: number, move: FocusMove, wrap = true, layout: FocusLayout = FOCUS_LAYOUT.grid): number {
  const from = rects[current];
  if (from === undefined || !enabled(from)) return initialFocus(rects);
  // the best ahead within the layout's cone, and the best ahead at all
  const best = [-1, -1];
  const bestScore = [Infinity, Infinity];
  let far = -1;
  let farScore = -Infinity;
  rects.forEach((r, i) => {
    if (i === current || !enabled(r)) return;
    if (layout.cornersAside && r.corner === true && from.corner !== true && (move === 'up' || move === 'down')) return;
    const { along, across } = offsets(from, r, move);
    if (along > 0) {
      const score = along + layout.across * across;
      const last = layout.cornersLast && r.corner === true && from.corner !== true;
      for (const k of !last && across <= layout.cone * along ? [0, 1] : [1]) {
        if (score < bestScore[k]!) {
          best[k] = i;
          bestScore[k] = score;
        }
      }
    } else if (wrap) {
      const score = -along * 1000 - across;
      if (score > farScore) {
        far = i;
        farScore = score;
      }
    }
  });
  const ahead = best[0]! >= 0 ? best[0]! : best[1]!;
  if (ahead >= 0) return ahead;
  return wrap && far >= 0 ? far : current;
}

/**
 * Where the focus goes after the screen was drawn again with new buttons: the enabled button nearest to where the old
 * focused one was, so a redraw keeps the player's place. No previous focus gives the first enabled button.
 */
export function refocus(previous: FocusRect | null, rects: readonly FocusRect[]): number {
  if (previous === null) return initialFocus(rects);
  const p = centre(previous);
  let best = -1;
  let bestDistance = Infinity;
  rects.forEach((r, i) => {
    if (!enabled(r)) return;
    const c = centre(r);
    const d = (c.x - p.x) ** 2 + (c.y - p.y) ** 2;
    if (d < bestDistance) {
      best = i;
      bestDistance = d;
    }
  });
  return best;
}
