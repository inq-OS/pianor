/**
 * Bar numbers on the staff: off, on the first bar only, on every bar, or on every 2nd or 4th bar. Small,
 * above the bar line. Saved per player (`core/progression`, profile version 10); off is the default, so nothing changes until
 * the player chooses. `every` was added later without a new profile version: it is a new value, and every value an older
 * save holds still means what it meant.
 */
import { z } from 'zod';
import { numberIn, type BarNumbering } from '../chart/shortBars.ts';
import type { NoteGlyph, StaffLayout } from './staffTypes';

export const BAR_NUMBER_MODES = ['off', 'first', 'every', 'every2', 'every4'] as const;
export type BarNumberMode = (typeof BAR_NUMBER_MODES)[number];

export const barNumberSettingsSchema = z.object({
  mode: z.enum(BAR_NUMBER_MODES),
});

export type BarNumberSettings = z.infer<typeof barNumberSettingsSchema>;

export const DEFAULT_BAR_NUMBER_SETTINGS: BarNumberSettings = { mode: 'off' };

export interface BarNumber {
  /** The bar in the chart that is drawn (0-based). */
  index: number;
  /** The number to print: the bar's number in the whole piece, as printed (a pick-up is 0, the first full bar 1; d120). */
  number: number;
}

/**
 * Which bars of a chart of `barCount` bars get a number. `firstBar` is the 0-based place of the chart's first bar in the whole
 * piece (0 unless a section is practised, see `sliceChart`), so a section shows the numbers of the piece, the ones the
 * section chord asks for. Every 2nd bar means bars 1, 3, 5 ... and every 4th bar 1, 5, 9 ... of the piece (each line of 2 or 4
 * bars then starts with a number); the first bar drawn always has one, so a section never starts without.
 * `numbering` is the whole piece's: 0 when it starts with a pick-up, which is then bar 0 and the first full bar 1, as a
 * printed score numbers them (core_09.AC25), or every bar's number; a pick-up inside the piece shows none (core_09.AC116).
 */
export function barNumbersToShow(mode: BarNumberMode, barCount: number, firstBar = 0, numbering: BarNumbering = 1): BarNumber[] {
  if (mode === 'off') return [];
  const every = mode === 'every' ? 1 : mode === 'every2' ? 2 : mode === 'every4' ? 4 : Infinity;
  const out: BarNumber[] = [];
  for (let index = 0; index < barCount; index++) {
    const number = numberIn(numbering, firstBar + index);
    if (index > 0 && number === numberIn(numbering, firstBar + index - 1)) continue;
    if (index === 0 || (every !== Infinity && number >= 1 && (number - 1) % every === 0)) out.push({ index, number });
  }
  return out;
}

/**
 * A bar number's place, in staff spaces: its digits' height, from the bar line to its left edge, how far its centre stands
 * over the top line, and where the digits end and how far over the ink they stand when a high first note is in the way.
 */
export const BAR_NUMBER = { height: 0.8, left: 0.25, rise: 1.95, end: 0.5, gap: 0.2 } as const;

/** The width of `number` in the pixel digits (3 cells of a 5-cell height each, a cell between them). */
export const barNumberWidth = (number: number, height: number): number => (String(number).length * 4 - 1) * (height / 5);

/** The top of what a note writes over and round its head, and its left end, in layout pixels: head, ledger lines, stem, sign and name. */
function noteTop(n: NoteGlyph, S: number): { top: number; left: number } {
  const name = n.label !== '' && n.labelY < n.y;
  return {
    top: Math.min(n.y - n.headRy, ...n.ledgerLines.map((l) => l.y), n.stem ? Math.min(n.stem.y1, n.stem.y2) : Infinity, n.accidental ? n.accidental.y - 1.5 * S : Infinity, name ? n.labelY - 0.55 * S : Infinity),
    left: Math.min(n.x - n.headRx, ...n.ledgerLines.map((l) => l.x1), n.accidentalLeft ?? Infinity),
  };
}

/** The top of the sign and the dashes of an octave line (8va, 15ma) over the top staff that a number from `x1` to `x2` would meet. */
function octaveLineTop(layout: Pick<StaffLayout, 'systems' | 'staffSpace' | 'octaves' | 'words'>, system: number, x1: number, x2: number): number {
  const S = layout.staffSpace;
  const over = (layout.octaves ?? []).filter((o) => o.system === system && o.staff === 0 && o.y < layout.systems[system]!.topLineY);
  const met = over.filter((o) => {
    const sign = layout.words?.find((w) => w.index === o.index && w.system === system && w.staff === 0);
    return x2 > (sign?.x ?? o.x1) - 0.4 * S && x1 < o.x2 + 0.4 * S;
  });
  return Math.min(Infinity, ...met.map((o) => o.y - 0.7 * S));
}

/** The bracket of a first or second ending that a number from `x1` to `x2` would meet: its line. */
function endingTop(layout: Pick<StaffLayout, 'endings'>, system: number, x1: number, x2: number): number {
  return Math.min(Infinity, ...(layout.endings ?? []).filter((e) => e.system === system && x2 > e.x1 && x1 < e.x2).map((e) => e.y));
}

/**
 * Where each bar number is drawn, `x` its left edge and `y` its centre: just right of its bar line over the top staff. Where
 * the first note of the bar stands so high that its head, ledger lines, sign or name meet the digits (a three-digit number
 * reaches past the first note's column), the number stands over that ink and ends at the bar line; where an octave line
 * or the bracket of an ending runs there, it stands over that (core_09.AC110, AC117).
 */
export function barNumberPlaces(layout: Pick<StaffLayout, 'bars' | 'systems' | 'notes' | 'staffSpace' | 'restRuns' | 'octaves' | 'words' | 'endings'>, numbers: readonly BarNumber[]): { index: number; number: number; system: number; x: number; y: number; width: number }[] {
  const S = layout.staffSpace;
  const half = (BAR_NUMBER.height * S) / 2;
  return numbers.flatMap(({ index, number }) => {
    const bar = layout.bars[index];
    // a rest of many bars has the number of its first bar alone (core_09.AC94)
    if (!bar || layout.restRuns?.some((r) => index > r.firstBar && index < r.firstBar + r.count)) return [];
    const width = barNumberWidth(number, BAR_NUMBER.height * S);
    const x = bar.x + BAR_NUMBER.left * S;
    const y = layout.systems[bar.system]!.topLineY - BAR_NUMBER.rise * S;
    const inks = layout.notes.filter((n) => n.bar === bar.index && n.staff === 0).map((n) => noteTop(n, S)).filter((ink) => ink.left < x + width);
    const top = Math.min(Infinity, ...inks.map((ink) => ink.top));
    const place = top > y + half ? { x, y } : { x: Math.max(0, bar.x + BAR_NUMBER.end * S - width), y: top - BAR_NUMBER.gap * S - half };
    const line = Math.min(octaveLineTop(layout, bar.system, place.x, place.x + width), endingTop(layout, bar.system, place.x, place.x + width));
    if (line < place.y + half) place.y = line - BAR_NUMBER.gap * S - half;
    return [{ index, number, system: bar.system, x: place.x, y: Math.max(half, place.y), width }];
  });
}

/** The box of a bar's number as it is drawn (`barNumberPlaces`), or null for a bar that is not there. */
export function barNumberBox(layout: StaffLayout, number: BarNumber): { x: number; y: number; w: number; h: number } | null {
  const [at] = barNumberPlaces(layout, [number]);
  const h = BAR_NUMBER.height * layout.staffSpace;
  return at ? { x: at.x, y: at.y - h / 2, w: at.width, h } : null;
}

/**
 * The bar whose number is at `point` on `page`, or null. The digits are small, so a pointer finds them half a space round them
 * and further away from the notes: a space to each side and two spaces up (ft_1_02d.AC62).
 */
export function barOfNumberAt(layout: StaffLayout, numbers: readonly BarNumber[], point: { x: number; y: number }, page: number): number | null {
  const S = layout.staffSpace;
  for (const n of numbers) {
    const box = barNumberBox(layout, n);
    if (!box || layout.systems[layout.bars[n.index]!.system]!.page !== page) continue;
    if (point.x >= box.x - S && point.x <= box.x + box.w + S && point.y >= box.y - 2 * S && point.y <= box.y + box.h + S / 2) return n.index;
  }
  return null;
}
