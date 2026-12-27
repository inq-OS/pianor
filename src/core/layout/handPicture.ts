/**
 * A hand seen from above with its fingers numbered, thumb 1 to little finger 5 (ft_1_39.AC12): where each finger lies in a
 * box, for the view to draw. The right hand's thumb is on the left, the left hand is its mirror. `AX-3 provisional:` own shape.
 * Pure: no DOM, no engine.
 */
export interface HandPicture {
  /** The fingers from tip to where they meet the palm, thumb first; the number stands on the tip. */
  fingers: { finger: number; tip: { x: number; y: number }; base: { x: number; y: number } }[];
  /** A finger's width. */
  width: number;
  palm: { x: number; y: number }[];
}

/** The shape is written in a box this many units wide and high. */
export const HAND_UNITS = { w: 11, h: 10 } as const;
const FINGERS = [
  { tip: [1, 5.6], base: [4, 8.2] },
  { tip: [3.9, 1.7], base: [4, 7] },
  { tip: [5.85, 0.95], base: [5.85, 7] },
  { tip: [7.8, 1.6], base: [7.7, 7] },
  { tip: [9.75, 3.3], base: [9.4, 7] },
] as const;
const PALM = [[3.1, 5.8], [10.2, 5.8], [10, 8.6], [8.9, 10], [4.4, 10], [3.2, 8.6]] as const;
const WIDTH = 1.72;

export function handPicture(hand: 'R' | 'L', box: { x: number; y: number; h: number }): HandPicture {
  const unit = box.h / HAND_UNITS.h;
  const at = ([x, y]: readonly [number, number]) => ({ x: box.x + (hand === 'R' ? x : HAND_UNITS.w - x) * unit, y: box.y + y * unit });
  return { fingers: FINGERS.map((f, i) => ({ finger: i + 1, tip: at(f.tip), base: at(f.base) })), width: WIDTH * unit, palm: PALM.map(at) };
}
