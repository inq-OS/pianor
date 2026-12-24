import type { Rect } from './rect';

/**
 * The numbered steps at the top right of a lesson (ft_1_39.AC7), left of the corner gear: a box a step, as wide as the room
 * beside the step's line allows, so a done step is easy to press. Pure; layout cells from the main area's top.
 */
const TRACK = { top: 1, h: 17, widest: 16, narrowest: 9, right: 26, gap: 1 } as const;
/** The least a box is left by the step's line, and where a line moved to the left may begin: past the Back button. */
const BESIDE_LINE = 12, LINE_LEFT = 44;
/** The room between the line and the first box: a line may end in numbers of its own. */
const LINE_GAP = 10;

/** The boxes of `count` steps on a screen `width` wide whose centred line ends at `lineRight`. */
export function lessonTrack(width: number, count: number, lineRight: number, free = width): Rect[] {
  const right = Math.min(width - TRACK.right, free);
  const pitch = Math.max(TRACK.narrowest, Math.min(TRACK.widest, Math.floor((right - lineRight - LINE_GAP) / Math.max(1, count))));
  return Array.from({ length: count }, (_, i) => ({ x: right - (count - i) * pitch, y: TRACK.top, w: pitch - TRACK.gap, h: TRACK.h }));
}

/** The middle of the step's line, `lineWidth` wide: the screen's own, or as much to the left as leaves the steps their room. */
export function lineMiddle(width: number, count: number, lineWidth: number, free = width): number {
  const most = Math.min(width - TRACK.right, free) - LINE_GAP - count * BESIDE_LINE - lineWidth;
  return Math.max(LINE_LEFT, Math.min(width / 2 - lineWidth / 2, most)) + lineWidth / 2;
}
