import type { SharpIcon, SharpPart } from '../sharp/shapes';
import type { Pt } from '../staff/glyphs';
import { createBitmap, type Bitmap } from './bitmap';

/** How far `p` is from the piece of line between `a` and `b`. */
function distance(p: Pt, a: Pt, b: Pt): number {
  const dx = b.x - a.x, dy = b.y - a.y, long = dx * dx + dy * dy;
  const along = long === 0 ? 0 : Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / long));
  return Math.hypot(p.x - a.x - along * dx, p.y - a.y - along * dy);
}

const insideOf = (p: Pt, points: readonly Pt[]): boolean => points.reduce((inside, a, i) => {
  const b = points[(i + 1) % points.length]!;
  return a.y > p.y !== b.y > p.y && p.x < a.x + ((p.y - a.y) * (b.x - a.x)) / (b.y - a.y) ? !inside : inside;
}, false);

/** The palette colour `part` gives the point `p`; null where it leaves it as it is. */
function colourAt(part: SharpPart, p: Pt): number | null {
  switch (part.kind) {
    case 'rect': return p.x >= part.x && p.x < part.x + part.w && p.y >= part.y && p.y < part.y + part.h ? part.fill : null;
    case 'polygon': return insideOf(p, part.points) && !(part.holes ?? []).some((hole) => insideOf(p, hole)) ? part.fill : null;
    case 'line': {
      const ends = part.closed ? [...part.points, part.points[0]!] : part.points;
      return ends.slice(1).some((b, i) => distance(p, ends[i]!, b) <= part.width / 2) ? part.stroke : null;
    }
    case 'ellipse': {
      const reach = Math.hypot((p.x - part.cx) / part.rx, (p.y - part.cy) / part.ry), off = Math.abs(reach - 1) * Math.min(part.rx, part.ry);
      if (part.stroke !== undefined && off <= (part.width ?? 0) / 2) return part.stroke;
      return part.fill !== undefined && reach <= 1 ? part.fill : null;
    }
    case 'arc': case 'text': return null;
  }
}

/** A flat shape of the application layer (`sharp/shapes.ts`) on the adventure's pixel grid, `detail` pixels to a cell, each pixel the color at its middle. Arcs and letters are left out. */
export function pixelShape(icon: SharpIcon, detail: number): Bitmap {
  const bitmap = createBitmap(icon.width * detail, icon.height * detail);
  for (let y = 0; y < bitmap.height; y++) for (let x = 0; x < bitmap.width; x++) {
    const p = { x: (x + 0.5) / detail, y: (y + 0.5) / detail };
    for (const part of icon.parts) bitmap.pixels[y * bitmap.width + x] = colourAt(part, p) ?? bitmap.pixels[y * bitmap.width + x]!;
  }
  return bitmap;
}
