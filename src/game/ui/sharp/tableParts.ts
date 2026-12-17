import { onTable, type Table } from '../../../core/layout/table';
import type { Pt } from '../staff/glyphs';
import type { Rect } from '../../../core/layout/rect';
import { pt, scaleParts, type SharpIcon, type SharpPart } from './shapes';

/**
 * Sharp parts written on the room's one map, carried from the map's flat plan onto its paper as it lies on the table
 * (`core/layout/table.ts`, ft_1_62): every outline point goes through the plane, so a gate's square lies flat with the paper,
 * and a stroke thins with the distance. Words and numbers stay upright, only smaller further off, so they still read (AX-0).
 * `parts` are in flat cells in the screen's frame; the parts returned are in screen cells less `origin`.
 */
export function partsOnTable(parts: readonly SharpPart[], table: Table, origin: Pt): SharpPart[] {
  const at = (p: Pt): Pt => {
    const q = onTable(table, p.x, p.y);
    return pt(q.x - origin.x, q.y - origin.y);
  };
  const scaleAt = (p: Pt): number => onTable(table, p.x, p.y).scale;
  return parts.map((part): SharpPart => {
    switch (part.kind) {
      case 'rect': return { kind: 'polygon', points: roundedRect(part.x, part.y, part.w, part.h, part.round ?? 0).map(at), fill: part.fill };
      case 'line': return { ...part, points: part.points.map(at), width: part.width * scaleAt(part.points[0]!) };
      case 'polygon': return { ...part, points: part.points.map(at), ...(part.holes ? { holes: part.holes.map((hole) => hole.map(at)) } : {}) };
      case 'ellipse': {
        const ring = oval(part.cx, part.cy, part.rx, part.ry);
        const k = scaleAt(pt(part.cx, part.cy));
        if (part.fill === undefined) return { kind: 'line', points: ring.map(at), width: (part.width ?? 1) * k, stroke: part.stroke ?? 0, closed: true };
        return { kind: 'polygon', points: ring.map(at), fill: part.fill };
      }
      case 'arc': {
        const steps = 16, points: Pt[] = [];
        for (let i = 0; i <= steps; i++) {
          const a = part.from + ((part.to - part.from) * i) / steps;
          points.push(pt(part.cx + Math.cos(a) * part.r, part.cy + Math.sin(a) * part.r));
        }
        return { kind: 'line', points: points.map(at), width: part.width * scaleAt(pt(part.cx, part.cy)), stroke: part.stroke };
      }
      case 'text': {
        // upright: its foot point goes through the plane and it is written smaller by the plane's scale there
        const k = scaleAt(pt(part.x, part.top + part.cap));
        const foot = at(pt(part.x, part.top + part.cap));
        return { ...part, x: foot.x, top: foot.y - part.cap * k, cap: part.cap * k };
      }
    }
  });
}

/** A rect with rounded corners as an outline, a few points to each corner. */
function roundedRect(x: number, y: number, w: number, h: number, round: number): Pt[] {
  const r = Math.max(0, Math.min(round, w / 2, h / 2));
  if (r === 0) return [pt(x, y), pt(x + w, y), pt(x + w, y + h), pt(x, y + h)];
  const out: Pt[] = [];
  const corner = (cx: number, cy: number, from: number) => {
    for (let i = 0; i <= 4; i++) {
      const a = from + (Math.PI / 2) * (i / 4);
      out.push(pt(cx + Math.cos(a) * r, cy + Math.sin(a) * r));
    }
  };
  corner(x + w - r, y + r, -Math.PI / 2);
  corner(x + w - r, y + h - r, 0);
  corner(x + r, y + h - r, Math.PI / 2);
  corner(x + r, y + r, Math.PI);
  return out;
}

/** An ellipse as an outline of points. */
function oval(cx: number, cy: number, rx: number, ry: number): Pt[] {
  const steps = 28;
  return Array.from({ length: steps }, (_, i) => {
    const a = (2 * Math.PI * i) / steps;
    return pt(cx + Math.cos(a) * rx, cy + Math.sin(a) * ry);
  });
}

/** `icon`, drawn with its top-left at the flat point `at`, carried onto the table and made a picture of the screen box `drawn`. */
export function iconOnTable(icon: SharpIcon, at: Pt, table: Table, drawn: Rect): SharpIcon {
  return { width: drawn.w, height: drawn.h, parts: partsOnTable(scaleParts(icon.parts, 1, pt(0, 0), at), table, pt(drawn.x, drawn.y)) };
}
