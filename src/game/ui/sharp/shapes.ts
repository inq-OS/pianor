import { sharpFontSize } from '../../../core/text/sharpText';
import { STAFF_FONT } from '../staff/staffFont';
import type { Pt } from '../staff/glyphs';

/**
 * The application layer's icons as flat vector shapes (d338): plain data, no Phaser, drawn by `SharpImage` at the screen's
 * own resolution so they stay sharp under the screen's zoom. A shape lies in the same box as the pixel icon it replaces, in
 * art pixels (y down; the pixel at column x covers x to x + 1), so a button keeps its layout. Colours are palette indexes, as
 * a bitmap's, so a button tints a sharp icon as it tints the pixel one (`iconColours`). Words and digits in an icon are the
 * shipped clear font (`STAFF_FONT`, d288), never a font of the computer.
 */
export type SharpPart =
  /** A filled rectangle, its corners rounded by `round`. */
  | { kind: 'rect'; x: number; y: number; w: number; h: number; fill: number; round?: number }
  /** A line through `points`, `width` thick, its ends round unless `cap` says otherwise; `closed` joins its ends. */
  | { kind: 'line'; points: readonly Pt[]; width: number; stroke: number; cap?: 'round' | 'butt' | 'square'; closed?: boolean }
  /** A filled polygon, `holes` cut through it. */
  | { kind: 'polygon'; points: readonly Pt[]; fill: number; holes?: readonly (readonly Pt[])[] }
  /** An ellipse, filled and/or outlined (`width` thick, the line centred on the ellipse). */
  | { kind: 'ellipse'; cx: number; cy: number; rx: number; ry: number; fill?: number; stroke?: number; width?: number }
  /** Part of a circle's outline from angle `from` to `to` (radians, clockwise from three o'clock, as the canvas). */
  | { kind: 'arc'; cx: number; cy: number; r: number; from: number; to: number; width: number; stroke: number }
  /** Letters or digits in the shipped font, bold (and `italic`, as the staff writes a dynamic): their capitals `cap` tall from `top`, centred on `x` (or starting at it); `cut` cuts them out of what is drawn under them. */
  | { kind: 'text'; text: string; x: number; top: number; cap: number; fill: number; align?: 'center' | 'left'; italic?: boolean; cut?: boolean };

export interface SharpIcon {
  readonly width: number;
  readonly height: number;
  readonly parts: readonly SharpPart[];
}

export const rect = (x: number, y: number, w: number, h: number, fill: number, round?: number): SharpPart => ({ kind: 'rect', x, y, w, h, fill, ...(round === undefined ? {} : { round }) });
export const line = (points: readonly Pt[], width: number, stroke: number, cap?: 'round' | 'butt' | 'square'): SharpPart => ({ kind: 'line', points, width, stroke, ...(cap ? { cap } : {}) });
export const loop = (points: readonly Pt[], width: number, stroke: number): SharpPart => ({ kind: 'line', points, width, stroke, closed: true });
export const polygon = (points: readonly Pt[], fill: number): SharpPart => ({ kind: 'polygon', points, fill });
export const ellipse = (cx: number, cy: number, rx: number, ry: number, look: { fill?: number; stroke?: number; width?: number }): SharpPart => ({ kind: 'ellipse', cx, cy, rx, ry, ...look });
export const arc = (cx: number, cy: number, r: number, from: number, to: number, width: number, stroke: number): SharpPart => ({ kind: 'arc', cx, cy, r, from, to, width, stroke });
export const text = (value: string, x: number, top: number, cap: number, fill: number, align: 'center' | 'left' = 'center', italic = false): SharpPart => ({ kind: 'text', text: value, x, top, cap, fill, align, ...(italic ? { italic } : {}) });
export const pt = (x: number, y: number): Pt => ({ x, y });

/** The canvas font of a sharp icon's letters with capitals `cap` tall, at `resolution` screen pixels to an art pixel: always the shipped font, its italic for a dynamic. */
export function sharpIconFont(cap: number, resolution: number, italic = false): string {
  return `${italic ? 'italic ' : ''}bold ${sharpFontSize(cap) * resolution}px ${STAFF_FONT}`;
}

/** `parts` moved and scaled: each point p goes to `to + (p - from) * k` (k > 0), every size and line `k` times as big. */
export function scaleParts(parts: readonly SharpPart[], k: number, from: Pt, to: Pt): SharpPart[] {
  const at = (p: Pt): Pt => pt(to.x + (p.x - from.x) * k, to.y + (p.y - from.y) * k);
  return parts.map((part): SharpPart => {
    switch (part.kind) {
      case 'rect': {
        const p = at(pt(part.x, part.y));
        return { ...part, x: p.x, y: p.y, w: part.w * k, h: part.h * k, ...(part.round === undefined ? {} : { round: part.round * k }) };
      }
      case 'line': return { ...part, points: part.points.map(at), width: part.width * k };
      case 'polygon': return { ...part, points: part.points.map(at), ...(part.holes ? { holes: part.holes.map((hole) => hole.map(at)) } : {}) };
      case 'ellipse': {
        const c = at(pt(part.cx, part.cy));
        return { ...part, cx: c.x, cy: c.y, rx: part.rx * k, ry: part.ry * k, ...(part.width === undefined ? {} : { width: part.width * k }) };
      }
      case 'arc': {
        const c = at(pt(part.cx, part.cy));
        return { ...part, cx: c.x, cy: c.y, r: part.r * k, width: part.width * k };
      }
      case 'text': {
        const p = at(pt(part.x, part.top));
        return { ...part, x: p.x, top: p.y, cap: part.cap * k };
      }
    }
  });
}

/** The box all of `parts` cover (`partBounds`), in art pixels. */
export function partsBounds(parts: readonly SharpPart[]): { left: number; top: number; right: number; bottom: number } {
  const boxes = parts.map(partBounds);
  return {
    left: Math.min(...boxes.map((b) => b.left)), top: Math.min(...boxes.map((b) => b.top)),
    right: Math.max(...boxes.map((b) => b.right)), bottom: Math.max(...boxes.map((b) => b.bottom)),
  };
}

/** The palette colours a shape is drawn in. */
export function shapeColours(icon: SharpIcon): Set<number> {
  const colours = new Set<number>();
  for (const part of icon.parts) {
    if ('fill' in part && part.fill !== undefined) colours.add(part.fill);
    if ('stroke' in part && part.stroke !== undefined) colours.add(part.stroke);
  }
  return colours;
}

/** The box a part covers, in art pixels (a line's thickness included; a text's letters by the font's advance). */
export function partBounds(part: SharpPart): { left: number; top: number; right: number; bottom: number } {
  const around = (points: readonly Pt[], pad: number) => ({
    left: Math.min(...points.map((p) => p.x)) - pad, right: Math.max(...points.map((p) => p.x)) + pad,
    top: Math.min(...points.map((p) => p.y)) - pad, bottom: Math.max(...points.map((p) => p.y)) + pad,
  });
  switch (part.kind) {
    case 'rect': return { left: part.x, top: part.y, right: part.x + part.w, bottom: part.y + part.h };
    case 'line': {
      if (part.cap !== 'butt' || part.closed) return around(part.points, part.width / 2);
      // a butt end stops at its point: only the sides of each piece reach out
      const sides = part.points.slice(1).flatMap((b, i) => {
        const a = part.points[i]!;
        const length = Math.hypot(b.x - a.x, b.y - a.y) || 1;
        const nx = (-(b.y - a.y) / length) * (part.width / 2), ny = ((b.x - a.x) / length) * (part.width / 2);
        return [a, b].flatMap((p) => [{ x: p.x + nx, y: p.y + ny }, { x: p.x - nx, y: p.y - ny }]);
      });
      return around(sides.length > 0 ? sides : part.points, 0);
    }
    case 'polygon': return around(part.points, 0);
    case 'ellipse': {
      const pad = part.stroke === undefined ? 0 : (part.width ?? 0) / 2;
      return { left: part.cx - part.rx - pad, right: part.cx + part.rx + pad, top: part.cy - part.ry - pad, bottom: part.cy + part.ry + pad };
    }
    case 'arc': return around(Array.from({ length: 33 }, (_, i) => {
      const a = part.from + ((part.to - part.from) * i) / 32;
      return { x: part.cx + part.r * Math.cos(a), y: part.cy + part.r * Math.sin(a) };
    }), part.width / 2);
    case 'text': {
      const width = Array.from(part.text).length * 0.6 * sharpFontSize(part.cap);
      const left = part.align === 'left' ? part.x : part.x - width / 2;
      return { left, right: left + width, top: part.top, bottom: part.top + part.cap };
    }
  }
}

/**
 * The colours a button shows a named icon in, read off its pixel bitmap: `given` (the bitmap as the button got it, perhaps a
 * `recolor` of the named one, which `recolour` says) and `shown` (as the button draws it: tinted, inked, its paper taken
 * away). Each colour of the named icon maps to the colour its first pixel is shown in; 0 is not drawn. A sharp icon uses only
 * colours of its pixel icon, so every one of its colours is in the map.
 */
export function iconColours(given: { pixels: Uint8Array }, shown: { pixels: Uint8Array }, recolour?: ReadonlyMap<number, number>): Map<number, number> {
  const byGiven = new Map<number, number>();
  given.pixels.forEach((index, i) => {
    if (!byGiven.has(index)) byGiven.set(index, shown.pixels[i] ?? 0);
  });
  const colours = new Map(byGiven);
  // a colour the copy changed is shown as the colour it became
  for (const [from, to] of recolour ?? []) colours.set(from, byGiven.get(to) ?? to);
  return colours;
}
