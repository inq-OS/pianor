import { rectBottom, rectRight, type Rect } from '../../../core/layout/rect';

const overlap = (a: Rect, b: Rect): boolean => a.x < rectRight(b) && b.x < rectRight(a) && a.y < rectBottom(b) && b.y < rectBottom(a);

/** A button as a held press looks for it again: its label and its box. */
export interface PressPlace {
  readonly label: string;
  readonly box: Rect;
}

/**
 * The button a press goes on with when its screen is drawn again between the press and its release (a save was read, the
 * keyboard was found, the window fitted): the one with the same label over the same place, the nearest of several. Null when
 * the screen no longer has it there: the press is then dropped.
 */
export function heldAgain<T extends PressPlace>(held: PressPlace, buttons: readonly T[]): T | null {
  const off = (b: PressPlace) => Math.abs(b.box.x - held.box.x) + Math.abs(b.box.y - held.box.y);
  return buttons.filter((b) => b.label === held.label && overlap(b.box, held.box)).sort((a, b) => off(a) - off(b))[0] ?? null;
}
