/**
 * A drawing of the teacher's pen kept in a step (ft_1_43 rule 7, ft_1_44 rule 7): each stroke is held to the notes it was
 * drawn by, or to the keys, so it stands at them on any screen; where a step has neither, to the picture itself. A point on
 * the staff is told by the strikes (1.5: halfway from the second to the third) and by staff spaces under its top line; on the
 * keyboard by white keys and by the keys' height. Pure: no DOM, no engine.
 */
import { isBlackKey, diatonicIndex, midiToSpelling } from '../chart/pitch';
import type { KeptStroke } from '../lessons/source';
import { rectRight, type Rect } from './rect';
import type { StaffLayout } from './staffTypes';

export type Point = [number, number];

/** What a step's picture holds, all in the same units: its staff (`layout` at `x`, `y`, one of its pixels `k` wide), its keys, and the picture's box. */
export interface DrawnOn {
  staff: { layout: StaffLayout; page: number; x: number; y: number; k: number; /** How many of its notes are struck: the second heads of tied ones come after them. */ struck: number } | null;
  keys: readonly (Rect & { midi: number })[] | null;
  page: Rect;
}

/** Past the first and the last strike of a line of music a strike's room is this many staff spaces wide. */
const OUTSIDE = 4;
/** A stroke may stand this much of the keys' height over or under them and still be theirs. */
const BY_KEYS = 0.2;

interface Line { top: number; foot: number; page: number; strikes: { at: number; x: number }[] }

/** The lines of music with the place in the piece and the x of each strike on them. */
function linesOf({ layout, struck }: NonNullable<DrawnOn['staff']>): Line[] {
  let at = 0;
  return layout.systems.map(({ index, topLineY, bottomLineY, page }) => ({
    top: topLineY, foot: bottomLineY, page,
    strikes: [...new Set(layout.notes.filter((n) => n.system === index && n.index < struck).map((n) => n.column))].sort((a, b) => a - b).map((x) => ({ at: at++, x })),
  })).filter((line) => line.strikes.length > 0);
}

function strikeAt({ strikes }: Line, x: number, S: number): number {
  const first = strikes[0]!, last = strikes.at(-1)!;
  if (x <= first.x) return first.at + (x - first.x) / (OUTSIDE * S);
  if (x >= last.x) return last.at + (x - last.x) / (OUTSIDE * S);
  const i = strikes.findIndex((s) => s.x > x), a = strikes[i - 1]!, b = strikes[i]!;
  return a.at + (x - a.x) / (b.x - a.x);
}

function xOf({ strikes }: Line, at: number, S: number): number {
  const first = strikes[0]!, last = strikes.at(-1)!;
  if (at <= first.at) return first.x + (at - first.at) * OUTSIDE * S;
  if (at >= last.at) return last.x + (at - last.at) * OUTSIDE * S;
  const a = strikes[Math.floor(at) - first.at]!, b = strikes[Math.floor(at) - first.at + 1]!;
  return a.x + (at - a.at) * (b.x - a.x);
}

const middle = (points: readonly Point[]): Point => {
  const [xs, ys] = [0, 1].map((i) => points.map((p) => p[i]!)) as [number[], number[]];
  return [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2];
};

const letter = (midi: number) => diatonicIndex(midiToSpelling(midi));
const whitesOf = (keys: NonNullable<DrawnOn['keys']>) => keys.filter((k) => !isBlackKey(k.midi)).sort((a, b) => a.midi - b.midi);

/** `points` of a stroke as the step keeps them. */
export function keepStroke(ink: KeptStroke['ink'], points: readonly Point[], { staff, keys, page }: DrawnOn): KeptStroke {
  const [cx, cy] = middle(points);
  const whites = keys ? whitesOf(keys) : [];
  if (whites.length > 0) {
    const { x, y, w, h } = whites[0]!;
    if (cy >= y - BY_KEYS * h && cy <= y + (1 + BY_KEYS) * h && cx >= x && cx <= rectRight(whites.at(-1)!)) {
      return { ink, on: 'keys', points: points.map(([px, py]) => [letter(whites[0]!.midi) + (px - x) / w, (py - y) / h]) };
    }
  }
  const lines = staff ? linesOf(staff).filter((l) => l.page === staff.page) : [];
  if (staff && lines.length > 0) {
    const { layout, x, y, k } = staff, S = layout.staffSpace, cyOn = (cy - y) / k;
    const away = (l: Line) => Math.max(l.top - cyOn, cyOn - l.foot, 0);
    const line = lines.reduce((best, l) => (away(l) < away(best) ? l : best));
    // the strike nearest the stroke's middle says which line of music it is on
    const near = line.strikes.reduce((best, s) => (Math.abs(s.x - (cx - x) / k) < Math.abs(best.x - (cx - x) / k) ? s : best));
    return { ink, on: 'staff', at: near.at, points: points.map(([px, py]) => [strikeAt(line, (px - x) / k, S), ((py - y) / k - line.top) / S]) };
  }
  return { ink, on: 'page', points: points.map(([px, py]) => [(px - page.x) / page.w, (py - page.y) / page.h]) };
}

/** Where a kept stroke stands on this picture; null where what held it is not there: its staff or its keys are gone, or on another page. */
export function placeStroke({ on, at = 0, points }: KeptStroke, { staff, keys, page }: DrawnOn): Point[] | null {
  if (on === 'page') return points.map(([x, y]) => [page.x + x * page.w, page.y + y * page.h]);
  if (on === 'keys') {
    const first = keys ? whitesOf(keys)[0] : undefined;
    return first ? points.map(([x, y]) => [first.x + (x - letter(first.midi)) * first.w, first.y + y * first.h]) : null;
  }
  const line = staff ? linesOf(staff).find((l) => l.strikes.some((s) => s.at === at)) : undefined;
  if (!staff || !line || line.page !== staff.page) return null;
  const { x, y, k, layout: { staffSpace: S } } = staff;
  return points.map(([px, py]) => [x + xOf(line, px, S) * k, y + (line.top + py * S) * k]);
}
