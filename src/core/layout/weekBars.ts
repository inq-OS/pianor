/**
 * The bars of a piece on a line of the teacher's This week page (ft_1_26.AC12): a square with its number for each bar while
 * they fit, else a strip of narrow bars, with room beside it for the numbers of the bars missed most.
 */
export interface WeekBars {
  /** Whether each square is wide enough for its number. */
  readonly numbered: boolean;
  /** From one bar to the next, and a bar's own width, in fine pixels (two a layout cell). */
  readonly step: number;
  readonly width: number;
  /** The room the bars take, in layout cells; 0 when none are drawn. */
  readonly strip: number;
}

/** A square with a number of two digits in it, and the share of the room a strip without numbers may take. */
const SQUARE = 12;
const STRIP_SHARE = 0.7;

/** `count` bars in a `room` of layout cells. */
export function weekBars(count: number, room: number): WeekBars {
  if (count > 0 && count * SQUARE <= room) return { numbered: true, step: 2 * SQUARE, width: 2 * SQUARE - 2, strip: count * SQUARE };
  const step = count === 0 ? 0 : Math.floor((2 * room * STRIP_SHARE) / count);
  // a gap between two bars while they are wide enough to spare it
  return { numbered: false, step, width: step >= 4 ? step - 1 : step, strip: Math.ceil((step * count) / 2) };
}
