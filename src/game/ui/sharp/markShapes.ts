import { C } from '../pixel/palette';
import { arc, ellipse, line, polygon, pt, type SharpIcon, type SharpPart } from './shapes';

/**
 * The marks said in play (d312: ✓ ✗ ▲ ▼ ◀ ▶ → ↻ ⇄ ½ ≥, the tempo's notes and the signs) as sharp shapes (d338), for a line
 * of sharp text: the shipped font has none of them, so a sharp line drew their pixel glyphs. Each lies in its pixel glyph's
 * box (the glyph's width, the capitals' 7 rows), so a line keeps its width, in white: the text's colour (or a mark's own,
 * the ✓ green and the ✗ red) is mapped onto it as a button tints an icon.
 */
const W = C.white;
const CAP = 7;
/** The marks' line: a little bolder than a pixel, as the sharp letters' strokes are. */
const STROKE = 1.1;

const mark = (width: number, parts: SharpPart[]): SharpIcon => ({ width, height: CAP, parts });

/** A quarter note's head and stem in a box `width` wide, the stem on the right. */
const noteParts = (open: boolean): SharpPart[] => [
  line([pt(3.4, 0.3), pt(3.4, 5.3)], 0.9, W, 'butt'),
  open ? ellipse(1.95, 5.4, 1.4, 1, { stroke: W, width: 0.9 }) : ellipse(1.85, 5.4, 1.65, 1.25, { fill: W }),
];

const SHAPES: Readonly<Record<string, () => SharpIcon>> = {
  '✓': () => mark(5, [line([pt(0.7, 3.7), pt(1.7, 4.9), pt(4.3, 1.5)], 1.3, W)]),
  // two strokes as bold as the pixel cross's, so it never reads as the letter x
  '✗': () => mark(7, [line([pt(1, 1), pt(6, 6)], 1.8, W), line([pt(6, 1), pt(1, 6)], 1.8, W)]),
  '→': () => mark(7, [line([pt(0.6, 3.5), pt(6.2, 3.5)], STROKE, W), line([pt(4, 1.3), pt(6.25, 3.5), pt(4, 5.7)], STROKE, W)]),
  '▲': () => mark(7, [polygon([pt(3.5, 0.1), pt(7, 3.9), pt(0, 3.9)], W)]),
  '▼': () => mark(7, [polygon([pt(0, 3.1), pt(7, 3.1), pt(3.5, 6.9)], W)]),
  '◀': () => mark(4, [polygon([pt(4, 0), pt(4, 7), pt(0, 3.5)], W)]),
  '▶': () => mark(4, [polygon([pt(0, 0), pt(4, 3.5), pt(0, 7)], W)]),
  // a loop round clockwise, its head at the top pointing on into the gap
  '↻': () => mark(7, [arc(3.5, 3.9, 2.5, -0.15 * Math.PI, 1.45 * Math.PI, 1.2, W), polygon([pt(3.2, 0), pt(6, 1.4), pt(3.2, 2.8)], W)]),
  // the same loop mirrored, round the other way: back onto the beat after a slip (ft_1_67 rule 7)
  '↶': () => mark(7, [arc(3.5, 3.9, 2.5, -0.45 * Math.PI, 1.15 * Math.PI, 1.2, W), polygon([pt(3.8, 0), pt(1, 1.4), pt(3.8, 2.8)], W)]),
  '⇄': () => mark(8, [
    line([pt(0.2, 1.7), pt(5.6, 1.7)], STROKE, W, 'butt'), polygon([pt(5, 0), pt(8, 1.7), pt(5, 3.4)], W),
    line([pt(2.4, 5.3), pt(7.8, 5.3)], STROKE, W, 'butt'), polygon([pt(3, 3.6), pt(0, 5.3), pt(3, 7)], W),
  ]),
  '½': () => mark(8, [
    line([pt(0.6, 1.1), pt(1.6, 0.5), pt(1.6, 3.3)], 0.9, W),
    line([pt(1.2, 6.5), pt(6.6, 0.5)], 0.9, W),
    line([pt(4.3, 4.3), pt(5.1, 3.6), pt(6.3, 3.6), pt(6.9, 4.3), pt(6.5, 5.1), pt(4.6, 6.5), pt(7.5, 6.5)], 0.9, W),
  ]),
  '≥': () => mark(5, [line([pt(0.8, 0.6), pt(4.2, 2.5), pt(0.8, 4.4)], 1, W), line([pt(0.5, 6.4), pt(4.5, 6.4)], 1, W, 'butt')]),
  // the staff's sharp: its upright strokes thin, its two bars thick and rising
  '♯': () => mark(5, [
    line([pt(1.5, 0.4), pt(1.5, 6.6)], 0.8, W, 'butt'), line([pt(3.5, 0.2), pt(3.5, 6.4)], 0.8, W, 'butt'),
    polygon([pt(0, 2.5), pt(5, 1.5), pt(5, 2.8), pt(0, 3.8)], W), polygon([pt(0, 5.2), pt(5, 4.2), pt(5, 5.5), pt(0, 6.5)], W),
  ]),
  '♭': () => mark(4, [line([pt(0.6, 0.2), pt(0.6, 6.8)], 1, W, 'butt'), line([pt(0.6, 4.3), pt(1.8, 3.4), pt(3, 3.5), pt(3.3, 4.3), pt(2.6, 5.3), pt(0.9, 6.4)], 1, W)]),
  '♩': () => mark(4, noteParts(false)),
  '\u{1D15E}': () => mark(4, noteParts(true)),
  '♪': () => mark(6, [...noteParts(false), line([pt(3.4, 0.4), pt(4.6, 1.5), pt(5.4, 2.7)], 0.9, W)]),
  '·': () => mark(1, [ellipse(0.5, 5.5, 0.5, 0.5, { fill: W })]),
};

/** The marks that have a sharp shape. */
export const SHARP_MARKS: readonly string[] = Object.keys(SHAPES);

const made = new Map<string, SharpIcon>();

/** The sharp shape of the mark `ch` in white, or null where the line keeps the pixel glyph. */
export function sharpMark(ch: string): SharpIcon | null {
  const cached = made.get(ch);
  if (cached) return cached;
  const shape = SHAPES[ch]?.();
  if (!shape) return null;
  made.set(ch, shape);
  return shape;
}
