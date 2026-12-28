/**
 * The shapes of the bar lines (docs/notation.md section 5, core_09.AC82): each bar line and repeat sign as vertical
 * strokes and dots, in the layout's pixels, for the view to draw. Close to engraving practice and kept inside the room the
 * layout leaves at a bar's ends.
 */
import type { StaffLayout } from './staffTypes.ts';

/** In staff spaces: the final bar line's thick line and its clear gap to the thin one. */
export const FINAL_THICK = 0.5;
export const BARLINE_GAP = 0.3;
/** In staff spaces: a repeat sign's thick line, the clear gap to its thin line, the clear gap to its dots, and a dot's radius. */
export const REPEAT_THICK = 0.35;
export const REPEAT_GAP = 0.15;
export const REPEAT_DOT_GAP = 0.12;
export const REPEAT_DOT = 0.15;
/** A line start's bar line, in staff spaces wide; the double bar line's distance between its two thin lines. */
const START_WIDTH = 0.12;
export const DOUBLE_STEP = 0.35;

type Barline = StaffLayout['barlines'][number];
type RepeatSign = NonNullable<StaffLayout['repeatSigns']>[number];

/** One vertical line: its centre `x`, its `width`, from `y1` to `y2`. */
export interface BarStroke {
  system: number;
  x: number;
  width: number;
  y1: number;
  y2: number;
}

/** What draws the bar lines: strokes, and dots (a repeat's), each placed by the system it stands on. */
export interface BarShapes {
  strokes: BarStroke[];
  dots: { system: number; x: number; y: number; r: number }[];
}

/** Whether two places on a line are one (the layout puts a repeat sign at a bar's edge, to the pixel). */
const same = (a: { system: number; x: number }, b: { system: number; x: number }) => a.system === b.system && Math.abs(a.x - b.x) < 0.5;

/**
 * The strokes and dots of `barlines` and `repeats` at staff space `S`, a thin line being `thin` pixels wide. A repeat sign
 * stands instead of a plain or final bar line at its place; an end and a start on one bar line share the thick line.
 */
export function barShapes(barlines: readonly Barline[], repeats: readonly RepeatSign[], S: number, thin: number): BarShapes {
  const out: BarShapes = { strokes: [], dots: [] };
  const stroke = (from: { system: number; y1: number; y2: number }, x: number, width: number) => out.strokes.push({ system: from.system, x, width, y1: from.y1, y2: from.y2 });
  for (const bar of barlines) {
    if (bar.kind !== 'start' && repeats.some((r) => same(r, bar))) continue;
    if (bar.kind === 'final') {
      const thick = FINAL_THICK * S;
      stroke(bar, bar.x - thick / 2, thick);
      stroke(bar, bar.x - thick - BARLINE_GAP * S - thin / 2, thin);
    } else if (bar.kind === 'double') {
      // two thin lines before a key change (core_09.AC57)
      stroke(bar, bar.x - DOUBLE_STEP * S, thin);
      stroke(bar, bar.x, thin);
    } else {
      stroke(bar, bar.x, bar.kind === 'start' ? START_WIDTH * S : thin);
    }
  }
  for (const r of repeats) {
    const dir = r.side === 'start' ? 1 : -1;
    const shared = repeats.some((o) => o !== r && o.side !== r.side && same(o, r));
    const thick = REPEAT_THICK * S;
    const thickX = shared ? r.x : r.x + (dir * thick) / 2;
    const thinX = thickX + dir * (thick / 2 + REPEAT_GAP * S + thin / 2);
    stroke(r, thickX, thick);
    stroke(r, thinX, thin);
    const dotX = thinX + dir * (thin / 2 + (REPEAT_DOT_GAP + REPEAT_DOT) * S);
    for (const y of r.dotYs) out.dots.push({ system: r.system, x: dotX, y, r: REPEAT_DOT * S });
  }
  return out;
}
