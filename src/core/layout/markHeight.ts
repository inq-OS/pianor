import type { StaffLayout } from './staffTypes';

/**
 * How high a mark over the bars stands (a section's A and B, a song's part name; text 1.1 staff spaces high), all in staff
 * spaces down the sheet.
 */

/** The mark stands this far over the lane's dots, and at the least this far over a mistake ring. */
const CLEAR = 1.1;
/** Where the sheet has no room for that, a mark still clears the dots at this distance. */
const TIGHT = 0.72;
/** Over a mistake ring it stands this far off when there is room: the play arrow points down at the ring's note between them. */
const OVER_RING = 2.4;
/** Its middle stands this far over the highest ink of the notes under it: half its height and a sliver of paper. */
const OVER_INK = 0.8;
/** Never higher on the sheet than this, clear of the paper's torn edge, nor nearer than `UNDER_ROW` to the foot of a row of chord names (`ceiling`). */
const TOP = 1.3;
const UNDER_ROW = 0.6;

/**
 * The mark's height: its usual place `base`, or over the dots and mistake rings that would lie under it. With little
 * room above (the sheet's first line) it goes up as far as the sheet lets it; with too little to clear the ring it clears the
 * dots alone, and with too little for those it stays at `base`. `ceiling`: the foot of the row of chord names over the line, if any.
 * `ink`: the highest ink of the notes under the mark (a high head, a stem's tip, a beam); it stands over that too where the
 * sheet has the room, else it stays where the dots and rings put it.
 */
export function markHeight({ ink = Infinity, ...place }: MarkPlace & { ink?: number }): number {
  const at = overDotsAndRings(place);
  if (at + OVER_INK <= ink) return at;
  // lifted over the ink it can meet a dot or a ring it was clear of: it goes over those from there
  const lifted = overDotsAndRings({ ...place, base: ink - OVER_INK });
  return lifted >= topUnder(place.ceiling) && lifted + OVER_INK <= ink && place.dots.every((y) => Math.abs(y - lifted) >= CLEAR - 1e-6) ? lifted : at;
}

const topUnder = (ceiling = 0): number => (ceiling > 0 ? ceiling + UNDER_ROW : TOP);

interface MarkPlace { base: number; dots: readonly number[]; rings: readonly number[]; ceiling?: number | undefined }

function overDotsAndRings({ base, dots, rings, ceiling = 0 }: MarkPlace): number {
  const top = topUnder(ceiling);
  const meets = (y: number, at: number): boolean => Math.abs(y - at) < CLEAR;
  const overDots = Math.min(base, ...dots.filter((y) => meets(y, base)).map((y) => y - CLEAR));
  // lifted over the dots it can meet a ring that its usual place was clear of
  const by = rings.filter((y) => meets(y, base) || meets(y, overDots));
  if (by.length > 0) {
    const y = Math.max(top, Math.min(overDots, ...by.map((r) => r - OVER_RING)));
    if (y <= Math.min(overDots, ...by.map((r) => r - CLEAR))) return y;
  }
  if (overDots >= top) return overDots;
  return overDots < base && top <= overDots + CLEAR - TIGHT ? top : base;
}

/**
 * The highest ink of a line's top staff between `from` and `to` (layout pixels): heads, stems, accidentals and beams;
 * Infinity with none there.
 */
export function highestInk(layout: Pick<StaffLayout, 'notes' | 'beams' | 'staffSpace'>, system: number, from: number, to: number): number {
  const S = layout.staffSpace;
  const tops = layout.notes.filter((n) => n.system === system && n.staff === 0 && n.x + n.headRx >= from && n.x - n.headRx <= to)
    .flatMap((n) => [n.y - n.headRy, ...(n.stem ? [n.stem.y1, n.stem.y2] : []), ...(n.accidental ? [n.accidental.y - 1.4 * S] : [])]);
  const beams = layout.beams.filter((b) => b.system === system && b.staff === 0 && b.x2 >= from && b.x1 <= to).map((b) => b.y);
  return Math.min(...tops, ...beams);
}
