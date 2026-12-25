/**
 * The touch marks over the staff (ft_1_60 rules 3 and 5): over each note a bar as long as the note's slot (from its head to
 * the next head at or after where it ends, or to the line's end), the asked touch's band on it from the start, and once the
 * note is judged the part the key was held, so the student sees at once whether the key came up too early, in the band or
 * too late (d312: a picture, no words). Each staff's bars stand over that staff, clear of its notes, stems and slurs; a
 * chord's bars stack upward. Pure: the view only draws what this returns.
 */
import type { Chart } from '../chart/schema.ts';
import { tiedEnds } from '../chart/ties.ts';
import type { NoteTouch, Touch, TouchVerdict } from '../trainer/touch.ts';
import { TOUCH_RULES, type TouchRules } from '../trainer/touch.ts';
import { touchShare } from '../chart/playback.ts';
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
  /** Played but not judged: a pause to read, or the next key too soon after it to tell (`slipMs`); drawn grey, never empty. */
  unjudged: boolean;
  /** With the helper (rule 7): the share where the key should come up, a tick on the bar; null without it. */
  target: number | null;
  /** With the helper: how far the key still down is through its slot (over 1: held past it); null when no key is down for it. */
  live: number | null;
}

/** The helper of rule 7: the live share of each note whose key is down (`pieceLive`, `TouchRound.live`), by chart note. */
export interface TouchHelp {
  live: ReadonlyMap<number, number>;
}

/** Over the highest of the staff, its notes, their stems and a slur over them, in staff spaces: the gap under the bar, and its height. */
const ABOVE = 2;
const HEIGHT = 0.9;
/** Between two bars of one chord, stacked (staff spaces). */
const STACK_GAP = 0.25;
/** The bar stops this far (staff spaces) before the next note's head. */
const END_GAP = 0.4;

/** Room a slur may bow over the staff's highest stem or head (staff spaces), kept over the notes for the bars. */
const SLUR_ROOM = 1;

/**
 * The room (staff spaces) over a staff's highest ink that its touch bars take, for a staff whose biggest chord has `size`
 * notes: the layout reserves it when a touch is asked (`StaffLayoutOptions.touchRoom`), so the first line's bars stay on the page.
 */
export function touchRoomAbove(size: number): number {
  return SLUR_ROOM + ABOVE + HEIGHT + (Math.max(1, size) - 1) * (HEIGHT + STACK_GAP);
}

/**
 * The band of held share each touch asks, as drawn (legato drawn to the bar's end), in a slot of `slotMs`: at speed the gaps
 * the ear needs (`portatoGapMs`, `legatoGapMs`) end a band sooner, and at a slow pace a staccato's begins sooner (`staccatoMs`),
 * as the judge has them (`judgeTouch`). With no slot known the bands are the plain shares.
 */
export function touchBand(touch: Touch, rules: TouchRules = TOUCH_RULES, slotMs = Infinity): { from: number; to: number } {
  const legato = Math.max(rules.portatoFrom, Math.min(rules.legatoFrom, 1 - rules.legatoGapMs / slotMs));
  const tenuto = Math.max(rules.portatoFrom, Math.min(rules.tenutoFrom, legato, 1 - rules.portatoGapMs / slotMs));
  // it overlaps the staccatissimo's: a quick tap in a slow tune is right for either
  const staccato = Number.isFinite(slotMs) ? Math.min(rules.staccatoFrom, rules.staccatoMs / slotMs) : rules.staccatoFrom;
  switch (touch) {
    case 'staccatissimo': return { from: 0, to: rules.staccatoFrom };
    case 'staccato': return { from: staccato, to: rules.portatoFrom };
    case 'portato': return { from: rules.portatoFrom, to: tenuto };
    case 'tenuto': return { from: tenuto, to: legato };
    case 'legato': return { from: legato, to: 1 };
  }
}

/** The slot a judged note was held against, from its share and gap; null for one not judged, or held through it. */
function slotOf(touch: NoteTouch | null): number | null {
  return touch?.kind === 'judged' && touch.share < 1 ? touch.gapMs / (1 - touch.share) : null;
}

/**
 * Where the key should come up under `touch`, as a share of the bar (ft_1_60 rule 7): where the game's own playback lets go
 * (`touchShare`, so Listen and the tick agree), kept inside the band when a tuned share strays out of it.
 */
export function touchTarget(touch: Touch, rules: TouchRules = TOUCH_RULES, slotMs = Infinity): number {
  const band = touchBand(touch, rules, slotMs);
  return Math.min(band.to, Math.max(band.from, touchShare(touch)));
}

/**
 * A mark over every note of `chart` drawn in `layout` (`touches` by chart note; `asked` one touch or one per note, a note asked none has no bar): a note
 * not played or not known yet has an empty bar with its band, so the student sees from the start where to let go. `skip`
 * leaves notes out (a tied note's continuation, which is never pressed). `help` (rule 7, a switch): each bar gets its target
 * point, and a note whose key is down its live share. `paceMs`: the time a beat is expected to take, for the band of a note
 * not judged yet (null: not known, the bands of a slow note); a judged note's band is that of its own slot.
 */
export function touchMarks(layout: StaffLayout, chart: Chart, touches: readonly (NoteTouch | null)[], asked: Touch | readonly (Touch | null)[], skip: ReadonlySet<number> = new Set(), help: TouchHelp | null = null, paceMs: number | null = null): TouchMark[] {
  const S = layout.staffSpace;
  const ends = tiedEnds(chart);
  const heads = [...layout.notes].sort((a, b) => a.system - b.system || a.column - b.column);
  // the top of each staff's room: over its lines, its notes, their stems and a slur bowing above them
  const tops = new Map<string, number>();
  for (const n of heads) {
    const key = `${n.system}:${n.staff}`;
    const staffTop = layout.systems[n.system]!.staves[n.staff]!.topLineY;
    const stem = n.stem ? Math.min(n.stem.y1, n.stem.y2) : Infinity;
    tops.set(key, Math.min(tops.get(key) ?? staffTop, staffTop, n.y - n.headRy, stem));
  }
  for (const g of layout.slurs) {
    if (!g.up) continue;
    const key = `${g.system}:${g.staff}`;
    // a quadratic curve reaches half way to its control
    tops.set(key, Math.min(tops.get(key) ?? Infinity, g.y1, g.y2, (g.y1 + g.y2) / 4 + g.controlY / 2));
  }
  const stacked = new Map<string, number>();
  const marks: TouchMark[] = [];
  for (const n of heads) {
    const want = typeof asked === 'string' ? asked : asked[n.index] ?? null;
    if (skip.has(n.index) || want === null) continue;
    const note = chart.notes[n.index]!;
    const system = layout.systems[n.system]!;
    const end = note.tick + note.dur;
    const next = heads.find((m) => m.system === n.system && m.column > n.column && chart.notes[m.index]!.tick >= end);
    const right = next ? next.column - END_GAP * S : system.right - S;
    const column = `${n.system}:${n.staff}:${n.column}`;
    const k = stacked.get(column) ?? 0;
    stacked.set(column, k + 1);
    const touch = touches[n.index] ?? null;
    const slotMs = slotOf(touch) ?? (paceMs === null ? Infinity : (paceMs * (ends[n.index]! - note.tick)) / chart.ppq);
    marks.push({
      system: n.system, note: n.index, x: n.column, width: Math.max(S, right - n.column),
      y: tops.get(`${n.system}:${n.staff}`)! - (ABOVE + HEIGHT) * S - k * (HEIGHT + STACK_GAP) * S, height: HEIGHT * S,
      held: touch?.kind === 'judged' ? Math.max(0, Math.min(1, touch.share)) : null,
      band: touchBand(want, TOUCH_RULES, slotMs),
      verdict: touch?.kind === 'judged' ? touch.verdict : null,
      unjudged: touch?.kind === 'paused',
      target: help ? touchTarget(want, TOUCH_RULES, slotMs) : null,
      live: help && touch === null ? help.live.get(n.index) ?? null : null,
    });
  }
  return marks;
}
