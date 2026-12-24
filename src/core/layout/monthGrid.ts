import type { Rect } from './rect';

/** The days of a month's weeks as boxes over `area` (ft_1_26.AC4), alike in size whatever the month's weeks, so the days keep their place as she turns the months. Pure. */
export function monthGrid(area: Rect, weeks: number, most = 6): Rect[][] {
  const w = Math.floor(area.w / 7), h = Math.floor(area.h / most);
  return Array.from({ length: weeks }, (_, row) => Array.from({ length: 7 }, (_, col) => ({ x: area.x + col * w, y: area.y + row * h, w, h })));
}

/** How a day's box is tinted by its minutes of practice: 0 none, then under ten, under twenty, more. AX-3 provisional. */
export function practiceTint(minutes: number): 0 | 1 | 2 | 3 {
  if (minutes <= 0) return 0;
  return minutes < 10 ? 1 : minutes < 20 ? 2 : 3;
}
