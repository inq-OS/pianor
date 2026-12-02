import type { Pt, Stroke } from './glyphs';
import { INKS, paintStrokes, type LetteringPicture, type Pen } from './lettering';

/**
 * The game's name, drawn by hand rather than set in the lettering (d321): big capitals in the manner of the 1991
 * game's own title (a broad pen's thick and thin, stems that run out into spikes below the line, a black shadow and a
 * bevel of light and dark), the P a treble clef whose top loop is the P's bowl, and a swash under the word that
 * curls at both ends. Units: capitals 10 tall, the baseline at 0.
 */

const L = (...pts: Pt[]): Stroke => ({ pts, smooth: false });
const S = (...pts: Pt[]): Stroke => ({ pts, smooth: true });
const at = (dx: number, strokes: Stroke[]): Stroke[] => strokes.map((s) => ({ ...s, pts: s.pts.map(([x, y]) => [x + dx, y] as Pt) }));

/** A stem from above the cap line down past the baseline into a spike. */
const spikedStem = (x: number, top = 10.4, foot = -1.8): Stroke => L([x, top], [x, foot]);
/** A thin bar of a serif across a stem's top. */
const capSerif = (x: number, w = 1.2): Stroke => ({ ...L([x - w, 10.2], [x + w, 10.5]), weight: 0.55 });
const thin = (s: Stroke, weight: number): Stroke => ({ ...s, weight });

/** The treble clef that is also a P: the stem rises from the clef's hooked tail and ball under the line, the top
 * loop is the P's bowl, and a thinner spiral winds round the stem's lower half. */
const CLEF_P: Stroke[] = [
  S([0.2, -3.2], [1.0, -4.6], [2.6, -4.6], [3.2, -2.8], [3.0, 2.0], [2.9, 6.5], [3.1, 11.4]),
  S([3.1, 11.4], [5.4, 12.3], [8.0, 11.5], [8.9, 9.1], [7.7, 6.6], [5.2, 5.8], [3.0, 6.3]),
  thin(S([3.0, 6.3], [1.4, 5.2], [0.8, 3.0], [1.8, 0.9], [3.8, 0.3], [5.3, 1.3], [5.4, 3.0], [4.3, 3.9], [3.3, 3.3]), 0.55),
  // the clef's ball
  thin(S([0.2, -2.4], [-0.5, -2.8], [-0.4, -3.6], [0.4, -3.8], [0.8, -3.1], [0.2, -2.4], [-0.5, -2.8]), 0.7),
];

const LETTERS: Readonly<Record<'I' | 'A' | 'N' | 'O' | 'R', { strokes: Stroke[]; advance: number }>> = {
  I: { strokes: [spikedStem(1.4), capSerif(1.4)], advance: 4.2 },
  A: {
    strokes: [thin(L([-0.2, -1.2], [0.5, 0], [3.4, 10.8]), 0.8), L([3.4, 10.8], [6.2, 0], [6.6, -1.8]), thin(L([1.9, 3.8], [5.0, 3.8]), 0.7)],
    advance: 8.4,
  },
  N: {
    strokes: [thin(spikedStem(0.6, 10.0), 0.75), L([0.6, 10.3], [5.6, 0], [5.6, -0.6]), thin(spikedStem(5.6, 10.4, 0.4), 0.75), capSerif(5.6, 1.0)],
    advance: 8.4,
  },
  O: { strokes: [S([3.4, 10], [0.9, 8.6], [0, 5], [0.9, 1.4], [3.4, 0], [5.9, 1.4], [6.8, 5], [5.9, 8.6], [3.4, 10], [0.9, 8.6])], advance: 9.2 },
  R: {
    strokes: [
      spikedStem(0.6),
      S([0.6, 10], [3.6, 10.1], [5.4, 9.0], [5.5, 7.0], [4.0, 5.5], [0.6, 5.4]),
      S([2.8, 5.4], [4.2, 2.6], [5.4, 0.3], [6.4, -1.6]),
    ],
    advance: 7.0,
  },
};

/** The swash under the word, a thinner stroke: from the clef's tail, along under the letters, rising into a curl. */
const swash = (w: number): Stroke =>
  thin(
    S([1.0, -4.7], [5, -3.4], [w * 0.35, -2.8], [w * 0.7, -3.1], [w - 1.5, -3.7], [w + 0.7, -2.6], [w + 1.0, -0.9], [w - 0.1, -0.2], [w - 0.9, -1.1]),
    0.7,
  );
/** A small curl of ornament off the top of the P, to its left. */
const ORNAMENTS: Stroke[] = [thin(S([3.0, 11.6], [1.4, 12.6], [-0.4, 12.1], [-0.5, 10.8], [0.5, 10.6], [0.9, 11.3]), 0.45)];

/** The game's name, drawn, at a cap height of `capHeight` screen pixels. */
export function gameTitleStrokes(): { strokes: Stroke[]; width: number } {
  const strokes: Stroke[] = [...CLEF_P];
  let x = 11.0;
  for (const ch of ['I', 'A', 'N', 'O', 'R'] as const) {
    strokes.push(...at(x, LETTERS[ch].strokes));
    x += LETTERS[ch].advance;
  }
  strokes.push(swash(x - 1.2), ...ORNAMENTS);
  return { strokes, width: x };
}

export const TITLE_PEN: Pen = { width: 2.1, thickness: 0.3, angle: 18, taper: 1.6 };

export function renderGameTitle(capHeight: number): LetteringPicture {
  const { strokes, width } = gameTitleStrokes();
  const lean = Math.tan((6 * Math.PI) / 180);
  return paintStrokes(strokes, {
    unit: capHeight / 10,
    pen: TITLE_PEN,
    turn: ([x, y]) => [x + lean * y, y],
    endUnits: [width, 0],
    ink: INKS.title,
    depth: 1.4,
  });
}
