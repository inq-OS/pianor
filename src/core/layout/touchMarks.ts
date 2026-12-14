/**
 * The touch trainer's marks over the staff (ft_1_60 rule 3): over each note judged, a bar as long as the note's slot (to
 * the next note's head, or to the line's end for the last), the part the key was held filled, and the asked touch's band
 * shown on it, so the student sees at once whether the key came up too early, in the band or too late (d312: a picture, no
 * words). Pure: the view only draws what this returns.
 */
import type { NoteTouch, Touch, TouchVerdict } from '../trainer/touch.ts';
import { TOUCH_RULES, type TouchRules } from '../trainer/touch.ts';
import type { StaffLayout } from './staffTypes.ts';

export interface TouchMark {
  system: number;
  note: number;
  /** The bar's left end (the note's column) and its full length, layout pixels. */
  x: number;
  width: number;
  y: number;
  height: number;
  /** The share of the bar held, 0 to 1 (an overlap fills it); null for a note not judged yet or a pause: an empty bar. */
  held: number | null;
  /** The asked touch's band, as shares of the bar. */
  band: { from: number; to: number };
  verdict: TouchVerdict | null;
}

/** Over the highest of the staff, the notes, their stems and a slur over them, in staff spaces: the gap under the bar, and its height. */
const ABOVE = 2;
const HEIGHT = 0.9;
/** The bar stops this far (staff spaces) before the next note's head. */
const END_GAP = 0.4;

/** The band of held share each touch asks, as drawn (legato drawn to the bar's end). */
export function touchBand(touch: Touch, rules: TouchRules = TOUCH_RULES): { from: number; to: number } {
  switch (touch) {
    case 'staccatissimo': return { from: 0, to: rules.staccatoFrom };
    case 'staccato': return { from: rules.staccatoFrom, to: rules.portatoFrom };
    case 'portato': return { from: rules.portatoFrom, to: rules.tenutoFrom };
    case 'tenuto': return { from: rules.tenutoFrom, to: rules.legatoFrom };
    case 'legato': return { from: rules.legatoFrom, to: 1 };
  }
}

/**
 * A mark over every note (`touches` by chart note), on the system its head stands on: a note not played or not known yet has
 * an empty bar with its band, so the student sees from the start where to let go.
 */
export function touchMarks(layout: StaffLayout, touches: readonly (NoteTouch | null)[], asked: Touch): TouchMark[] {
  const S = layout.staffSpace;
  const band = touchBand(asked);
  const heads = [...layout.notes].sort((a, b) => a.system - b.system || a.column - b.column);
  const marks: TouchMark[] = [];
  heads.forEach((n, k) => {
    const touch = touches[n.index] ?? null;
    const system = layout.systems[n.system]!;
    const staff = system.staves[n.staff]!;
    const next = heads.slice(k + 1).find((m) => m.system === n.system && m.column > n.column);
    const end = next ? next.column - END_GAP * S : system.right - S;
    // over the staff, the line's notes and stems and a slur bowing above them (a quadratic curve reaches half way to its control)
    const line = heads.filter((m) => m.system === n.system);
    const slurs = layout.slurs.filter((g) => g.system === n.system && g.up).map((g) => Math.min(g.y1, g.y2, (g.y1 + g.y2) / 4 + g.controlY / 2));
    const highest = Math.min(staff.topLineY, ...line.map((m) => m.y - m.headRy), ...line.flatMap((m) => (m.stem ? [m.stem.y1, m.stem.y2] : [])), ...slurs);
    marks.push({
      system: n.system, note: n.index, x: n.column, width: Math.max(S, end - n.column), y: highest - (ABOVE + HEIGHT) * S, height: HEIGHT * S,
      held: touch?.kind === 'judged' ? Math.max(0, Math.min(1, touch.share)) : null,
      band,
      verdict: touch?.kind === 'judged' ? touch.verdict : null,
    });
  });
  return marks;
}
