import type { StaffLayout } from './staffTypes';

/**
 * Where a missing note's empty place stands on the staff (ft_1_68 rule 6): a box over the note's column, as tall as its staff and
 * a little more whatever the note, so its place in time shows and its height does not, and with room for a sharp or flat before the head where the notes stand apart. Pure, in
 * layout pixels.
 */
export interface GapSlot {
  /** The chart note missing there. */
  readonly note: number;
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
}

/** The slot's width and how far it reaches over and under its staff, in staff spaces; at most this share of the way to the next column, and never over a bar line. */
const SLOT = { width: 3.4, reach: 0.8, share: 0.9 } as const;

/** The slots of the chart notes `missing`, in their order; one not laid out is left out. */
export function gapSlots(layout: StaffLayout, missing: readonly number[]): GapSlot[] {
  const S = layout.staffSpace;
  return missing.flatMap((note) => {
    const glyph = layout.notes.find((n) => n.index === note);
    if (!glyph) return [];
    const staff = layout.systems[glyph.system]!.staves[glyph.staff]!;
    const apart = layout.notes.filter((n) => n.system === glyph.system && n.staff === glyph.staff && n.column !== glyph.column).map((n) => Math.abs(n.column - glyph.column));
    const lines = layout.barlines.filter((b) => b.system === glyph.system).map((b) => Math.abs(b.x - glyph.column));
    const w = Math.min(SLOT.width * S, SLOT.share * Math.min(...apart, ...lines.map((x) => 2 * x)));
    return [{ note, x: glyph.column - w / 2, y: staff.topLineY - SLOT.reach * S, w, h: staff.bottomLineY - staff.topLineY + 2 * SLOT.reach * S }];
  });
}

/**
 * The boxes of `count` scraps of paper side by side in the middle of `area`, each `ratio` as wide as it is tall at most and with
 * `gap` between them: the fallen notes under the staff.
 */
export function scrapBoxes(count: number, area: { readonly x: number; readonly y: number; readonly w: number; readonly h: number }, ratio: number, gap: number): { x: number; y: number; w: number; h: number }[] {
  const w = Math.min(area.h * ratio, (area.w - gap * (count - 1)) / count);
  const left = area.x + (area.w - w * count - gap * (count - 1)) / 2;
  return Array.from({ length: count }, (_, i) => ({ x: left + i * (w + gap), y: area.y, w, h: area.h }));
}

/** Room over and under a scrap's notes and clef, and the width of its clef and note, in staff spaces. */
const SCRAP = { clef: 1.5, head: 1, width: 10, pad: 1 } as const;

/** The staff space of the scraps, as large as a box of `w` by `h` allows with every note between positions `low` and `high`. */
export function scrapStaffSpace(w: number, h: number, low: number, high: number): number {
  const over = Math.max(SCRAP.clef, (high - 8) / 2 + SCRAP.head), under = Math.max(SCRAP.clef, -low / 2 + SCRAP.head);
  return Math.floor(Math.min(w / SCRAP.width, h / (4 + over + under + 2 * SCRAP.pad)));
}
