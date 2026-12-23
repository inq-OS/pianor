/**
 * How high a mark over the bars stands (a section's A and B, a song's part name; text 1.1 staff spaces high), all in staff
 * spaces down the sheet.
 */

/** The mark stands this far over the lane's dots, and at the least this far over a mistake ring. */
const CLEAR = 1.1;
/** Over a mistake ring it stands this far off when there is room: the play arrow points down at the ring's note between them. */
const OVER_RING = 2.4;
/** Never higher on the sheet than this. */
const TOP = 0.6;

/**
 * The mark's height: its usual place `base`, or over the dots and mistake rings that would lie under it. With little
 * room above (the sheet's first line) it goes up as far as the sheet lets it; with too little to clear the ring it clears the
 * dots alone, and with too little for those it stays at `base`.
 */
export function markHeight({ base, dots, rings }: { base: number; dots: readonly number[]; rings: readonly number[] }): number {
  const meets = (y: number, at: number): boolean => Math.abs(y - at) < CLEAR;
  const overDots = Math.min(base, ...dots.filter((y) => meets(y, base)).map((y) => y - CLEAR));
  // lifted over the dots it can meet a ring that its usual place was clear of
  const by = rings.filter((y) => meets(y, base) || meets(y, overDots));
  if (by.length > 0) {
    const y = Math.max(TOP, Math.min(overDots, ...by.map((r) => r - OVER_RING)));
    if (y <= Math.min(overDots, ...by.map((r) => r - CLEAR))) return y;
  }
  return overDots >= TOP ? overDots : base;
}
