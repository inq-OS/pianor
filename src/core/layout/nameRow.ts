/**
 * The names of the notes in one row (`StaffLayoutOptions.nameRow`), for a lesson that teaches them (ft_1_39): under a single
 * staff, and on a grand staff over the upper one and under the lower one, so no staff line runs through a letter. The letters
 * are bigger than a hint's where they have the room. Pure: it moves the names of a layout already placed.
 */
import type { NoteGlyph, SystemLayout } from './staffTypes.ts';

/** In staff spaces: from the ink nearest the row to the letters' middle, and half a letter. */
const CLEAR = 1.05;
const HALF = 0.55;
/** Between a letter and the cursor's arrow that points at it, in staff spaces. */
const ARROW_GAP = 0.35;
/** The room a row takes beyond the staff or its furthest note, in staff spaces. */
export const NAME_ROW_ROOM = CLEAR + HALF + ARROW_GAP;
/** How big the letters are, in staff spaces: in a row, and as every other hint where a row has no room for the big ones. */
export const NAME_SIZE = { row: 1.5, hint: 1.1 } as const;
/** The width of one character for its size, and the least room between two names, in staff spaces. */
const CHAR = 0.6;
const BETWEEN = 0.4;

export type NameSide = 'under' | 'over';

/** The side of staff `staff` of `count` its names stand on. */
export const nameSide = (staff: number, count: number): NameSide => (count > 1 && staff === 0 ? 'over' : 'under');

/** Puts the names of `notes`, all of one staff, in a row on `side` of each line of music; a dynamic mark under its name goes along. `inks`: where other ink over the notes ends. `hintGap`: what a hint keeps from its note's ink, in pixels. */
export function rowNames(notes: readonly NoteGlyph[], systems: readonly SystemLayout[], S: number, side: NameSide, hintGap: number, inks: readonly { system: number; top: number }[] = []): void {
  for (const system of systems) {
    const here = notes.filter((n) => n.system === system.index);
    if (here.length === 0) continue;
    const line = system.staves[here[0]!.staff]!;
    if (side === 'over') {
      const y = Math.min(line.topLineY, ...here.map((n) => n.fingerY + hintGap), ...inks.filter((ink) => ink.system === system.index).map((ink) => ink.top)) - CLEAR * S;
      for (const n of here) n.labelY = y;
      continue;
    }
    const y = Math.max(line.bottomLineY + CLEAR * S, ...here.map((n) => n.labelY - hintGap + CLEAR * S));
    for (const n of here) {
      if (n.dynamic) n.dynamic.y += y - n.labelY;
      n.labelY = y;
    }
  }
}

/** How big the names of a layout may be, in staff spaces: big, unless two in a row would meet. */
export function nameSize(notes: readonly NoteGlyph[], S: number): number {
  const rows = new Map<string, { x: number; half: number }[]>();
  for (const n of notes) {
    if (n.label === '') continue;
    const key = `${n.system}/${n.staff}`, half = (Math.max(...n.label.split('\n').map((line) => line.length)) * CHAR * NAME_SIZE.row * S) / 2;
    rows.set(key, [...(rows.get(key) ?? []), { x: n.column, half }]);
  }
  const meet = [...rows.values()].some((row) => row.sort((a, b) => a.x - b.x).some((name, i) => i > 0 && name.x - name.half - (row[i - 1]!.x + row[i - 1]!.half) < BETWEEN * S));
  return meet ? NAME_SIZE.hint : NAME_SIZE.row;
}
