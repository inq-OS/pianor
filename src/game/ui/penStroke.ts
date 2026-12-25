/**
 * The teacher's pen as ink (ft_1_43 rule 7): a stroke's points smoothed by perfect-freehand (d328) into the outline of a line
 * with a width. The same in live mode, on the studio's picture and in the lesson screen, where a kept drawing stands.
 */
import { getStroke } from 'perfect-freehand';
import type { PenInk } from '../../core/lessons/source';

export const PEN_COLOURS: Readonly<Record<PenInk, number>> = { red: 0xd0261c, blue: 0x1f5fd0, green: 0x1c8440 };
/** The pen's width by its picture's width. */
export const PEN_WIDTH = 0.006;

/** The outline of the line through `points` on a picture `wide`; empty for a stroke too short to see. */
export const penOutline = (points: readonly (readonly [number, number])[], wide: number): [number, number][] =>
  getStroke(points.map(([x, y]) => [x, y]), { size: PEN_WIDTH * wide, thinning: 0.4, smoothing: 0.6, streamline: 0.4 }).map(([x, y]) => [x, y]);

/** The outline as an SVG path. */
export function penPath(points: readonly (readonly [number, number])[], wide: number): string {
  const outline = penOutline(points, wide);
  return outline.length === 0 ? '' : `M${outline.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join('L')}Z`;
}
