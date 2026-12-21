import type { PerformanceRewards } from '../learn/performance';
import type { Medal } from '../learn/progress';
import { PRIZE } from './learnPrizes';

/**
 * Where Performance's prize stands on the staff's sheet (ft_1_67 rule 8): the same narrow column at the top right as the other
 * stages' prizes (`PRIZE.room`); in its top cell the piece's final double barline, a thin line and a thick one, as tall as a
 * staff. Pure: the view only draws it. Sizes in staff spaces. `AX-3 provisional:` the sizes; TODO(painter, R2) in ft_1_67:
 * a plain shape until painted.
 */
export const BARLINE_PRIZE = {
  /** The lines' height (a staff's four spaces), the thin and thick lines' widths and the gap between them. */
  height: 4,
  thin: 0.25,
  gap: 0.35,
  thick: 0.8,
  /** The room the barline's box leaves round it. */
  pad: 0.4,
} as const;

interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** The final double barline in the column: its two lines' left edges and widths, their top and bottom, its box. */
export interface BarlineGlyph {
  /** The stage's medal; null before the stage is won (a faint outline). */
  medal: Medal | null;
  /** The run on the staff is for it (a soft box behind it). */
  lit: boolean;
  thin: { x: number; w: number };
  thick: { x: number; w: number };
  top: number;
  bottom: number;
  box: Box;
}

export interface PerformancePrizeColumn {
  barline: BarlineGlyph;
}

/** The column whose right edge is at `right` (layout pixels), from the top of the sheet (y 0) down, for a staff of `staffSpace`. */
export function performancePrizeColumn(staffSpace: number, right: number, rewards: PerformanceRewards, focus: { barline: boolean }): PerformancePrizeColumn {
  const S = staffSpace;
  const P = BARLINE_PRIZE;
  const cx = right - (PRIZE.room * S) / 2;
  const width = (P.thin + P.gap + P.thick) * S;
  const left = cx - width / 2;
  const top = PRIZE.top * S;
  const bottom = top + P.height * S;
  return {
    barline: {
      medal: rewards.barline.medal, lit: focus.barline,
      thin: { x: left, w: P.thin * S }, thick: { x: left + (P.thin + P.gap) * S, w: P.thick * S }, top, bottom,
      box: { x: left - P.pad * S, y: top - P.pad * S, w: width + 2 * P.pad * S, h: bottom - top + 2 * P.pad * S },
    },
  };
}
