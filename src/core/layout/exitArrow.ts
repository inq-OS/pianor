/**
 * Where an exit's arrow stands (ft_1_24.AC9): against the side of its area that the arrow points to, so it sits by the
 * picture's edge the path leaves by, centred across the area; a slanting arrow stands in the corner it points to. Pure.
 */
import type { ExitWay } from '../scene/scene';
import type { Rect } from './rect';

/** The arrow's top-left corner in the area's units, `margin` in from the side (or sides) it points to. */
export function exitArrowAt(area: Rect, way: ExitWay, size: { w: number; h: number }, margin: number): { x: number; y: number } {
  const across = (from: number, room: number, length: number) => from + Math.floor((room - length) / 2);
  const fits = (room: number, length: number) => room >= length + 2 * margin;
  const xs = { left: area.x + margin, right: area.x + area.w - margin - size.w, mid: across(area.x, area.w, size.w) };
  const ys = { up: area.y + margin, down: area.y + area.h - margin - size.h, mid: across(area.y, area.h, size.h) };
  const x = !fits(area.w, size.w) ? xs.mid : way.endsWith('left') ? xs.left : way.endsWith('right') ? xs.right : xs.mid;
  const y = !fits(area.h, size.h) ? ys.mid : way.startsWith('up') ? ys.up : way.startsWith('down') ? ys.down : ys.mid;
  return { x, y };
}
