/**
 * The colour staff of a young player (ft_1_61 rule 10), placed on a laid-out staff: each note a bubble of its letter's colour
 * where the note is written, each line and space tinted in the colour of the note it holds, and where a played note's mark
 * (a tick, a ring, a cross) stands. The letter is the written one (the line or space), so a sharp keeps its letter's colour.
 * Pure: the staff view draws it.
 */
import type { Chart } from '../chart/schema';
import { naturalAtPosition, type Clef } from '../chart/pitch';
import { tieLinks } from '../chart/ties';
import type { NoteTiming } from '../judge/types';
import type { Letter } from '../young/colours';
import { durationMarks } from './durationHelp';
import { staffClefAt, type StaffLayout } from './staffTypes';

/**
 * `AX-3 provisional:` a bubble's radius in staff spaces (a little wider than a space, as in the sketch), a line's band a
 * little narrower than a space's, the tints from the space under the bottom line to the space over the top line.
 */
export const COLOUR_STAFF = { bubble: 0.62, lineBand: 0.4, lowest: -1, highest: 9 } as const;

/** A written note's place, by which a young player's colours fade (rule 17): its clef and the natural it stands on, as a sharp is read on the same line. */
export function fadePlace(clef: Clef, position: number): string {
  const { step, octave } = naturalAtPosition(position, clef);
  return `${clef}:${step}${octave}`;
}

/** The clef a note stands under. */
const clefAt = (layout: StaffLayout, n: StaffLayout['notes'][number]): Clef => {
  const staff = layout.systems[n.system]?.staves[n.staff];
  return staff ? staffClefAt(staff, n.column) : layout.clef;
};

/** The place (`fadePlace`) of a note of the chart as the staff writes it; undefined for a note not drawn. */
export function placeOfNote(layout: StaffLayout, note: number): string | undefined {
  const n = layout.notes.find((glyph) => glyph.index === note);
  return n ? fadePlace(clefAt(layout, n), n.position) : undefined;
}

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
 * piece writes a note on (`used`), so the few colours the student plays stand out, or every one; none where the note's tint
 * has faded (`bare`, by its place, rule 17).
 */
export function tintBands(layout: StaffLayout, which: 'used' | 'all' = 'all', bare: (place: string) => boolean = () => false): TintBand[] {
  const S = layout.staffSpace;
  const bands: TintBand[] = [];
  const used = new Set(layout.notes.map((n) => `${n.staff}:${clefAt(layout, n)}:${n.position}`));
  for (const system of layout.systems) {
    for (const staff of system.staves) {
      if (staff.resting) continue;
      const lines = layout.staffLines.filter((l) => l.system === system.index && l.staff === staff.index);
      if (lines.length === 0) continue;
      const left = Math.min(...lines.map((l) => l.x1)), right = Math.max(...lines.map((l) => l.x2));
      // a clef inside the line gives every line and space another letter from there on (core_09.AC90)
      const parts = [{ x: left, clef: staff.clef }, ...(staff.clefChanges ?? [])].map((part, i, all) => ({ x1: part.x, x2: all[i + 1]?.x ?? right, clef: part.clef }));
      for (const { x1, x2, clef } of parts) for (let position = COLOUR_STAFF.lowest; position <= COLOUR_STAFF.highest; position++) {
        if ((which === 'used' && !used.has(`${staff.index}:${clef}:${position}`)) || bare(fadePlace(clef, position))) continue;
        const height = (position % 2 === 0 ? COLOUR_STAFF.lineBand : 1 - COLOUR_STAFF.lineBand) * S;
        const y = staff.bottomLineY - (position * S) / 2;
        bands.push({ system: system.index, staff: staff.index, x1, x2, top: y - height / 2, height, letter: naturalAtPosition(position, clef).step });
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
  /** Its place (`fadePlace`), by which its colours fade. */
  readonly place: string;
}

/**
 * Every note's bubble, by slot of `layout.notes`. A chord's heads a third apart are nearer than two bubbles are wide, so
 * there each shrinks to touch its neighbour, never to cover it.
 */
export function noteBubbles(layout: StaffLayout): NoteBubble[] {
  const full = COLOUR_STAFF.bubble * layout.staffSpace;
  const near = 2 * full;
  return layout.notes.map((n, slot) => {
    const clef = clefAt(layout, n);
    const gaps = layout.notes.filter((o) => o !== n && o.system === n.system && Math.abs(o.x - n.x) < near && Math.abs(o.y - n.y) < near).map((o) => Math.hypot(o.x - n.x, o.y - n.y));
    const r = Math.min(full, ...gaps.map((gap) => gap / 2));
    return { slot, x: n.x, y: n.y, r, letter: naturalAtPosition(n.position, clef).step, place: fadePlace(clef, n.position) };
  });
}

/**
 * What a staff on its way from bubbles to printed notes draws of the notes' stems and beams (rule 17): a chord or a beamed
 * group with one real head (`real`, by slot) shows them for all its notes, so the length reads; the others stay bubbles. By
 * slot of `layout.notes` and by index of `layout.beams`.
 */
export function printedStems(layout: StaffLayout, real: (slot: number) => boolean): { stems: Set<number>; beams: Set<number> } {
  const column = (n: StaffLayout['notes'][number]) => `${n.system}/${n.staff}/${n.column}`;
  const columns = new Set<string>();
  layout.notes.forEach((n, slot) => { if (real(slot)) columns.add(column(n)); });
  const slotOf = new Map(layout.notes.map((n, slot) => [n.index, slot]));
  const beams = new Set<number>();
  layout.beams.forEach((beam, i) => {
    const slots = beam.notes.map((note) => slotOf.get(note)!);
    if (!slots.some((slot) => columns.has(column(layout.notes[slot]!)))) return;
    beams.add(i);
    for (const slot of slots) columns.add(column(layout.notes[slot]!));
  });
  return { stems: new Set(layout.notes.flatMap((n, slot) => (columns.has(column(n)) ? [slot] : []))), beams };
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
  const ties = tieLinks(chart, new Set(chart.tracks.map((t) => t.id)));
  const endOf = (note: number) => chart.notes[note]!.tick + chart.notes[note]!.dur;
  return new Map(durationMarks(layout, chart, { RH: 'band', LH: 'band' }).bands.map(({ note, x1, x2 }) => {
    const own = glyphOf.get(note)!;
    // clear of what comes after it (by time: a second's head may hang left of its column); a tied note's reaches the head it holds on into
    const into = ties.next.get(note);
    const until = into === undefined ? endOf(note) : endOf(into);
    const next = bubbles.filter((b) => { const n = layout.notes[b.slot]!; return n.system === own.system && n.staff === own.staff && chart.notes[n.index]!.tick >= until; });
    return [note, { x1, x2: Math.max(x1, Math.min(x2, ...next.map((b) => b.x - b.r - STRIPE_GAP * S))) }];
  }));
}

/** What a note of a run in time shows on the colour staff (rule 10): which side of the beat its key came, or that it was missed; null in time or not played. */
export function beatSide(timing: Pick<NoteTiming, 'verdict'> | null | undefined, missed: boolean): 'early' | 'late' | 'missed' | null {
  if (missed) return 'missed';
  return timing?.verdict === 'early' || timing?.verdict === 'late' ? timing.verdict : null;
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
