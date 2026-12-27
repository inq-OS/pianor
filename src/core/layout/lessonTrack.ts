import type { Rect } from './rect';

/**
 * The numbered steps at the top right of a lesson (ft_1_39.AC7), left of the corner gear: a box a step, as wide as the room
 * beside the step's line allows, so a done step is easy to press. Pure; layout cells from the main area's top.
 */
const TRACK = { top: 1, h: 17, widest: 16, narrowest: 9, right: 26, gap: 1 } as const;

/** The boxes of `count` steps on a screen `width` wide whose centred line ends at `lineRight`. */
export function lessonTrack(width: number, count: number, lineRight: number, free = width): Rect[] {
  const right = Math.min(width - TRACK.right, free);
  const pitch = Math.max(TRACK.narrowest, Math.min(TRACK.widest, Math.floor((right - lineRight - 4) / Math.max(1, count))));
  return Array.from({ length: count }, (_, i) => ({ x: right - (count - i) * pitch, y: TRACK.top, w: pitch - TRACK.gap, h: TRACK.h }));
}
