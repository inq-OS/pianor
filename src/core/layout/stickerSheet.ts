/**
 * The page of key stickers a grown-up prints (ft_1_61 rule 15): a square for every white key of a 61-key piano, with the note's
 * colour and shape as the screen draws it, one octave to a row, cut along shared lines; a drawing of one octave shows where
 * each goes, and a line of a known length shows that the page came out at its real size. A page of its own (HTML with an
 * inline picture in millimetres), made from the same colours as the row, so a sticker always matches its bubble. Pure.
 */
import { LETTERS, letterText, noteColour, type ColourSet, type Letter } from '../young/colours';
import type { NoteNaming } from '../text/noteName';
import { shapePoints } from './colourRow';

/**
 * Millimetres. A white key is about 23.5 mm wide on a full-size keyboard, so a 20 mm square lies on it with room at both sides
 * (a key of the reference keyboard is not measured yet: `NEEDS-HUMAN` in the feature file).
 */
export const STICKER_SHEET = { width: 180, sticker: 20, dot: 8.2, octaves: 5, ruler: 100, key: { width: 14, height: 46, black: 28 } } as const;

export interface StickerWords {
  readonly title: string;
  /** How to print it, before the measuring line. */
  readonly size: string;
  /** Where each sticker goes, before the drawing. */
  readonly where: string;
}

const hex = (colour: number): string => `#${colour.toString(16).padStart(6, '0')}`;
const n = (value: number): string => String(Math.round(value * 100) / 100);
const escaped = (words: string): string => words.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

function dot(letter: Letter, set: ColourSet, letters: NoteNaming | null, cx: number, cy: number, r: number): string {
  const { fill, ink, shape } = noteColour(letter, set);
  const points = shapePoints(shape, cx, cy, r).map(([x, y]) => `${n(x)},${n(y)}`).join(' ');
  const word = letters ? `<text x="${n(cx)}" y="${n(cy + r * 0.36)}" font-size="${n(r)}" fill="${hex(ink)}">${letterText(letter, letters)}</text>` : '';
  return `<polygon points="${points}" fill="${hex(fill)}" stroke="#1e1b2e" stroke-width="0.3"/>${word}`;
}

/** The letters of the sheet in order: every octave from C to B, then the piano's highest C. */
export const stickerLetters = (): Letter[] => [...Array.from({ length: STICKER_SHEET.octaves }, () => LETTERS).flat(), 'C'];

function stickers(set: ColourSet, letters: NoteNaming | null): string {
  const { sticker: s, dot: r } = STICKER_SHEET;
  const cells = stickerLetters().map((letter, i) => {
    const x = (i % LETTERS.length) * s;
    const y = Math.floor(i / LETTERS.length) * s;
    return `<g class="sticker"><rect x="${x}" y="${y}" width="${s}" height="${s}" fill="#ffffff" stroke="#9a9a9a" stroke-width="0.2"/>${dot(letter, set, letters, x + s / 2, y + s / 2, r)}</g>`;
  });
  const width = LETTERS.length * s, height = (STICKER_SHEET.octaves + 1) * s;
  return picture(width, height, cells.join(''));
}

/** One octave of keys with each white key's dot on it. */
function octave(set: ColourSet, letters: NoteNaming | null): string {
  const { width: w, height: h, black } = STICKER_SHEET.key;
  const whites = LETTERS.map((letter, i) => `<rect x="${i * w}" y="0" width="${w}" height="${h}" fill="#ffffff" stroke="#1e1b2e" stroke-width="0.4"/>${dot(letter, set, letters, (i + 0.5) * w, h - 9, w * 0.38)}`);
  const blacks = [1, 2, 4, 5, 6].map((i) => `<rect x="${n(i * w - w * 0.3)}" y="0" width="${n(w * 0.6)}" height="${black}" fill="#1e1b2e"/>`);
  return picture(LETTERS.length * w, h, whites.join('') + blacks.join(''));
}

const picture = (width: number, height: number, inside: string): string =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${width + 1}mm" height="${height + 1}mm" viewBox="-0.5 -0.5 ${width + 1} ${height + 1}" font-family="sans-serif" font-weight="bold" text-anchor="middle">${inside}</svg>`;

/** The whole page, ready to print; `letters` is how the player reads the letters (d087), null for stickers with none. */
export function stickerSheet(look: { set: ColourSet; letters: NoteNaming | null; language: string }, words: StickerWords): string {
  const { ruler } = STICKER_SHEET;
  const line = picture(ruler, 4, `<path d="M0 0V4M0 2H${ruler}M${ruler} 0V4" fill="none" stroke="#1e1b2e" stroke-width="0.4"/>`);
  return `<!doctype html><html lang="${escaped(look.language)}"><head><meta charset="utf-8"><title>${escaped(words.title)}</title><style>
@page{size:A4 portrait;margin:12mm}
body{width:${STICKER_SHEET.width}mm;margin:0 auto;font:4mm/1.4 sans-serif;color:#1e1b2e;background:#fff}
h1{font-size:7mm;margin:0 0 2mm}p{margin:3mm 0 2mm}svg{display:block}
*{print-color-adjust:exact;-webkit-print-color-adjust:exact}
</style></head><body><h1>${escaped(words.title)}</h1><p>${escaped(words.size)}</p>${line}<p>${escaped(words.where)}</p>${octave(look.set, look.letters)}<p></p>${stickers(look.set, look.letters)}</body></html>`;
}
