import { wrapToWidth } from './clip';

/**
 * Sharp text on a register line (d338) is wider than the pixel font's, so a value, a note or a button's word is drawn smaller
 * where it would not fit; the vector letters stay sharp at any size. Pure: `measure` is the width of one line at full size.
 */

/** The least a value or a note is drawn at: smaller reads badly for a young student. */
export const SMALLEST_SCALE = 0.8;
/** The least a word on a small button is drawn at: the buttons are the narrowest places on a page. */
export const SMALLEST_BUTTON_SCALE = 0.65;

/** The scale a text `width` wide is drawn at to stand in `room`: 1 when it fits, else as small as it takes, never under `least`. */
export function fitScale(width: number, room: number, least: number = SMALLEST_SCALE): number {
  if (width <= room || width <= 0) return 1;
  return Math.max(least, room / width);
}

/** `text` as the lines a note is written in: all at `SMALLEST_SCALE`, broken so each fits `maxWidth` at that size. */
export function noteLines(text: string, maxWidth: number, measure: (line: string) => number): { lines: string[]; scale: number } {
  return { lines: wrapToWidth(text, maxWidth / SMALLEST_SCALE, measure), scale: SMALLEST_SCALE };
}

/** How far down a text drawn at `scale` stands from the top of its capitals, so it keeps its middle (`cap` tall at full size). */
export function centredOffset(scale: number, cap = 7): number {
  return (cap * (1 - scale)) / 2;
}

/** The widest and the least room round a word in its box, the narrowest box, and the widest and the least gap between two. */
const BOX = { pad: 14, leastPad: 4, narrowest: 28, gap: 6, leastGap: 2 } as const;

/**
 * A row of choices, each word in a box of its own, in `room`: each box's width and the gap between two. Wide boxes well
 * apart where they fit; else the boxes and the gaps narrow together, and words too long even then share the room by their length.
 */
export function boxRow(words: readonly number[], room: number): { widths: number[]; gap: number } {
  const gaps = Math.max(0, words.length - 1);
  for (let step = 0; step <= 10; step++) {
    const pad = Math.round(BOX.pad - ((BOX.pad - BOX.leastPad) * step) / 10);
    const gap = Math.round(BOX.gap - ((BOX.gap - BOX.leastGap) * step) / 10);
    const widths = words.map((w) => Math.max(step === 10 ? 0 : BOX.narrowest, Math.ceil(w) + pad));
    if (widths.reduce((a, b) => a + b, 0) + gap * gaps <= room) return { widths, gap };
  }
  const least = words.map((w) => Math.ceil(w) + BOX.leastPad);
  const share = (room - BOX.leastGap * gaps) / least.reduce((a, b) => a + b, 0);
  return { widths: least.map((w) => Math.floor(w * share)), gap: BOX.leastGap };
}

/**
 * `words` as rows of choices (`boxRow`), each row `room` wide: the fewest rows in which every word stands whole in its box,
 * in their order, the rows about equally full.
 */
export function boxRows(words: readonly number[], room: number): { widths: number[]; gap: number }[] {
  const whole = (part: readonly number[]) => part.reduce((sum, w) => sum + Math.ceil(w) + BOX.leastPad, 0) + BOX.leastGap * Math.max(0, part.length - 1) <= room;
  for (let rows = 1; rows < words.length; rows++) {
    const parts = shared(words, rows);
    if (parts.every(whole)) return parts.map((part) => boxRow(part, room));
  }
  return words.map((w) => boxRow([w], room));
}

/** `words` in `rows` runs, each ended where its share of the whole width is reached. */
function shared(words: readonly number[], rows: number): number[][] {
  const total = words.reduce((a, b) => a + b, 0);
  const parts: number[][] = Array.from({ length: rows }, () => []);
  let done = 0;
  for (const w of words) {
    parts[Math.min(rows - 1, Math.floor(((done + w / 2) * rows) / total))]!.push(w);
    done += w;
  }
  return parts;
}
