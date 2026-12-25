/**
 * What a lesson's spotlight lights (core_17 rule 11): the staff or the keyboard, or only some of its notes or keys. One layout
 * for the lesson screen and the studio's picture; both draw the dark round it (`lightIn`). Pure: no DOM, no engine.
 */
import { around, type Rect } from './rect';
import type { StaffLayout } from './staffTypes';

type Span = readonly [number, number];
const all = (boxes: readonly Rect[]): Rect | null => (boxes.length === 0 ? null : boxes.reduce(around));

/** The staff's lines on `page` with every note on them, or the notes from the first to the last of `span` over the staff's whole height; in the layout's pixels. */
export function staffSpot(layout: StaffLayout, span?: Span, page = 0): Rect | null {
  const S = layout.staffSpace;
  const systems = layout.systems.filter((s) => s.page === page);
  return all(systems.flatMap((system): Rect[] => {
    const notes = layout.notes.filter((n) => n.system === system.index && (!span || (n.index >= span[0] && n.index <= span[1])));
    if (span && notes.length === 0) return [];
    const ys = notes.flatMap((n) => [n.y - S, n.y + S, ...(n.stem ? [n.stem.y1, n.stem.y2] : [])]);
    const top = Math.min(system.topLineY - S, ...ys), foot = Math.max(system.bottomLineY + S, ...ys);
    const left = span ? Math.min(...notes.map((n) => Math.min(n.x - n.headRx, n.accidentalLeft ?? Infinity))) - S * 0.6 : system.left - S;
    const right = span ? Math.max(...notes.map((n) => n.x + n.headRx)) + S * 0.6 : system.right + S * 0.5;
    return [{ x: left, y: top, w: right - left, h: foot - top }];
  }));
}

/** The keys laid out, or those from the first to the last of `span`. */
export const keysSpot = (keys: readonly (Rect & { midi: number })[], span?: Span): Rect | null =>
  all(keys.filter((k) => !span || (k.midi >= span[0] && k.midi <= span[1])).map(({ x, y, w, h }) => ({ x, y, w, h })));

/** The spotlight's span once the note or key `at` is pressed: the first begins it, one outside widens it to there, one inside begins it anew. */
export const pressSpan = (span: Span | undefined, at: number): [number, number] =>
  (!span || (at >= span[0] && at <= span[1]) ? [at, at] : [Math.min(span[0], at), Math.max(span[1], at)]);
