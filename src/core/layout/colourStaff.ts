/**
 * The colour staff of a young player (ft_1_61 rule 10), placed on a laid-out staff: each note a bubble of its letter's colour
 * where the note is written, each line and space tinted in the colour of the note it holds, and where a played note's mark
 * (a tick, a ring, a cross) stands. The letter is the written one (the line or space), so a sharp keeps its letter's colour.
 * Pure: the staff view draws it.
 */
import type { Chart } from '../chart/schema';
import { naturalAtPosition } from '../chart/pitch';
import type { Letter } from '../young/colours';
import { durationMarks } from './durationHelp';
import type { StaffLayout } from './staffTypes';

/**
 * `AX-3 provisional:` a bubble's radius in staff spaces (a little wider than a space, as in the sketch), a line's band a
 * little narrower than a space's, the tints from the space under the bottom line to the space over the top line.
 */
export const COLOUR_STAFF = { bubble: 0.62, lineBand: 0.4, lowest: -1, highest: 9 } as const;

/** One tinted line or space of a staff, across the system. */
export interface TintBand {
  readonly system: number;
  readonly staff: number;
  readonly x1: number;
  readonly x2: number;
  readonly top: number;
  readonly height: number;
  readonly letter: Letter;
}

/**
 * The lines and spaces of every played staff, tinted by the note each holds (a resting staff stays plain): only those the
 * piece writes a note on (`used`), so the few colours the student plays stand out, or every one.
 */
export function tintBands(layout: StaffLayout, which: 'used' | 'all' = 'all'): TintBand[] {
  const S = layout.staffSpace;
  const bands: TintBand[] = [];
  const used = new Set(layout.notes.map((n) => `${n.staff}:${n.position}`));
  for (const system of layout.systems) {
    for (const staff of system.staves) {
      if (staff.resting) continue;
      const lines = layout.staffLines.filter((l) => l.system === system.index && l.staff === staff.index);
      if (lines.length === 0) continue;
      const x1 = Math.min(...lines.map((l) => l.x1));
      const x2 = Math.max(...lines.map((l) => l.x2));
      for (let position = COLOUR_STAFF.lowest; position <= COLOUR_STAFF.highest; position++) {
        if (which === 'used' && !used.has(`${staff.index}:${position}`)) continue;
        const height = (position % 2 === 0 ? COLOUR_STAFF.lineBand : 1 - COLOUR_STAFF.lineBand) * S;
        const y = staff.bottomLineY - (position * S) / 2;
        bands.push({ system: system.index, staff: staff.index, x1, x2, top: y - height / 2, height, letter: naturalAtPosition(position, staff.clef).step });
      }
    }
  }
  return bands;
}

/** A note drawn as a coloured bubble: its slot in `layout.notes`, its centre and radius, its written letter. */
export interface NoteBubble {
  readonly slot: number;
  readonly x: number;
  readonly y: number;
  readonly r: number;
  readonly letter: Letter;
}

/**
 * Every note's bubble, by slot of `layout.notes`. A chord's heads a third apart are nearer than two bubbles are wide, so
 * there each shrinks to touch its neighbour, never to cover it.
 */
export function noteBubbles(layout: StaffLayout): NoteBubble[] {
  const full = COLOUR_STAFF.bubble * layout.staffSpace;
  const near = 2 * full;
  return layout.notes.map((n, slot) => {
    const clef = layout.systems[n.system]?.staves[n.staff]?.clef ?? layout.clef;
    const gaps = layout.notes.filter((o) => o !== n && o.system === n.system && Math.abs(o.x - n.x) < near && Math.abs(o.y - n.y) < near).map((o) => Math.hypot(o.x - n.x, o.y - n.y));
    const r = Math.min(full, ...gaps.map((gap) => gap / 2));
    return { slot, x: n.x, y: n.y, r, letter: naturalAtPosition(n.position, clef).step };
  });
}

/** From a stripe's end to the next bubble, in staff spaces. */
const STRIPE_GAP = 0.15;

/**
 * Where each note's stripe begins and ends (rule 16), by chart note: the reach of the duration helper's band (ft_1_11), so a
 * tied note runs on into the next head; the bubble that starts where a note ends is kept clear, as it reaches further back
 * than a head. `layout` is `chart`'s.
 */
export function staffStripes(layout: StaffLayout, chart: Chart): Map<number, { x1: number; x2: number }> {
  const S = layout.staffSpace;
  const bubbles = noteBubbles(layout);
  const glyphOf = new Map(layout.notes.map((n) => [n.index, n]));
  return new Map(durationMarks(layout, chart, { RH: 'band', LH: 'band' }).bands.map(({ note, x1, x2 }) => {
    const own = glyphOf.get(note)!;
    // the band of a note not tied ends before the next head's middle; a tied one's reaches it
    const next = bubbles.filter((b) => { const n = layout.notes[b.slot]!; return n.system === own.system && n.staff === own.staff && b.x > x2 + 0.1 * S; });
    return [note, { x1, x2: Math.max(x1, Math.min(x2, ...next.map((b) => b.x - b.r - STRIPE_GAP * S))) }];
  }));
}

/**
 * Where a played note's mark stands: under its column, in the place of the awaited note's arrow (below the staff, or above
 * the upper staff of a grand staff), so the marks of a line stand in a row; `size` is the mark's half width.
 */
export function markPlace(layout: StaffLayout, slot: number): { x: number; y: number; size: number } | null {
  const n = layout.notes[slot];
  const staff = n ? layout.systems[n.system]?.staves[n.staff] : undefined;
  if (!n || !staff) return null;
  const S = layout.staffSpace;
  const half = 0.45 * S;
  return { x: n.column, y: staff.arrow.direction === 'up' ? staff.arrow.tipY - half : staff.arrow.tipY + half, size: half };
}
