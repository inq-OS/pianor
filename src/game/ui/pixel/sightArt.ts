import type { BarMark } from '../../../core/sight/round';
import { notePalette } from '../../../core/layout/noteColours';
import { createBitmap, fromAscii, type Bitmap } from './bitmap';
import { C } from './palette';
import { nameIcons } from './iconId';
import { STAND_ART } from './standArt';

/**
 * First sight's pictures (ft_1_49): the focus choices, the cover's three settings, the pulse and recovery marks beside the
 * numbers, the baseline set, a new passage, and the stand's eye over a staff. Drawn white like the toolbar's pictures (the
 * buttons tint them), each at most 10 rows. AX-3 provisional: first sketches from shapes. Named
 * `sight.<id>` (`iconId.ts`): a sharp screen draws the sharp icon of that name (d338).
 */
const art = (rows: readonly string[]) => fromAscii(rows, { w: C.white, g: C.gold });

export const SIGHT_ICONS = nameIcons('sight', {
  /** Any music: a die's five. */
  any: art(['wwwwwwwww', 'w.......w', 'w.w...w.w', 'w.......w', 'w...w...w', 'w.......w', 'w.w...w.w', 'w.......w', 'wwwwwwwww']),
  /** Intervals: two notes apart, a bracket over the gap. */
  intervals: art(['wwwwwwwww', 'w.......w', '.......w.', '......www', '.......w.', '.w.......', 'www......', '.w.......']),
  /** Reading: a note on the staff, the skill chart's axis (three lines: five leave no room for a note at this size). */
  noteOnStaff: art(['.....w....', 'wwwwwwwwww', '.....w....', '..wwww....', 'w.wwww.www', '..www.....', '..........', 'wwwwwwwwww']),
  /** Rhythm cells: two eighths under one beam, and a quarter. */
  rhythm: art(['.wwwww...w', '.w...w...w', '.w...w...w', '.w...w...w', '.w...w...w', 'ww..ww..ww', 'ww..ww..ww']),
  /** A key: a sharp. */
  key: art(['..w..w.', '..w..w.', 'wwwwwww', '..w..w.', '..w..w.', 'wwwwwww', '..w..w.', '..w..w.']),
  /** Chromatic neighbours on: a sharp and a flat. */
  chromatic: art(['.w.w..w...', '.w.w..w...', 'wwwww.w...', '.w.w..www.', '.w.w..w..w', 'wwwww.w..w', '.w.w..w.w.', '.w.w..ww..']),
  /** The cover's settings: the staff open, a narrow card at its left (a beat), a wide one (a bar). */
  coverNone: art(['wwwwwwwwww', '..........', 'wwwwwwwwww', '..........', 'wwwwwwwwww', '..........', 'wwwwwwwwww', '..........', 'wwwwwwwwww']),
  coverBeat: art(['wwwwwwwwww', 'ggg.......', 'gggwwwwwww', 'ggg.......', 'gggwwwwwww', 'ggg.......', 'gggwwwwwww', 'ggg.......', 'wwwwwwwwww']),
  coverBar: art(['wwwwwwwwww', 'gggggg....', 'ggggggwwww', 'gggggg....', 'ggggggwwww', 'gggggg....', 'ggggggwwww', 'gggggg....', 'wwwwwwwwww']),
  /** The pulse kept: a beat line with one peak. */
  pulse: art(['.....w....', '....w.w...', '....w.w...', 'w..w...w.w', '.ww.....w.', '..........']),
  /** Recovery: an arrow down, then up again. */
  recovery: art(['w.......ww', 'w......www', '.w....w.ww', '.w...w...w', '..w.w.....', '...w......']),
  /** The baseline set: a ruler. */
  baseline: art(['wwwwwwwwww', 'w.w.w.w.ww', 'w.w...w..w', 'w........w', 'wwwwwwwwww']),
  /** A new passage: a fresh sheet with its corner turned. */
  newPassage: art(['wwwww...', 'w...w...', 'w...wwww', 'w......w', 'w.wwww.w', 'w......w', 'w.wwww.w', 'w......w', 'wwwwwwww']),
  /** The level frame: steps. */
  level: art(['.......www', '.......www', '....wwwwww', '....wwwwww', '.wwwwwwwww', '.wwwwwwwww']),
  /** Bars: a bar line, a space, a bar line. */
  bars: art(['w...w...w', 'w...w...w', 'w...w...w', 'w...w...w', 'w...w...w', 'w...w...w', 'w...w...w']),
  /** An eye: the first sight of a piece, and the skill chart's axis. */
  eye: art(['...wwwww..', '.ww.....ww', 'w...www..w', 'w..wwwww.w', 'w...www..w', '.ww.....ww', '...wwwww..']),
} as const);

/**
 * The stand's picture for First sight (ft_1_49 rule 13): an eye over a staff. AX-3 provisional: a first sketch from
 * shapes; the painter draws the real one (the TODO in ft_1_49).
 */
export function eyeOverStaff(): Bitmap {
  const { w, h } = STAND_ART;
  const b = createBitmap(w, h);
  const pen = (x: number, y: number, c: number) => {
    if (x >= 0 && y >= 0 && x < w && y < h) b.pixels[Math.floor(y) * w + Math.floor(x)] = c;
  };
  // a sheet with five lines and two notes, its edge a shade darker
  for (let y = 26; y < 46; y++) for (let x = 6; x < 58; x++) pen(x, y, y === 26 || y === 45 || x === 6 || x === 57 ? C.dim : C.cream);
  for (const ly of [29, 32, 35, 38, 41]) for (let x = 8; x < 56; x++) pen(x, ly, C.ink);
  for (const [cx, cy, up] of [[22, 38, 1], [38, 33, 1]] as const) {
    for (let y = cy - 1; y <= cy + 1; y++) for (let x = cx - 2; x <= cx + 2; x++) if ((x - cx) ** 2 / 6 + (y - cy) ** 2 / 2 <= 1.2) pen(x, y, C.ink);
    if (up) for (let y = cy - 8; y <= cy; y++) pen(cx + 2, y, C.ink);
  }
  // an eye above it: a lens of white, a blue iris, a dark pupil, its lids in skin and their shade
  const cx = 32, cy = 12;
  for (let y = 0; y < 24; y++) for (let x = 0; x < w; x++) {
    const dx = (x - cx) / 20, dy = (y - cy) / 9;
    const edge = Math.abs(dy) + dx * dx;
    if (edge > 1.08) continue;
    const r = Math.hypot(x - cx, y - cy);
    pen(x, y, edge > 0.95 ? C.skinShade : edge > 0.8 ? C.skin : r < 2.5 ? C.ink : r < 6 ? C.blue : C.white);
  }
  pen(cx - 2, cy - 3, C.white);
  return b;
}

/** A bar of the strip, in art pixels, and the gap between bars. */
const STRIP_BAR = { w: 10, h: 4, gap: 2 };
/** Green, gold and red; with a palette for colour-blind eyes blue in the green's place, which none of them mixes with the other two. */
const stripColours = (): Readonly<Record<BarMark, number>> => ({ good: notePalette() === 'standard' ? C.green : C.blueLight, mid: C.gold, low: C.red });

/** The strip of a passage's bars (ft_1_49 rule 8), each tinted by its share of notes right on time. */
export function barStrip(marks: readonly BarMark[]): Bitmap {
  const width = Math.max(0, marks.length * (STRIP_BAR.w + STRIP_BAR.gap) - STRIP_BAR.gap);
  const strip = createBitmap(width, STRIP_BAR.h), colours = stripColours();
  marks.forEach((mark, i) => {
    for (let y = 0; y < STRIP_BAR.h; y++) for (let x = 0; x < STRIP_BAR.w; x++) strip.pixels[y * width + i * (STRIP_BAR.w + STRIP_BAR.gap) + x] = colours[mark];
  });
  return strip;
}
