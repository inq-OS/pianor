import { C } from '../pixel/palette';
import { arc, ellipse, line, loop, polygon, pt, rect, text, type SharpIcon, type SharpPart } from './shapes';

/**
 * The Ear quest's marks (ft_1_68 rule 4), the application layer (d338): what stands over each bar of a round (a `?` to press, a
 * cross where it was not, a tick where it was, a loop when it is played again) and the row of ticks that clears a step.
 */
export type SlipMark = 'ask' | 'cross' | 'tick' | 'again';

/** A mark `size` cells across: the ask on a light disc, for it is to be pressed. */
export function slipMark(mark: SlipMark, size: number): SharpIcon {
  const c = size / 2, r = size * 0.3;
  const parts: SharpPart[] = mark === 'ask'
    ? [ellipse(c, c, c, c, { fill: C.umberDark }), ellipse(c, c, c - 0.9, c - 0.9, { fill: C.cream }), text('?', c, c - size * 0.27, size * 0.54, C.umberDark)]
    : mark === 'cross'
      ? [line([pt(c - r, c - r), pt(c + r, c + r)], size * 0.18, C.red), line([pt(c - r, c + r), pt(c + r, c - r)], size * 0.18, C.red)]
      : mark === 'tick' ? tickParts(c, c, size * 0.8, C.leafDark) : againParts(c, r);
  return { width: size, height: size, parts };
}

/** A loop that ends in an arrow head, at three o'clock. */
const againParts = (c: number, r: number): SharpPart[] => {
  const head = r * 0.7;
  return [arc(c, c, r, 0.25 * Math.PI, 1.9 * Math.PI, r * 0.32, C.umberDark), polygon([pt(c + r - head, c - head * 0.4), pt(c + r + head, c - head * 0.4), pt(c + r, c + head * 0.8)], C.umberDark)];
};

/** The frame round a bar that can be pressed, `w` by `h` cells; `found`, green and thicker, round one that is going to its place. */
export function slipFrame(w: number, h: number, found = false): SharpIcon {
  return { width: w, height: h, parts: [loop([pt(0.5, 0.5), pt(w - 0.5, 0.5), pt(w - 0.5, h - 0.5), pt(0.5, h - 0.5)], found ? 1 : 0.6, found ? C.leafDark : C.umberDark)] };
}

/** What is wrong this round: a note on another key (two heads, one higher), or a note of another length (a long bar over a short one). */
export function slipKind(kind: 'key' | 'time', size: number, ink: number = C.white): SharpIcon {
  const h = size * 0.16;
  const parts = kind === 'key'
    ? [ellipse(size * 0.25, size * 0.7, size * 0.22, size * 0.17, { fill: ink }), ellipse(size * 0.75, size * 0.3, size * 0.22, size * 0.17, { fill: ink })]
    : [rect(0, size * 0.25, size, h, ink), rect(0, size * 0.6, size * 0.45, h, ink)];
  return { width: size, height: size, parts };
}

/** How long a note stands, as two bars from its head on, `h` cells high in all: as written in ink, and under it as it was heard in red. */
export function slipLengths(written: number, heard: number, h: number): SharpIcon {
  const bar = h * 0.36;
  return { width: Math.max(written, heard), height: h, parts: [rect(0, 0, written, bar, C.umberDark), rect(0, h - bar, heard, bar, C.red)] };
}

const tickParts = (cx: number, cy: number, size: number, ink: number): SharpPart[] => [line([pt(cx - size / 2, cy), pt(cx - size * 0.12, cy + size * 0.36), pt(cx + size / 2, cy - size * 0.4)], size * 0.2, ink)];

/** The row toward a step: `of` places, the first `done` ticked green and the rest empty rings. */
export function slipRow(done: number, of: number, size: number): SharpIcon {
  const pitch = size * 1.4;
  return { width: pitch * of, height: size, parts: Array.from({ length: of }, (_, i) => (i < done ? tickParts(pitch * (i + 0.5), size / 2, size * 0.8, C.green) : [ellipse(pitch * (i + 0.5), size / 2, size * 0.32, size * 0.32, { stroke: C.dim, width: size * 0.12 })])).flat() };
}
