import { displayText, letterCase, type LetterCase } from '../../../core/text/language';
import { fitToWidth, plateLabel, wrapToWidth } from '../../../core/text/clip';
import { sharpLineWidth } from '../../../core/text/sharpText';
import { createBitmap, inkBounds, type Bitmap } from './bitmap';

/**
 * A pixel font drawn for this project: capitals seven pixels tall, small capitals five pixels tall (d086), lowercase five
 * pixels tall with ascenders and descenders, so a young student can tell `b` from `d` and `p` from `q`. Each glyph is rows of `#` and `.`, five wide;
 * a glyph with a tail (`g j p q y`) has two extra rows below the baseline. Glyphs are trimmed to their ink when drawn,
 * so `i` and `l` are narrow and `m` and `w` are wide.
 */
export const CAP_HEIGHT = 7;
/** Rows below the baseline, for the tails of `g j p q y`. */
export const TAIL = 2;
export const CELL_HEIGHT = CAP_HEIGHT + TAIL;
/** Space between two lines of text, below the cell. */
export const LINE_GAP = 2;
export const LINE_HEIGHT = CELL_HEIGHT + LINE_GAP;
export const LETTER_GAP = 1;
const SPACE_WIDTH = 3;
/**
 * Small capitals (d086): five rows tall, standing on the baseline, for the lowercase letters of a text drawn in small
 * capitals. Õ Ä Ö Ü Š Ž are always drawn this size, with the mark in the two rows above, so every letter fits the
 * seven-row capital height and every label has the same height.
 */
const SMALL_HEIGHT = 5;

const g = (...rows: string[]): readonly string[] => rows;

const GLYPHS: Readonly<Record<string, readonly string[]>> = {
  A: g('.###.', '#...#', '#...#', '#####', '#...#', '#...#', '#...#'),
  B: g('####.', '#...#', '#...#', '####.', '#...#', '#...#', '####.'),
  C: g('.###.', '#...#', '#....', '#....', '#....', '#...#', '.###.'),
  D: g('####.', '#...#', '#...#', '#...#', '#...#', '#...#', '####.'),
  E: g('#####', '#....', '#....', '####.', '#....', '#....', '#####'),
  F: g('#####', '#....', '#....', '####.', '#....', '#....', '#....'),
  G: g('.###.', '#...#', '#....', '#.###', '#...#', '#...#', '.###.'),
  H: g('#...#', '#...#', '#...#', '#####', '#...#', '#...#', '#...#'),
  I: g('.###.', '..#..', '..#..', '..#..', '..#..', '..#..', '.###.'),
  J: g('..###', '...#.', '...#.', '...#.', '...#.', '#..#.', '.##..'),
  K: g('#...#', '#..#.', '#.#..', '##...', '#.#..', '#..#.', '#...#'),
  L: g('#....', '#....', '#....', '#....', '#....', '#....', '#####'),
  M: g('#...#', '##.##', '#.#.#', '#.#.#', '#...#', '#...#', '#...#'),
  N: g('#...#', '##..#', '#.#.#', '#..##', '#...#', '#...#', '#...#'),
  O: g('.###.', '#...#', '#...#', '#...#', '#...#', '#...#', '.###.'),
  P: g('####.', '#...#', '#...#', '####.', '#....', '#....', '#....'),
  Q: g('.###.', '#...#', '#...#', '#...#', '#.#.#', '#..#.', '.##.#'),
  R: g('####.', '#...#', '#...#', '####.', '#.#..', '#..#.', '#...#'),
  S: g('.####', '#....', '#....', '.###.', '....#', '....#', '####.'),
  T: g('#####', '..#..', '..#..', '..#..', '..#..', '..#..', '..#..'),
  U: g('#...#', '#...#', '#...#', '#...#', '#...#', '#...#', '.###.'),
  V: g('#...#', '#...#', '#...#', '#...#', '#...#', '.#.#.', '..#..'),
  W: g('#...#', '#...#', '#...#', '#.#.#', '#.#.#', '##.##', '#...#'),
  X: g('#...#', '#...#', '.#.#.', '..#..', '.#.#.', '#...#', '#...#'),
  Y: g('#...#', '#...#', '.#.#.', '..#..', '..#..', '..#..', '..#..'),
  Z: g('#####', '....#', '...#.', '..#..', '.#...', '#....', '#####'),

  a: g('.....', '.....', '.###.', '....#', '.####', '#...#', '.####'),
  b: g('#....', '#....', '####.', '#...#', '#...#', '#...#', '####.'),
  c: g('.....', '.....', '.###.', '#...#', '#....', '#...#', '.###.'),
  d: g('....#', '....#', '.####', '#...#', '#...#', '#...#', '.####'),
  e: g('.....', '.....', '.###.', '#...#', '#####', '#....', '.###.'),
  f: g('..##.', '.#...', '####.', '.#...', '.#...', '.#...', '.#...'),
  g: g('.....', '.....', '.####', '#...#', '#...#', '#...#', '.####', '....#', '.###.'),
  h: g('#....', '#....', '####.', '#...#', '#...#', '#...#', '#...#'),
  i: g('..#..', '.....', '.##..', '..#..', '..#..', '..#..', '.###.'),
  j: g('...#.', '.....', '..##.', '...#.', '...#.', '...#.', '...#.', '#..#.', '.##..'),
  k: g('#....', '#....', '#..#.', '#.#..', '##...', '#.#..', '#..#.'),
  l: g('.##..', '..#..', '..#..', '..#..', '..#..', '..#..', '.###.'),
  m: g('.....', '.....', '##.#.', '#.#.#', '#.#.#', '#...#', '#...#'),
  n: g('.....', '.....', '####.', '#...#', '#...#', '#...#', '#...#'),
  o: g('.....', '.....', '.###.', '#...#', '#...#', '#...#', '.###.'),
  p: g('.....', '.....', '####.', '#...#', '#...#', '#...#', '####.', '#....', '#....'),
  q: g('.....', '.....', '.####', '#...#', '#...#', '#...#', '.####', '....#', '....#'),
  r: g('.....', '.....', '#.##.', '##..#', '#....', '#....', '#....'),
  s: g('.....', '.....', '.####', '#....', '.###.', '....#', '####.'),
  t: g('.#...', '.#...', '####.', '.#...', '.#...', '.#..#', '..##.'),
  u: g('.....', '.....', '#...#', '#...#', '#...#', '#...#', '.####'),
  v: g('.....', '.....', '#...#', '#...#', '#...#', '.#.#.', '..#..'),
  w: g('.....', '.....', '#...#', '#...#', '#.#.#', '#.#.#', '.#.#.'),
  x: g('.....', '.....', '#...#', '.#.#.', '..#..', '.#.#.', '#...#'),
  y: g('.....', '.....', '#...#', '#...#', '#...#', '#...#', '.####', '....#', '.###.'),
  z: g('.....', '.....', '#####', '...#.', '..#..', '.#...', '#####'),

  '0': g('.###.', '#...#', '#..##', '#.#.#', '##..#', '#...#', '.###.'),
  '1': g('..#..', '.##..', '..#..', '..#..', '..#..', '..#..', '.###.'),
  '2': g('.###.', '#...#', '....#', '...#.', '..#..', '.#...', '#####'),
  '3': g('####.', '....#', '....#', '.###.', '....#', '....#', '####.'),
  '4': g('...#.', '..##.', '.#.#.', '#..#.', '#####', '...#.', '...#.'),
  '5': g('#####', '#....', '####.', '....#', '....#', '#...#', '.###.'),
  '6': g('..##.', '.#...', '#....', '####.', '#...#', '#...#', '.###.'),
  '7': g('#####', '....#', '...#.', '..#..', '.#...', '.#...', '.#...'),
  '8': g('.###.', '#...#', '#...#', '.###.', '#...#', '#...#', '.###.'),
  '9': g('.###.', '#...#', '#...#', '.####', '....#', '...#.', '.##..'),

  '.': g('.....', '.....', '.....', '.....', '.....', '.....', '..#..'),
  // the end of a cut text (`clipToWidth`): three dots, so it never reads as a title ending in a full stop
  '…': g('.....', '.....', '.....', '.....', '.....', '.....', '#.#.#'),
  ',': g('.....', '.....', '.....', '.....', '.....', '..#..', '..#..', '.#...'),
  ':': g('.....', '.....', '..#..', '.....', '.....', '..#..', '.....'),
  '|': g('..#..', '..#..', '..#..', '..#..', '..#..', '..#..', '..#..'),
  ';': g('.....', '.....', '..#..', '.....', '.....', '..#..', '..#..', '.#...'),
  '!': g('..#..', '..#..', '..#..', '..#..', '..#..', '.....', '..#..'),
  '?': g('.###.', '#...#', '....#', '...#.', '..#..', '.....', '..#..'),
  "'": g('..#..', '..#..', '.#...', '.....', '.....', '.....', '.....'),
  '"': g('.#.#.', '.#.#.', '.....', '.....', '.....', '.....', '.....'),
  '-': g('.....', '.....', '.....', '.###.', '.....', '.....', '.....'),
  '+': g('.....', '..#..', '..#..', '#####', '..#..', '..#..', '.....'),
  '±': g('..#..', '..#..', '#####', '..#..', '..#..', '.....', '#####'),
  // the Shift key, as keyboards print it, for a key on a bubble's option (ft_1_20): Shift+R is written ⇧R
  '⇧': g('..#..', '.#.#.', '#...#', '##.##', '.#.#.', '.#.#.', '.###.'),
  '^': g('..#..', '.#.#.', '#...#', '.....', '.....', '.....', '.....'),
  '=': g('.....', '.....', '#####', '.....', '#####', '.....', '.....'),
  // vim keys on F1 (ft_1_02e): $ the bar's end, ~ the accidental
  '$': g('..#..', '.####', '#.#..', '.###.', '..#.#', '####.', '..#..'),
  '~': g('.....', '.....', '.#...', '#.#.#', '...#.', '.....', '.....'),
  '/': g('....#', '....#', '...#.', '..#..', '.#...', '#....', '#....'),
  '(': g('...#.', '..#..', '.#...', '.#...', '.#...', '..#..', '...#.'),
  ')': g('.#...', '..#..', '...#.', '...#.', '...#.', '..#..', '.#...'),
  '[': g('.###.', '.#...', '.#...', '.#...', '.#...', '.#...', '.###.'),
  ']': g('.###.', '...#.', '...#.', '...#.', '...#.', '...#.', '.###.'),
  '%': g('##..#', '##..#', '...#.', '..#..', '.#...', '#..##', '#..##'),
  '<': g('...#.', '..#..', '.#...', '#....', '.#...', '..#..', '...#.'),
  '>': g('.#...', '..#..', '...#.', '....#', '...#.', '..#..', '.#...'),
  // the start mark of a play started from a bar (core_03 rule 8)
  '▶': g('#....', '##...', '###..', '####.', '###..', '##...', '#....'),
  '*': g('.....', '#.#.#', '.###.', '#####', '.###.', '#.#.#', '.....'),
  '#': g('.#.#.', '#####', '.#.#.', '.#.#.', '#####', '.#.#.', '.....'),
  // the flat sign, for key names (ft_1_28): the same shape as the flat on the staff, so "B♭" never reads as two letters
  '♭': g('#....', '#....', '#....', '###..', '#..#.', '#.#..', '##...'),
  // a diminished chord's ring (vii°)
  '°': g('.##.', '#..#', '#..#', '.##.', '....', '....', '....'),
  // a quarter note, for a tempo (ft_1_36 rule 3: "♩ 80")
  '♩': g('...#.', '...#.', '...#.', '...#.', '.###.', '####.', '.##..'),
  // the beat's note of other meters (d332, core_09.AC74): the dot of a dotted quarter beside its head ("♩·60" in 6/8), a
  // half note's open head (2/2) and an eighth's flag (3/8)
  '·': g('.....', '.....', '.....', '.....', '.....', '..#..', '.....'),
  '\u{1D15E}': g('...#.', '...#.', '...#.', '...#.', '.###.', '#..#.', '.##..'),
  '♪': g('...#..', '...##.', '...#.#', '...#..', '.###..', '####..', '.##...'),
  '&': g('.##..', '#..#.', '#.#..', '.#...', '#.#.#', '#..#.', '.##.#'),
  // The marks said in play instead of words (d312), so they sit inline with a count: right and wrong (as the tick and the
  // cross icons), higher and lower (▲ high in the line, ▼ low, so the place says it too), early (the mirror of ▶), a lap
  // (the band's start-again arrow), a half step, the sharp of the staff (its bars slant, so it never reads as #) and "at least".
  '✓': g('.....', '....#', '...##', '#.##.', '###..', '.#...', '.....'),
  // a bold cross, two pixels a stroke, so it never reads as the letter x
  '✗': g('##...##', '###.###', '.#####.', '..###..', '.#####.', '###.###', '##...##'),
  // times, as in a speed: "×1.5"
  '×': g('.....', '.....', '#...#', '.#.#.', '..#..', '.#.#.', '#...#'),
  // a tempo's change from one to another: "♩60→66"
  '→': g('.......', '....#..', '.....#.', '#######', '.....#.', '....#..', '.......'),
  '▲': g('...#...', '..###..', '.#####.', '#######', '.......', '.......', '.......'),
  '▼': g('.......', '.......', '.......', '#######', '.#####.', '..###..', '...#...'),
  '◀': g('....#', '...##', '..###', '.####', '..###', '...##', '....#'),
  '↻': g('..##.#.', '.#...##', '#...###', '#......', '#.....#', '.#...#.', '..###..'),
  '↶': g('.#.##..', '##...#.', '###...#', '......#', '#.....#', '.#...#.', '..###..'),
  '⇄': g('.....#..', '#######.', '.....#..', '........', '..#.....', '.#######', '..#.....'),
  '½': g('.#....#.', '##...#..', '.#..#...', '.#.#.##.', '..#....#', '.#....#.', '#....###'),
  '♯': g('.#.#.', '.#.##', '.###.', '##.#.', '.#.##', '.###.', '##.#.'),
  '≥': g('.#...', '..#..', '...#.', '..#..', '.#...', '.....', '#####'),
  _: g('.....', '.....', '.....', '.....', '.....', '.....', '.....', '#####'),
  // Estonian letters (ft_0_18, d086): a small capital with its mark in the two rows above it, inside the capital height.
  // The tilde of Õ is a plain line, which still reads apart from the two dots of Ö.
  'Õ': g('.###.', '.....', '.###.', '#...#', '#...#', '#...#', '.###.'),
  'Ä': g('.#.#.', '.....', '.###.', '#...#', '#####', '#...#', '#...#'),
  'Ö': g('.#.#.', '.....', '.###.', '#...#', '#...#', '#...#', '.###.'),
  'Ü': g('.#.#.', '.....', '#...#', '#...#', '#...#', '#...#', '.###.'),
  'Š': g('.#.#.', '..#..', '.####', '#....', '.###.', '....#', '####.'),
  'Ž': g('.#.#.', '..#..', '#####', '...#.', '..#..', '.#...', '#####'),
  // the other marked letters the tunes' own titles need (ft_1_82.AC13): Swedish Å, its ring one dot, and À È É Ì
  'Å': g('..#..', '.....', '.###.', '#...#', '#####', '#...#', '#...#'),
  'À': g('.#...', '..#..', '.###.', '#...#', '#####', '#...#', '#...#'),
  'È': g('.#...', '..#..', '#####', '#....', '####.', '#....', '#####'),
  'É': g('...#.', '..#..', '#####', '#....', '####.', '#....', '#####'),
  'Ì': g('.#...', '..#..', '.....', '.###.', '..#..', '..#..', '.###.'),
  // the same letters as written, for a player who reads small letters: the lowercase letter with its mark over it
  'õ': g('.###.', '.....', '.###.', '#...#', '#...#', '#...#', '.###.'),
  'ä': g('.#.#.', '.....', '.###.', '....#', '.####', '#...#', '.####'),
  'ö': g('.#.#.', '.....', '.###.', '#...#', '#...#', '#...#', '.###.'),
  'ü': g('.#.#.', '.....', '#...#', '#...#', '#...#', '#...#', '.####'),
  'š': g('.#.#.', '..#..', '.####', '#....', '.###.', '....#', '####.'),
  'ž': g('.#.#.', '..#..', '#####', '...#.', '..#..', '.#...', '#####'),
  'å': g('..#..', '.....', '.###.', '....#', '.####', '#...#', '.####'),
  'à': g('.#...', '..#..', '.###.', '....#', '.####', '#...#', '.####'),
  'è': g('.#...', '..#..', '.###.', '#...#', '#####', '#....', '.###.'),
  'é': g('...#.', '..#..', '.###.', '#...#', '#####', '#....', '.###.'),
  'ì': g('.#...', '..#..', '.....', '.##..', '..#..', '..#..', '.###.'),
  // a solid block for a missing character
  '\u0000': g('#####', '#...#', '#...#', '#...#', '#...#', '#...#', '#####'),
};

const SMALL: Readonly<Record<string, readonly string[]>> = {
  A: g('.###.', '#...#', '#####', '#...#', '#...#'),
  B: g('####.', '#...#', '####.', '#...#', '####.'),
  C: g('.####', '#....', '#....', '#....', '.####'),
  D: g('####.', '#...#', '#...#', '#...#', '####.'),
  E: g('#####', '#....', '####.', '#....', '#####'),
  F: g('#####', '#....', '####.', '#....', '#....'),
  G: g('.####', '#....', '#..##', '#...#', '.###.'),
  H: g('#...#', '#...#', '#####', '#...#', '#...#'),
  I: g('.###.', '..#..', '..#..', '..#..', '.###.'),
  J: g('..###', '...#.', '...#.', '#..#.', '.##..'),
  K: g('#...#', '#..#.', '###..', '#..#.', '#...#'),
  L: g('#....', '#....', '#....', '#....', '#####'),
  M: g('#...#', '##.##', '#.#.#', '#...#', '#...#'),
  N: g('#...#', '##..#', '#.#.#', '#..##', '#...#'),
  O: g('.###.', '#...#', '#...#', '#...#', '.###.'),
  P: g('####.', '#...#', '####.', '#....', '#....'),
  Q: g('.###.', '#...#', '#.#.#', '#..#.', '.##.#'),
  R: g('####.', '#...#', '####.', '#..#.', '#...#'),
  S: g('.####', '#....', '.###.', '....#', '####.'),
  T: g('#####', '..#..', '..#..', '..#..', '..#..'),
  U: g('#...#', '#...#', '#...#', '#...#', '.###.'),
  V: g('#...#', '#...#', '#...#', '.#.#.', '..#..'),
  W: g('#...#', '#...#', '#.#.#', '##.##', '#...#'),
  X: g('#...#', '.#.#.', '..#..', '.#.#.', '#...#'),
  Y: g('#...#', '.#.#.', '..#..', '..#..', '..#..'),
  Z: g('#####', '...#.', '..#..', '.#...', '#####'),
};

/** Characters of the Private Use Area stand for the small capitals, so measuring, wrapping and drawing need no other mode. */
const SMALL_BASE = 0xe000;
const smallChar = (capital: string): string => String.fromCharCode(SMALL_BASE + capital.charCodeAt(0) - 'A'.charCodeAt(0));
const padTop = Array.from({ length: CAP_HEIGHT - SMALL_HEIGHT }, () => '.....');
const SMALL_GLYPHS: Readonly<Record<string, readonly string[]>> = Object.fromEntries(
  Object.entries(SMALL).map(([capital, rows]) => [smallChar(capital), [...padTop, ...rows]]),
);
/** The letters with a mark: in small capitals one glyph, the small capital with its mark, for both cases. */
const MARKED = new Set(['Õ', 'Ä', 'Ö', 'Ü', 'Š', 'Ž', 'Å', 'À', 'È', 'É', 'Ì']);

/**
 * The text as the font draws it in small capitals (d086): an uppercase letter stays a capital, a lowercase letter becomes
 * its small capital. The `MARKED` letters are the small capital with its mark in either case. Other characters stay as they are.
 */
function smallCaps(text: string): string {
  let out = '';
  for (const ch of text) {
    const upper = ch.toLocaleUpperCase('et');
    if (MARKED.has(upper)) out += upper;
    else if (upper !== ch && SMALL[upper] !== undefined) out += smallChar(upper);
    else out += ch;
  }
  return out;
}

/**
 * The characters a text is drawn with, in the active language's case (ft_0_18, d086): what `PixelText` draws, and what to
 * `measure` when a width must fit the drawn text. `keepCase` draws the text as written.
 */
export function drawnText(text: string, keepCase = false): string {
  return casedText(text, keepCase ? 'normal' : letterCase());
}

/** The characters a text is drawn with in a given case, whatever is on. */
export function casedText(text: string, shown: LetterCase): string {
  return shown === 'smallCaps' ? smallCaps(text) : displayText(text, shown);
}

export interface Glyph {
  /** Rows of the glyph with empty columns removed on both sides. */
  rows: readonly string[];
  width: number;
}

const cache = new Map<string, Glyph>();

/** True when the font has a glyph for this character (a space always has). */
export function hasGlyph(ch: string): boolean {
  return ch === ' ' || GLYPHS[ch] !== undefined || SMALL_GLYPHS[ch] !== undefined;
}

function trim(rows: readonly string[]): Glyph {
  let left = 5;
  let right = -1;
  for (const row of rows) {
    const first = row.indexOf('#');
    if (first >= 0) left = Math.min(left, first);
    right = Math.max(right, row.lastIndexOf('#'));
  }
  if (right < 0) return { rows: [], width: 0 };
  return { rows: rows.map((row) => row.slice(left, right + 1)), width: right - left + 1 };
}

/** The glyph for a character; a block stands in for one the font does not have. */
export function glyphFor(ch: string): Glyph {
  const found = cache.get(ch);
  if (found) return found;
  const glyph = ch === ' ' ? { rows: [], width: SPACE_WIDTH - LETTER_GAP } : trim(GLYPHS[ch] ?? SMALL_GLYPHS[ch] ?? GLYPHS['\u0000']!);
  cache.set(ch, glyph);
  return glyph;
}

/** Width in art pixels of a single line of text. */
export function measure(text: string): number {
  let width = 0;
  for (const ch of text) width += glyphFor(ch).width + LETTER_GAP;
  return Math.max(0, width - LETTER_GAP);
}

/** Break text into lines no wider than `maxWidth` art pixels, at spaces. A word wider than the line stays whole on its own line. */
export function wrap(text: string, maxWidth: number): string[] {
  return wrapToWidth(text, maxWidth, measure);
}

export interface TextOptions {
  /** Palette index of the letters. */
  color: number;
  /** Palette index of a one-pixel shadow below and to the right, so text reads on any background. */
  shadow?: number;
  /** Wrap at this width in art pixels. */
  maxWidth?: number;
  /** Draw the text as written, not in the active language's capitals (ft_0_18). Used by `PixelText`, not by `renderText`. */
  keepCase?: boolean;
  align?: 'left' | 'center' | 'right';
}

/** Draw text into a bitmap: letters in `color`, an optional shadow, lines wrapped and aligned. */
/**
 * One line of marks in `color`, with some characters in their own colour (d312: the ✓ green, the ✗ red, a tempo's ▲
 * gold), so a mark keeps the colour of its meaning inside a line.
 */
export function renderMarks(text: string, color: number, accents: Readonly<Record<string, number>> = {}): Bitmap {
  const bitmap = renderText(text, { color });
  let x = 0;
  for (const ch of text) {
    const glyph = glyphFor(ch);
    const accent = accents[ch];
    if (accent !== undefined) {
      for (let y = 0; y < bitmap.height; y++) {
        for (let gx = x; gx < Math.min(bitmap.width, x + glyph.width); gx++) if (bitmap.pixels[y * bitmap.width + gx] === color) bitmap.pixels[y * bitmap.width + gx] = accent;
      }
    }
    x += glyph.width + LETTER_GAP;
  }
  return bitmap;
}

export function renderText(text: string, options: TextOptions): Bitmap {
  const lines = options.maxWidth === undefined ? text.split('\n') : wrap(text, options.maxWidth);
  const widths = lines.map(measure);
  const inner = Math.max(1, ...widths);
  const extra = options.shadow === undefined ? 0 : 1;
  const bitmap = createBitmap(inner + extra, Math.max(1, lines.length * LINE_HEIGHT - LINE_GAP) + extra);

  const put = (x: number, y: number, index: number) => {
    if (x >= 0 && y >= 0 && x < bitmap.width && y < bitmap.height) bitmap.pixels[y * bitmap.width + x] = index;
  };
  const stamp = (offset: number, color: number) => {
    lines.forEach((line, row) => {
      const slack = inner - widths[row]!;
      let x = options.align === 'center' ? Math.floor(slack / 2) : options.align === 'right' ? slack : 0;
      for (const ch of line) {
        const glyph = glyphFor(ch);
        glyph.rows.forEach((bits, gy) => {
          [...bits].forEach((bit, gx) => {
            if (bit === '#') put(x + gx + offset, row * LINE_HEIGHT + gy + offset, color);
          });
        });
        x += glyph.width + LETTER_GAP;
      }
    });
  };
  if (options.shadow !== undefined) stamp(1, options.shadow);
  stamp(0, options.color);
  return bitmap;
}

/**
 * The box a label's letters fill in its text picture: from the top of the capitals to the bottom of the last line, the
 * tails included only when a letter has one, so labels with and without tails share a baseline.
 */
export function letterBoxOf(bitmap: Bitmap): { left: number; top: number; right: number; bottom: number } {
  const ink = inkBounds(bitmap);
  const noTails = Math.max(0, bitmap.height - TAIL);
  if (ink === null) return { left: 0, top: 0, right: bitmap.width, bottom: noTails };
  return { left: ink.left, top: 0, right: ink.right, bottom: Math.max(noTails, ink.bottom) };
}

/**
 * The first text that fits on one line of `maxWidth` art pixels; when none does, the last one cut short with "...".
 * For a title in a bar of fixed height, where a second line would run out of the bar.
 */
export function fitLine(candidates: readonly string[], maxWidth: number): string {
  return fitToWidth(candidates, maxWidth, measure);
}

/** The width in art pixels of one line of sharp text (d338): its letters in the shipped font, its symbols in the pixel font's glyphs. */
export function sharpMeasure(text: string): number {
  return sharpLineWidth(text, CAP_HEIGHT, measure);
}

/** Sharp text broken at spaces into lines no wider than `maxWidth` art pixels (as `wrap` does for the pixel font). */
export function sharpWrap(text: string, maxWidth: number): string[] {
  return wrapToWidth(text, maxWidth, sharpMeasure);
}

/**
 * A sharp label on a button's plate `width` x `height` art pixels (d338): the room it has (4 pixels each side, the icon's
 * room left of it, half of it for a big label) and the rows that fit the plate's height (one beside a sublabel), then
 * `plateLabel`: as it is while it fits, else shrunk onto one line, and cut below the smallest scale. `scale` is the
 * label's own, before a big label's 2.
 */
export function sharpButtonLabel(text: string, plate: { width: number; height: number }, options: { labelWidth?: number; iconRoom?: number; big?: boolean; sublabel?: boolean } = {}): { text: string; scale: number; room: number } {
  const big = options.big === true ? 2 : 1;
  const room = Math.floor((options.labelWidth ?? plate.width - 8 - (options.iconRoom ?? 0)) / big);
  const rows = options.sublabel === true ? 1 : Math.max(1, 1 + Math.floor(((plate.height - 4) / big - CAP_HEIGHT) / LINE_HEIGHT));
  return { ...plateLabel(text, room, rows, sharpMeasure), room };
}
