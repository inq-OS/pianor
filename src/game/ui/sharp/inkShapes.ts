import type { Pt } from '../staff/glyphs';
import { line, loop, polygon, pt, type SharpIcon } from './shapes';

/** How round a sharp ink box's corners are, and how heavy its line: heavier for the one switched on. */
const ROUND = 1.8;
const BOX_LINE = { plain: 0.6, active: 1.1 } as const;

/** Points round a rectangle with its corners rounded by `r`. */
function rounded(x: number, y: number, w: number, h: number, r: number): Pt[] {
  const corners = [[x + w - r, y + r, -Math.PI / 2], [x + w - r, y + h - r, 0], [x + r, y + h - r, Math.PI / 2], [x + r, y + r, Math.PI]] as const;
  return corners.flatMap(([cx, cy, from]) => Array.from({ length: 7 }, (_, i) => pt(cx + r * Math.cos(from + (i * Math.PI) / 12), cy + r * Math.sin(from + (i * Math.PI) / 12))));
}

/**
 * What a button written on paper shows round or under its label, drawn sharp (`sharpInk`, d338): a thin ink box with rounded
 * corners, filled when the chosen one asks for it; without a box, a line under it while the pointer is on it.
 */
export function inkFrame(width: number, height: number, look: { ink: number; box: boolean; filled: boolean; active: boolean; hover: boolean }): SharpIcon {
  const { ink, box } = look;
  if (!box) return { width, height, parts: look.hover ? [line([pt(4, height - 1), pt(width - 4, height - 1)], 0.8, ink)] : [] };
  const weight = look.active ? BOX_LINE.active : BOX_LINE.plain;
  const outline = rounded(weight / 2, weight / 2, width - weight, height - weight, ROUND);
  return { width, height, parts: [look.filled ? polygon(outline, ink) : loop(outline, weight, ink)] };
}
