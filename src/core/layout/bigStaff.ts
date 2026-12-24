/**
 * The big staff of the colour row (ft_1_61 rule 14): the row's bubbles, each at its note's height on five lines as big as the
 * screen allows, one staff, treble or for the left hand bass (rule 18), and one page of at most eight notes, so the step from the row to reading is the height
 * alone: the same song, the same colours, the same keys. Pure: the screen draws what this places, in screen pixels.
 */
import { ledgerLinePositions, midiToSpelling, naturalAtPosition, staffPosition, type Clef } from '../chart/pitch';
import type { Letter } from '../young/colours';
import { rowNotes, type RowDot } from '../young/rowTunes';
import { noteCells, onLine, rowPage, type ColourRowLayout, type Stripes } from './colourRow';
import { COLOUR_STAFF } from './colourStaff';

/** In staff spaces: the clef's room and how far it reaches over and under the lines, the least room of a note, Kiur over the highest note, the margin under the lowest. */
export const BIG_STAFF = { clef: 3.1, clefOver: 1.6, note: 1.4, kiur: 2.1, under: 0.9 } as const;

export interface BigStaffBand { readonly top: number; readonly height: number; readonly letter: Letter }

/** The staff under the bubbles. */
export interface BigStaff {
  /** Between two lines. */
  readonly space: number;
  readonly lines: readonly number[];
  readonly left: number;
  readonly right: number;
  readonly clef: { readonly kind: Clef; readonly x: number; readonly y: number };
  readonly ledgers: readonly { readonly x1: number; readonly x2: number; readonly y: number }[];
  readonly bands: readonly BigStaffBand[];
}

const positionOf = (dot: Pick<RowDot, 'midi'>, clef: Clef): number => staffPosition(midiToSpelling(dot.midi), clef);

/**
 * The page of `dots` that holds `focus` on the big staff; `range` the places the whole song needs; `tint` the lines and spaces
 * coloured: those of these notes, every one, or none (rule 10); `stripes`: spaced in time, a stripe to each note (rule 16).
 */
export function bigStaffLayout(
  dots: readonly RowDot[], focus: number, range: { low: number; high: number }, area: { x: number; y: number; width: number; height: number }, tint: 'used' | 'all' | false, clef: Clef, stripes?: Stripes,
): ColourRowLayout & { staff: BigStaff } {
  const { first, count, shown } = rowPage(dots.length, focus);
  const page = dots.slice(first, first + count);
  const cells = noteCells(count, shown, stripes?.beats.slice(first, first + count), stripes?.least);
  // from under the clef or the lowest note to over the clef, or over Kiur on the highest note
  const low = Math.min(-BIG_STAFF.clefOver, range.low / 2 - BIG_STAFF.under);
  const high = Math.max(4 + BIG_STAFF.clefOver, range.high / 2 + BIG_STAFF.kiur);
  const space = Math.min(area.height / (high - low), area.width / (BIG_STAFF.clef + BIG_STAFF.note / cells.least));
  const yOf = (position: number): number => area.y + area.height / 2 + ((high + low) / 2 - position / 2) * space;
  const start = area.x + BIG_STAFF.clef * space;
  const radius = COLOUR_STAFF.bubble * space;
  const places = onLine(cells, stripes !== undefined, start, area.x + area.width - start, radius).map((place, i) => {
    const y = yOf(positionOf(page[i]!, clef));
    const second = page[i]!.under;
    if (!second) return { ...place, y };
    const under = yOf(positionOf(second, clef));
    return { ...place, y, under, r: Math.min(radius, (under - y) / 2) };
  });
  const tinted = tint === false ? [] : tint === 'all' ? Array.from({ length: COLOUR_STAFF.highest - COLOUR_STAFF.lowest + 1 }, (_, i) => COLOUR_STAFF.lowest + i) : [...new Set(rowNotes(dots).map((note) => positionOf(note, clef)))].sort((a, b) => a - b);
  return {
    radius, first, count, dots: places, lineY: yOf(4), left: area.x, right: area.x + area.width, markY: yOf(Math.min(0, range.low)) + radius + space * 0.45,
    staff: {
      space, left: area.x, right: area.x + area.width, lines: [0, 2, 4, 6, 8].map(yOf),
      // as on the practice staff: the treble's loop round the G line, the bass's from the top line
      clef: { kind: clef, x: area.x + 0.35 * space, y: yOf(8) - (clef === 'treble' ? 1.5 * space : 0) },
      ledgers: page.flatMap((dot, i) => [...new Set(rowNotes([dot]).flatMap((note) => ledgerLinePositions(positionOf(note, clef))))].map((p) => ({ x1: places[i]!.x - space * 1.05, x2: places[i]!.x + space * 1.05, y: yOf(p) }))),
      bands: tinted.map((position) => {
        const height = (position % 2 === 0 ? COLOUR_STAFF.lineBand : 1 - COLOUR_STAFF.lineBand) * space;
        return { top: yOf(position) - height / 2, height, letter: naturalAtPosition(position, clef).step };
      }),
    },
  };
}

/** What a song (or a tune) needs of the staff: its lowest and highest place, so its phrases all stand on the same staff. */
export function staffNeeds(dots: readonly RowDot[], clef: Clef): { low: number; high: number } {
  const positions = rowNotes(dots).map((dot) => positionOf(dot, clef));
  return { low: Math.min(...positions), high: Math.max(...positions) };
}
