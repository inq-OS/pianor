import type { LookPart } from '../character/studentLook';
import { LOOK_CHOICES } from '../character/studentLook';
import type { Rect } from './rect';

/**
 * The page where a player chooses the student's look (ft_1_07.AC18), in the open book: the student on the left page, on the
 * right a block of pictures for each thing to choose, a line of ink between the blocks. Layout cells. Pure.
 */
export interface LookPageLayout {
  /** Where the student stands: the middle of the feet, and the room over them. */
  readonly student: { readonly x: number; readonly foot: number; readonly height: number };
  /** The middle of the player's name, under the student. */
  readonly name: { readonly x: number; readonly y: number };
  /** Each choice's box, in the order of `LOOK_CHOICES`. */
  readonly choices: Readonly<Record<LookPart, readonly Rect[]>>;
  /** The lines between the blocks. */
  readonly rules: readonly Rect[];
}

/** Each block's rows of boxes and its share of the page's height; the hair's colours belong to the hair, so no line parts them. */
const BLOCKS: readonly { part: LookPart; perRow: number; share: number; ruled: boolean }[] = [
  { part: 'hat', perRow: 4, share: 42, ruled: true },
  { part: 'stripes', perRow: 4, share: 54, ruled: true },
  { part: 'hair', perRow: 4, share: 28, ruled: false },
  { part: 'hairColour', perRow: 4, share: 16, ruled: false },
];
/** Room over and under a line between two blocks. */
const RULE_GAP = 2;
/** Room for the name under the student's feet, and over the student's hat. */
const NAME_ROOM = 14;
const HEAD_ROOM = 4;

export function lookPage(pages: { readonly left: Rect; readonly right: Rect }): LookPageLayout {
  const { left, right } = pages;
  const ruled = BLOCKS.filter((b) => b.ruled).length;
  const free = right.h - ruled * (2 * RULE_GAP + 1), whole = BLOCKS.reduce((sum, b) => sum + b.share, 0);
  const choices = {} as Record<LookPart, Rect[]>, rules: Rect[] = [];
  let y = right.y;
  for (const { part, perRow, share, ruled: line } of BLOCKS) {
    const n = LOOK_CHOICES[part].length, rows = Math.ceil(n / perRow);
    const h = Math.floor((free * share) / whole / rows), w = Math.floor(right.w / perRow);
    choices[part] = Array.from({ length: n }, (_, i) => {
      // a row that is not full keeps the columns: between two columns the arrow keys would step over it
      return { x: right.x + Math.floor((right.w - perRow * w) / 2) + (i % perRow) * w, y: y + Math.floor(i / perRow) * h, w, h };
    });
    y += rows * h;
    if (line) {
      rules.push({ x: right.x, y: y + RULE_GAP, w: right.w, h: 1 });
      y += 2 * RULE_GAP + 1;
    }
  }
  const x = left.x + Math.floor(left.w / 2), foot = left.y + left.h - NAME_ROOM;
  return { student: { x, foot, height: foot - left.y - HEAD_ROOM }, name: { x, y: foot + 6 }, choices, rules };
}
