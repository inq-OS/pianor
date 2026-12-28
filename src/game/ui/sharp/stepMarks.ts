import { C } from '../pixel/palette';
import { polygon, pt, type SharpIcon } from './shapes';

/** The width of the two arrows, in art pixels. */
export const STEP_MARKS_WIDTH = 5;

/** An arrow up over an arrow down beside a number that turns both ways (ft_1_20.AC33); the one that can go no further is dim. */
export function stepMarks(up: boolean, down: boolean): SharpIcon {
  const colour = (can: boolean) => (can ? C.honey : C.honeyDark);
  return { width: STEP_MARKS_WIDTH, height: 9, parts: [polygon([pt(0, 3.5), pt(2.5, 0), pt(5, 3.5)], colour(up)), polygon([pt(0, 5.5), pt(2.5, 9), pt(5, 5.5)], colour(down))] };
}
