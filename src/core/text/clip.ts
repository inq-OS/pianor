/** The mark a cut text ends in: an ellipsis, so a cut title never reads as a whole one ending in a full stop. */
export const CUT_MARK = '…';

/**
 * `text` cut to at most `maxWidth` (in whatever unit `measure` gives), at whole letters, ending in `CUT_MARK` when cut: a
 * long player name on the toolbar (d088), a long piece title on its card. The profile schema allows 40 letters, the name
 * screen 12, so an imported name can be longer than the toolbar has room for. Empty when not even one letter and the
 * mark fit.
 */
export function clipToWidth(text: string, maxWidth: number, measure: (text: string) => number): string {
  if (measure(text) <= maxWidth) return text;
  const letters = Array.from(text);
  for (let n = letters.length - 1; n > 0; n--) {
    const clipped = `${letters.slice(0, n).join('').trimEnd()}${CUT_MARK}`;
    if (measure(clipped) <= maxWidth) return clipped;
  }
  return '';
}

/** A button's tooltip for a text drawn cut: the whole text, so it can still be read; none when it was not cut. */
export function wholeIfCut(shown: string, whole: string): { tooltip?: string } {
  return shown === whole ? {} : { tooltip: whole };
}

/**
 * `text` broken at spaces into lines no wider than `maxWidth` (in `measure`'s unit); a word wider than a line stays whole
 * on its own line, and every line break starts a new line. The pixel font and the sharp text (d338) wrap alike.
 */
export function wrapToWidth(text: string, maxWidth: number, measure: (text: string) => number): string[] {
  const lines: string[] = [];
  for (const paragraph of text.split('\n')) {
    let line = '';
    for (const word of paragraph.split(' ')) {
      const trial = line === '' ? word : `${line} ${word}`;
      if (line !== '' && measure(trial) > maxWidth) {
        lines.push(line);
        line = word;
      } else {
        line = trial;
      }
    }
    lines.push(line);
  }
  return lines;
}

/**
 * The first of `candidates` that fits on one line of `maxWidth`; when none does, the last one cut short with "...". For a
 * title in a bar of fixed height, where a second line would run out of the bar.
 */
export function fitToWidth(candidates: readonly string[], maxWidth: number, measure: (text: string) => number): string {
  const fitting = candidates.find((c) => measure(c) <= maxWidth);
  if (fitting !== undefined) return fitting;
  const last = candidates[candidates.length - 1] ?? '';
  for (let n = last.length - 1; n > 0; n--) {
    const cut = `${last.slice(0, n).trimEnd()}...`;
    if (measure(cut) <= maxWidth) return cut;
  }
  return '';
}

/** The smallest a label is shrunk to fit its plate before it is cut (`plateLabel`). AX-3 provisional. */
export const PLATE_MIN_SCALE = 0.75;

/**
 * How a label sits on a button's plate `width` wide with room for `rows` lines (d338: the sharp letters are wider than the
 * pixel font's): as it is, wrapped, while its lines fit the rows and the width; else on one line shrunk to the width, down
 * to `minScale`, and cut with `CUT_MARK` below that (one too short to cut stays whole at `minScale`). A label written on two
 * lines on purpose is left as it is.
 * Shrinking before cutting is AX-3 provisional, as the lesson book's rows are.
 */
export function plateLabel(text: string, width: number, rows: number, measure: (text: string) => number, minScale = PLATE_MIN_SCALE): { text: string; scale: number } {
  if (text.includes('\n')) return { text, scale: 1 };
  const lines = wrapToWidth(text, width, measure);
  if (lines.length <= rows && lines.every((line) => measure(line) <= width)) return { text, scale: 1 };
  const scale = Math.max(minScale, Math.min(1, width / measure(text)));
  // a hair more, so a label that is shrunk to just fit is never cut by the rounding
  const cut = clipToWidth(text, width / scale + 1e-6, measure);
  // a label too short to cut (a lone ? on a small square) stays whole at the smallest scale: never nothing
  return { text: Array.from(cut).length > 1 ? cut : text, scale };
}

/**
 * The scales a piece's title on its book card may be written at, largest first, before its second line is cut
 * (ft_1_12.AC14): one small size, so the book has only two (an ergonomics review found three sizes on a page restless);
 * two lines of it and the composer's line fit the card's title field. AX-3 provisional.
 */
export const TITLE_SCALES: readonly number[] = [0.6];

/** `text` broken at the one space that makes its longer line the shortest: two lines of even length, never a lone last word. An opus or number keeps
 * its figure (`Op. 101`, `No. 5`) where the lines still fit `room`. */
function balanced(text: string, room: number, measure: (text: string) => number): string[] {
  const kept = halves(text.split(/(?<!\b(?:Op|No)\.) /), measure);
  return kept.length === 2 && kept.every((line) => measure(line) <= room) ? kept : halves(text.split(' '), measure);
}

function halves(words: readonly string[], measure: (text: string) => number): string[] {
  let best = [words.join(' ')];
  let bestWidth = Infinity;
  for (let i = 1; i < words.length; i++) {
    const lines = [words.slice(0, i).join(' '), words.slice(i).join(' ')];
    const widest = Math.max(...lines.map(measure));
    if (widest < bestWidth) [best, bestWidth] = [lines, widest];
  }
  return best;
}

/** A title field's height, and the letters' cap height and line pitch at full size, in `measure`'s unit (`titleLines`). */
export interface TitleField {
  height: number;
  cap: number;
  line: number;
}

/**
 * A piece's title in a field `width` wide and `field.height` high (ft_1_12.AC14): as it is while it fits on one line at full
 * size; else at the largest of `scales` where it wraps onto at most two lines that fit the field (one line if it fits
 * there); else at the smallest scale, its first line as wrapped and the rest cut onto the second with `CUT_MARK` (all of it
 * cut on one line when two lines do not fit the field). `lines` are the lines to write, `scale` the letters' size.
 */
export function titleLines(text: string, width: number, measure: (text: string) => number, field: TitleField, scales: readonly number[] = TITLE_SCALES): { lines: string[]; scale: number } {
  const tall = (rows: number, scale: number) => (field.cap + (rows - 1) * field.line) * scale <= field.height;
  if (measure(text) <= width) return { lines: [text], scale: 1 };
  for (const scale of scales) {
    const lines = wrapToWidth(text, width / scale, measure);
    if (lines.length <= 2 && tall(lines.length, scale) && lines.every((line) => measure(line) <= width / scale)) return { lines: lines.length === 2 ? balanced(text, width / scale, measure) : lines, scale };
  }
  const scale = scales[scales.length - 1] ?? 1;
  const room = width / scale;
  const [first = '', ...rest] = wrapToWidth(text, room, measure);
  // a first word wider than the field, or a field too low for two lines, is cut on one line
  if (measure(first) > room || !tall(2, scale)) return { lines: [clipToWidth(text, room, measure)], scale };
  return { lines: [first, clipToWidth(rest.join(' '), room, measure)], scale };
}
