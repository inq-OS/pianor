/**
 * The display lettering's glyphs (d321): our own letters, drawn as the centre lines a broad pen follows, in the manner of
 * the hand-lettered names on the 1991 game's island scrolls (tall, narrow, pointed entry ticks, flicked feet, thick
 * stems and thin hairlines from one pen held at one angle). Nothing here is traced; every line is written as numbers.
 *
 * Units: y up, the baseline at 0, the small letters' height 5 (`X_HEIGHT`), capitals 8, ascenders 8.5, descenders
 * down to -3.2. A stroke is a list of points; a `smooth` stroke is a curve through them, any other a straight polyline.
 * Marks (two dots, the tilde, the caron) are added to a base letter, so õ ä ö ü š ž and their capitals reuse o a u s z.
 */

export type Pt = readonly [number, number];
export interface Stroke {
  readonly pts: readonly Pt[];
  readonly smooth: boolean;
  /** Which ends the pen lifts off to a point: a free end tapers, an end joined to the next stroke does not. */
  readonly taper?: 'both' | 'in' | 'out' | 'none';
  /** The pen's width for this stroke as a share of its full width: a hairline ornament is thinner. */
  readonly weight?: number;
  /** Written with a round tip as wide as the pen (times `weight`), not the flat nib: the dots over ä ö ü. */
  readonly round?: boolean;
}
export interface Glyph {
  readonly strokes: readonly Stroke[];
  /** How far the pen moves on after this letter, in units. */
  readonly advance: number;
}

export const X_HEIGHT = 5;
export const CAP_HEIGHT = 8;
export const ASCENDER = 8.5;
export const DESCENDER = -3.2;
/** Space after a letter's last point, in units; a space is `SPACE` wide. */
const SIDE = 1.35;
export const SPACE = 2.2;

const L = (...pts: Pt[]): Stroke => ({ pts, smooth: false });
const S = (...pts: Pt[]): Stroke => ({ pts, smooth: true });

/** A stem from `top` down to `bottom` at `x`, entered by a short tick from the lower left. */
const ticked = (x: number, top: number, bottom: number, foot = true): Stroke => ({
  ...L([x - 0.9, top - 0.75], [x, top], [x, bottom]),
  taper: foot ? 'both' : 'in',
});
/** The flicked foot a stem ends with: a short curve out to the right. */
const flick = (x: number, from = 0.9): Stroke => ({ ...S([x, from + 0.6], [x, from], [x + 0.2, 0.08], [x + 0.6, 0], [x + 1.1, 0.55]), taper: 'out' });
/** A dot: a very short pen stroke, which the broad pen makes a small lozenge. */
const dot = (x: number, y: number): Stroke => L([x + 0.17, y - 0.27], [x - 0.17, y + 0.27]);
/** A round dot's size, as a share of the pen's width: its tip's width. */
const ROUND_DOT = 0.8;
/**
 * A round dot of the two over ä ö ü, written with a round tip: it reads as a dot from every side and never joins its
 * neighbour into a stroke (a broad pen's short stroke is a lozenge, and two lozenges close together read as a ~).
 */
const roundDot = (x: number, y: number): Stroke => ({ pts: [[x - 0.05, y], [x + 0.05, y]], smooth: false, taper: 'none', weight: ROUND_DOT, round: true });

/** The bowl of a, d, g and q: round on the left, open where the stem closes it. */
const bowlA: Stroke = S([2.7, 4.1], [2.0, 5], [0.9, 4.8], [0.15, 3.3], [0.05, 1.4], [0.65, 0.1], [1.6, 0.15], [2.7, 1.8]);
/** The arch of n, h and m's last arch, from the stem at `x` over to `x + w`. */
const arch = (x: number, w: number): Stroke => S([x, 3.4], [x + w * 0.29, 4.7], [x + w * 0.68, 5], [x + w * 0.96, 4.4], [x + w, 3.2], [x + w, 0.9]);
/** The bowl of b and p, from the stem at 0. */
const bowlB: Stroke = S([0, 3.4], [0.9, 4.8], [2.0, 4.95], [2.8, 3.6], [2.8, 1.4], [2.0, 0.1], [0.9, 0], [0, 0.5]);
/** The tail under the line of g, j and y, ending in a hook to the left. */
const tail = (x: number): Stroke => S([x, 5], [x, -1.6], [x - 0.6, -3.0], [x - 1.8, -3.2], [x - 2.7, -2.4]);
/** The cup of u and y. */
const cup: Stroke = S([-0.75, 4.5], [0, 5], [0, 1.7], [0.5, 0.3], [1.4, 0], [2.2, 0.5], [2.8, 1.8]);
/** A closed oval `w` wide and `h` tall, its left at `x`. */
const oval = (x: number, w: number, h: number): Stroke => {
  const c = x + w / 2;
  return S(
    [c, h],
    [x + w * 0.12, h * 0.86],
    [x, h / 2],
    [x + w * 0.12, h * 0.12],
    [c, 0],
    [x + w * 0.88, h * 0.12],
    [x + w, h / 2],
    [x + w * 0.88, h * 0.86],
    [c, h],
    [x + w * 0.12, h * 0.86],
  );
};

const BASE: Readonly<Record<string, readonly Stroke[]>> = {
  // small letters
  a: [bowlA, L([2.8, 5], [2.78, 0.9]), flick(2.78)],
  b: [ticked(0, ASCENDER, 0.3), bowlB],
  c: [S([2.6, 4.2], [1.9, 5], [0.9, 4.8], [0.1, 3.4], [0, 1.6], [0.7, 0.1], [1.8, 0], [2.7, 0.8])],
  d: [bowlA, L([2.15, 8.0], [2.8, ASCENDER], [2.78, 0.9]), flick(2.78)],
  e: [S([0.2, 2.6], [2.6, 3.1], [2.6, 4.2], [1.8, 5], [0.8, 4.7], [0, 3.2], [0.1, 1.3], [0.8, 0.1], [1.9, 0], [2.7, 0.8])],
  f: [S([2.7, 7.8], [2.1, ASCENDER], [1.3, 8.1], [0.95, 6.5], [0.95, 0], [0.85, -2.4], [0.25, -3.2], [-0.4, -2.7]), L([-0.1, 5], [2.3, 5])],
  g: [bowlA, tail(2.8)],
  h: [ticked(0, ASCENDER, 0), arch(0, 2.8), flick(2.8)],
  i: [ticked(0, 5, 0.9), flick(0), dot(0.1, 6.8)],
  j: [L([0.15, 4.5], [0.9, 5]), tail(0.9), dot(1.0, 6.8)],
  k: [ticked(0, ASCENDER, 0), L([2.6, 5], [0.1, 2.2]), S([0.9, 3.0], [1.9, 1.2], [2.4, 0.15], [3.1, 0.35])],
  l: [ticked(0, ASCENDER, 0.9), flick(0)],
  m: [ticked(0, 5, 0), arch(0, 2.1), arch(2.1, 2.1), flick(4.2)],
  n: [ticked(0, 5, 0), arch(0, 2.8), flick(2.8)],
  o: [oval(0, 2.8, 5)],
  p: [ticked(0, 5, DESCENDER), L([-0.6, DESCENDER], [0.7, DESCENDER]), bowlB],
  q: [bowlA, L([2.8, 5], [2.8, DESCENDER], [3.5, DESCENDER + 0.4])],
  r: [ticked(0, 5, 0), S([0, 3.4], [0.8, 4.7], [1.7, 5], [2.5, 4.6])],
  s: [S([2.4, 4.4], [1.7, 5], [0.7, 4.8], [0.2, 4.0], [0.6, 3.0], [2.0, 2.1], [2.6, 1.1], [2.0, 0.1], [0.9, 0], [0.1, 0.6])],
  t: [L([0.95, 7.0], [0.95, 0.9]), flick(0.95), L([-0.1, 5], [2.3, 5])],
  u: [cup, L([2.8, 5], [2.8, 0.9]), flick(2.8)],
  v: [L([-0.75, 4.5], [0, 5], [1.4, 0]), S([1.4, 0], [2.4, 2.8], [2.9, 4.5], [2.4, 5])],
  w: [L([-0.75, 4.5], [0, 5], [1.1, 0], [2.1, 3.8], [3.1, 0]), S([3.1, 0], [3.9, 2.8], [4.3, 4.5], [3.8, 5])],
  x: [L([-0.6, 4.6], [0.1, 5], [2.6, 0.2], [3.1, 0.4]), L([2.8, 5], [0, 0])],
  y: [cup, tail(2.8)],
  z: [L([-0.2, 4.6], [0.1, 5], [2.7, 5], [0, 0], [2.8, 0], [3.1, 0.6])],

  // capitals
  A: [L([-0.4, 0.4], [0.2, 0], [2.2, CAP_HEIGHT], [4.0, 0.9]), flick(4.0), L([1.0, 3.0], [3.4, 3.2])],
  B: [
    ticked(0.2, CAP_HEIGHT, 0),
    S([0.2, 8], [2.2, 8], [3.1, 7], [2.9, 5.0], [1.8, 4.3], [0.2, 4.3]),
    S([1.8, 4.3], [3.2, 3.8], [3.6, 2.2], [3.1, 0.6], [2.0, 0], [0.2, 0], [-0.6, 0.25]),
  ],
  C: [S([3.8, 6.9], [3.0, 8], [1.6, 7.8], [0.3, 6.2], [0, 3.8], [0.4, 1.3], [1.6, 0], [2.9, 0.1], [3.9, 1.2])],
  D: [ticked(0.3, CAP_HEIGHT, 0), S([-0.4, 7.9], [1.5, 8], [3.1, 7.2], [3.9, 4.8], [3.7, 2.0], [2.6, 0.3], [1.0, 0], [-0.6, 0.25])],
  E: [L([0.3, 8], [0.3, 0]), L([-0.4, 7.7], [0.3, 8], [3.3, 8], [3.6, 7.3]), L([0.3, 4.2], [2.6, 4.2]), L([-0.4, 0], [3.4, 0], [3.8, 0.9])],
  F: [L([0.3, 8], [0.3, 0]), L([-0.4, 7.7], [0.3, 8], [3.3, 8], [3.6, 7.3]), L([0.3, 4.2], [2.6, 4.2]), L([-0.5, 0], [1.1, 0])],
  G: [S([3.8, 6.9], [3.0, 8], [1.6, 7.8], [0.3, 6.2], [0, 3.8], [0.4, 1.3], [1.6, 0], [2.9, 0.1], [3.8, 1.2], [3.9, 3.4]), L([2.3, 3.5], [4.2, 3.5])],
  H: [ticked(0, CAP_HEIGHT, 0), ticked(3.8, CAP_HEIGHT, 0.9), flick(3.8), L([0, 4.2], [3.8, 4.2])],
  // the capital I of the scrolls: a bar over, a swash under, a short cross in the middle
  I: [L([1.5, 8], [1.5, 0]), L([0.2, 8], [2.8, 8]), S([-0.3, 0.6], [0.4, 0], [2.8, 0], [3.4, 0.5]), L([0.85, 4.1], [2.15, 4.3])],
  J: [L([1.0, 8], [3.3, 8]), S([2.6, 8], [2.6, 1.0], [2.0, -0.2], [0.8, -0.1], [0.1, 0.9])],
  K: [ticked(0, CAP_HEIGHT, 0), L([3.6, 8], [0.1, 3.6]), S([1.2, 4.8], [2.6, 1.6], [3.2, 0.2], [4.0, 0.4])],
  L: [ticked(0.3, CAP_HEIGHT, 0), S([-0.5, 0.3], [0.3, 0], [3.4, 0], [3.9, 0.8])],
  M: [L([-0.4, 0.2], [0.4, 8], [2.3, 1.0], [4.2, 8], [4.4, 0.9]), flick(4.4)],
  N: [L([-0.4, 0.2], [0.2, 0.6], [0.2, 8], [3.4, 0], [3.4, 8], [4.0, 8.4])],
  O: [oval(0, 4, CAP_HEIGHT)],
  P: [
    S([0.3, 8], [0.3, 0.8], [-0.2, 0], [-0.8, 0.35]),
    S([-0.5, 7.7], [0.3, 8], [2.0, 8], [3.2, 7.1], [3.4, 5.6], [2.6, 4.2], [1.2, 3.9], [0.3, 4.1]),
  ],
  Q: [oval(0, 4, CAP_HEIGHT), S([1.6, 1.6], [2.6, 0.2], [3.4, -0.5], [4.5, -0.5])],
  R: [
    ticked(0.3, CAP_HEIGHT, 0),
    S([0.3, 8], [2.0, 8], [3.2, 7.1], [3.4, 5.6], [2.6, 4.2], [1.2, 3.9], [0.3, 4.1]),
    S([1.6, 4.0], [2.6, 2.4], [3.0, 0.6], [3.5, 0], [4.1, 0.4]),
  ],
  S: [S([3.4, 7.2], [2.6, 8], [1.2, 7.8], [0.3, 6.6], [0.8, 5.0], [2.6, 3.9], [3.5, 2.4], [3.0, 0.6], [1.6, 0], [0.4, 0.3], [-0.1, 1.1])],
  T: [L([-0.2, 7.4], [0.4, 8], [4.0, 8], [4.4, 8.4]), L([2.1, 8], [2.1, 0.9]), flick(2.1)],
  U: [S([-0.75, 7.5], [0, 8], [0, 2.0], [0.6, 0.3], [1.8, 0], [3.0, 0.5], [3.7, 2]), L([3.7, 8], [3.7, 0.9]), flick(3.7)],
  V: [L([-0.75, 7.5], [0, 8], [1.9, 0]), S([1.9, 0], [3.3, 4.4], [4.0, 7.4], [3.6, 8.1])],
  W: [L([-0.75, 7.5], [0, 8], [1.3, 0], [2.6, 6.0], [3.9, 0]), S([3.9, 0], [4.8, 4.4], [5.3, 7.4], [4.9, 8.1])],
  X: [L([-0.4, 7.6], [0.3, 8], [3.6, 0.2], [4.2, 0.4]), L([3.8, 8], [0, 0])],
  Y: [L([-0.75, 7.5], [0, 8], [1.9, 4]), L([3.8, 8], [1.9, 4], [1.9, 0]), L([1.0, 0], [2.8, 0])],
  Z: [L([0.2, 7.4], [0.5, 8], [3.8, 8], [0, 0], [3.6, 0], [4.0, 0.8])],

  // figures, 7 tall
  '0': [oval(0, 3.2, 7)],
  '1': [L([0.2, 5.8], [1.6, 7], [1.6, 0]), L([0.4, 0], [2.8, 0])],
  '2': [S([0.3, 5.6], [1.0, 6.8], [2.1, 7], [3.0, 6.2], [2.9, 4.6], [1.4, 2.4], [0.2, 0]), L([0.2, 0], [3.1, 0], [3.4, 0.6])],
  '3': [
    S([0.4, 6.2], [1.4, 7], [2.6, 6.8], [3.0, 5.6], [2.4, 4.2], [1.2, 3.9]),
    S([1.2, 3.9], [2.7, 3.4], [3.2, 1.8], [2.5, 0.3], [1.3, 0], [0.2, 0.7]),
  ],
  '4': [L([2.5, 0], [2.5, 7], [0, 2], [3.4, 2])],
  '5': [L([3.0, 7], [0.8, 7], [0.5, 4.2]), S([0.5, 4.2], [1.6, 4.6], [2.8, 4.1], [3.2, 2.2], [2.6, 0.4], [1.4, 0], [0.2, 0.7])],
  '6': [S([2.8, 6.6], [2.0, 7], [0.9, 6.4], [0.2, 4.0], [0.3, 1.3], [1.4, 0], [2.6, 0.3], [3.1, 1.8], [2.6, 3.4], [1.4, 3.8], [0.3, 2.8])],
  '7': [L([0.1, 6.4], [0.4, 7], [3.2, 7], [1.2, 0])],
  '8': [
    S(
      [1.6, 4],
      [0.6, 4.9],
      [0.6, 6.4],
      [1.6, 7],
      [2.7, 6.4],
      [2.7, 4.9],
      [1.6, 4],
      [0.3, 3.0],
      [0.2, 1.0],
      [1.6, 0],
      [3.0, 1.0],
      [2.9, 3.0],
      [1.6, 4],
    ),
  ],
  '9': [S([0.4, 0.4], [1.2, 0], [2.3, 0.6], [3.0, 3.0], [2.9, 5.7], [1.8, 7], [0.6, 6.7], [0.1, 5.2], [0.6, 3.6], [1.8, 3.2], [2.9, 4.2])],

  // marks of punctuation
  '.': [dot(0.2, 0.2)],
  ',': [L([0.35, 0.4], [0.1, -1.3])],
  ':': [dot(0.2, 0.2), dot(0.45, 3.6)],
  ';': [L([0.35, 0.4], [0.1, -1.3]), dot(0.6, 3.6)],
  '!': [L([0.5, 8], [0.25, 2.4]), dot(0.1, 0.2)],
  '?': [S([0.1, 6.6], [0.8, 7.9], [2.1, 8], [2.8, 6.9], [2.4, 5.4], [1.3, 4.4], [1.2, 2.5]), dot(1.15, 0.2)],
  '-': [L([0.2, 2.8], [2.0, 2.8])],
  "'": [L([0.4, 8.2], [0.2, 6.4])],
  '(': [S([1.6, 8.6], [0.5, 6.4], [0, 2.6], [0.5, -0.8], [1.5, -2.6])],
  ')': [S([0, 8.6], [1.1, 6.4], [1.6, 2.6], [1.1, -0.8], [0.1, -2.6])],
  '/': [L([0, -1], [2.6, 8.4])],
  '+': [L([0, 3], [2.8, 3]), L([1.4, 1.6], [1.4, 4.4])],
};

/** Letters drawn as a base letter with a mark over it: the Estonian letters. */
const MARKED: Readonly<Record<string, readonly [string, 'dots' | 'tilde' | 'caron']>> = {
  õ: ['o', 'tilde'],
  ä: ['a', 'dots'],
  ö: ['o', 'dots'],
  ü: ['u', 'dots'],
  š: ['s', 'caron'],
  ž: ['z', 'caron'],
  Õ: ['O', 'tilde'],
  Ä: ['A', 'dots'],
  Ö: ['O', 'dots'],
  Ü: ['U', 'dots'],
  Š: ['S', 'caron'],
  Ž: ['Z', 'caron'],
};

/** How far apart the two dots' centres stand, in units: wider than the broad pen, so they never close up. */
const DOTS_APART = 2.95;

/** The mark's strokes over a letter whose ink is centred on `c` and stands `h` tall. */
function mark(kind: 'dots' | 'tilde' | 'caron', c: number, h: number): Stroke[] {
  const y = h + 1.3;
  // the two dots wide apart, more than a nib's width between them, so ä never reads as ã (an Estonian name's marks must read)
  if (kind === 'dots') return [roundDot(c - DOTS_APART / 2, y), roundDot(c + DOTS_APART / 2, y)];
  // the tilde a deep wave, down, up and down again, so õ never reads as ö
  if (kind === 'tilde') return [{ ...S([c - 1.45, y - 0.3], [c - 0.85, y + 0.95], [c + 0.35, y - 0.65], [c + 1.35, y + 0.75]), weight: 0.8 }];
  return [L([c - 1.0, y + 1.0], [c, y - 0.1], [c + 1.0, y + 1.0])];
}

function bounds(strokes: readonly Stroke[]): { minX: number; maxX: number } {
  let minX = Infinity,
    maxX = -Infinity;
  for (const s of strokes)
    for (const [x] of s.pts) {
      minX = Math.min(minX, x);
      maxX = Math.max(maxX, x);
    }
  return { minX, maxX };
}

/** A glyph whose entry tick reaches left of 0 is moved right by part of it, so it does not run into the letter before. */
function build(strokes: readonly Stroke[]): Glyph {
  const { maxX } = bounds(strokes);
  // only what stands on the line counts: a tail under it may tuck under the letter before
  const minX = Math.min(0, ...strokes.flatMap((s) => s.pts.filter(([, y]) => y >= 0).map(([x]) => x)));
  const shift = Math.max(0, -minX - 0.6);
  const moved =
    shift === 0
      ? strokes
      : // every stroke keeps its own taper and weight, only moved
        strokes.map((s) => ({ ...s, pts: s.pts.map(([x, y]) => [x + shift, y] as Pt) }));
  return { strokes: moved, advance: maxX + shift + SIDE };
}

/**
 * The uncial hand, for the front set: round, upright, one case, as on the 1991 game's hand-lettered drawer labels
 * (∂-shaped d, round e and m), kept plain enough for a young reader: a and g as taught at school. Capitals are the
 * italic hand's set upright, except the round E and M, which are the small letters a third larger.
 * Figures and marks of punctuation are the italic hand's, set upright.
 */
const UNCIAL: Readonly<Record<string, readonly Stroke[]>> = {
  a: [
    S([0.3, 4.3], [1.3, 5], [2.4, 4.7], [2.8, 3.6], [2.8, 0.6], [3.3, 0]),
    S([2.8, 3.0], [1.2, 2.7], [0.1, 1.6], [0.5, 0.2], [1.6, 0.1], [2.8, 1.0]),
  ],
  b: [ticked(0, 7.4, 0.3), bowlB],
  c: [S([2.8, 4.1], [1.9, 5], [0.7, 4.5], [0, 2.6], [0.5, 0.6], [1.7, 0], [2.9, 0.7])],
  d: [oval(0, 3.0, 4.6), S([2.9, 2.5], [2.9, 4.6], [2.0, 6.6], [0.6, 7.2])],
  e: [S([2.8, 4.1], [1.9, 5], [0.7, 4.5], [0, 2.6], [0.5, 0.6], [1.7, 0], [2.9, 0.7]), L([0.1, 2.7], [2.2, 2.9])],
  f: [L([0.9, 5.2], [0.9, -2.4]), S([0.9, 5], [1.8, 5.5], [2.8, 4.8]), L([-0.1, 2.6], [2.1, 2.6])],
  g: [oval(0, 2.9, 5), S([2.9, 4.6], [2.9, -1.4], [2.2, -2.6], [0.9, -2.7], [0.1, -2.0])],
  h: [ticked(0, 7.4, 0), S([0, 3.4], [1.0, 4.9], [2.3, 4.7], [2.9, 3.1], [2.8, 1.0], [2.2, -0.1])],
  i: [ticked(0.3, 5, 0), dot(0.4, 6.6)],
  j: [L([0.2, 4.6], [0.9, 5]), S([0.9, 5], [0.9, -1.6], [0.4, -2.6], [-0.5, -2.4])],
  k: [ticked(0, 7.4, 0), L([2.7, 5], [0.1, 2.4]), S([0.9, 3.1], [2.0, 1.2], [2.6, 0.1], [3.2, 0.2])],
  l: [ticked(0.3, 7.4, 0.6), S([0.3, 0.6], [0.6, 0], [1.6, 0], [2.2, 0.4])],
  m: [S([0.2, 0], [0, 3.2], [0.7, 4.8], [1.7, 4.6], [2.0, 3.0], [2.0, 0]), S([2.0, 3.2], [2.6, 4.8], [3.6, 4.7], [4.1, 3.1], [3.8, 0.8], [3.1, 0])],
  n: [ticked(0, 5, 0), L([0, 5], [3.0, 0]), L([3.0, 5.2], [3.0, 0])],
  o: [oval(0, 3.3, 5)],
  p: [ticked(0, 5, -2.6), L([-0.5, -2.6], [0.7, -2.6]), bowlB],
  q: [oval(0, 3.0, 5), L([3.0, 4.6], [3.0, -2.6], [3.6, -2.3])],
  r: [ticked(0, 5, 0), S([0, 5], [1.8, 5], [2.6, 4.2], [2.2, 3.0], [0.4, 2.7]), S([1.0, 2.8], [2.0, 1.4], [2.6, 0.3], [3.2, 0])],
  s: [S([2.5, 4.4], [1.8, 5], [0.7, 4.8], [0.2, 4.0], [0.6, 3.0], [2.0, 2.1], [2.6, 1.1], [2.0, 0.1], [0.9, 0], [0.1, 0.6])],
  t: [L([-0.1, 4.9], [2.6, 5.0]), S([1.0, 6.6], [0.9, 2.6], [1.1, 0.6], [1.9, 0], [2.8, 0.5])],
  u: [S([0, 5], [0, 1.7], [0.5, 0.3], [1.4, 0], [2.4, 0.5], [2.9, 1.8]), L([2.9, 5], [2.9, 0], [3.3, -0.2])],
  v: [L([-0.2, 5], [1.5, 0], [3.1, 5.1])],
  w: [L([-0.2, 5], [1.0, 0], [2.0, 3.8], [3.0, 0], [4.2, 5.1])],
  x: [L([0, 5], [2.9, 0]), L([2.9, 5], [0, 0])],
  y: [L([-0.1, 5], [1.5, 1.4]), L([3.0, 5], [0.5, -2.6])],
  z: [L([0, 4.6], [0.2, 5], [2.9, 5], [0, 0], [2.9, 0], [3.1, 0.4])],
};

export type Hand = 'italic' | 'uncial';
const UNCIAL_CAPITAL = 1.3;

function letterSet(base: Readonly<Record<string, readonly Stroke[]>>, capitals: (ch: string) => readonly Stroke[] | undefined): Map<string, Glyph> {
  const strokesOf = (ch: string) => base[ch] ?? capitals(ch);
  const map = new Map<string, Glyph>();
  for (const ch of [...Object.keys(BASE), ...Object.keys(base)]) {
    const strokes = strokesOf(ch);
    if (strokes) map.set(ch, build(strokes));
  }
  for (const [ch, [b, kind]] of Object.entries(MARKED)) {
    const strokes = strokesOf(b)!;
    const { minX, maxX } = bounds(strokes.filter((st) => st.pts.length > 2 || b === b.toLowerCase()));
    let top = -Infinity;
    for (const st of strokes) for (const [, y] of st.pts) top = Math.max(top, y);
    const h = Math.min(top, b === b.toUpperCase() ? CAP_HEIGHT * 1.05 : X_HEIGHT + 0.2);
    map.set(ch, build([...strokes, ...mark(kind, (Math.max(0, minX) + maxX) / 2 - 0.2, h)]));
  }
  return map;
}

const scaled = (strokes: readonly Stroke[], k: number): Stroke[] =>
  strokes.map((st) => ({ ...st, pts: st.pts.map(([x, y]) => [x * k, y * k] as Pt) }));

const HANDS: Readonly<Record<Hand, ReadonlyMap<string, Glyph>>> = {
  italic: letterSet(BASE, () => undefined),
  uncial: letterSet(UNCIAL, (ch) => {
    // capitals are the italic hand's, set upright, except the round uncial E and M, as on the drawer labels
    const lower = UNCIAL[ch.toLowerCase()];
    if ((ch === 'E' || ch === 'M') && lower) return scaled(lower, UNCIAL_CAPITAL);
    return BASE[ch];
  }),
};

/** Every character the display lettering draws, besides the space; both hands draw the same characters. */
export const LETTERING_CHARS: readonly string[] = [...HANDS.italic.keys()];

export function hasLetteringGlyph(ch: string): boolean {
  return ch === ' ' || (HANDS.italic.has(ch) && HANDS.uncial.has(ch));
}

/** The glyph of `ch` in `hand`, or undefined for a character the lettering lacks (the space has none). */
export function letteringGlyph(ch: string, hand: Hand = 'italic'): Glyph | undefined {
  return HANDS[hand].get(ch);
}
