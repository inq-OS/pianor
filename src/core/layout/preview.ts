/**
 * What an edit would add to the staff, for its preview before it is made (d286: no silent tool action). The scene lays out
 * the piece as it is and as the edit would leave it; the marks found only in the second are drawn faint over the staff
 * while the pointer waits, so the author sees where a tie, a slur or a pre-note goes before the click. Pure.
 */
import type { ArticulationGlyph, GraceGlyph, HairpinGlyph, OrnamentGlyph, SlurGlyph, StaffLayout, TieGlyph, WordGlyph } from './staffTypes';
import type { Chart } from '../chart/schema';

/** A finger number an edit would write or change, where the staff draws it. */
export interface AddedFinger {
  system: number;
  x: number;
  y: number;
  finger: number;
}

/** An octave line an edit would draw (core_09.AC110): its number from `x`, its dashes from `x1` to `x2` at `y` and the hook to `hook`, on the staff as it stands before the edit. */
export interface AddedOctave {
  system: number;
  number: '8' | '15';
  x: number;
  x1: number;
  x2: number;
  y: number;
  hook: number;
}

/** The marks of `after` that `before` lacks, by where they are drawn. */
export interface AddedMarks {
  ties: TieGlyph[];
  slurs: SlurGlyph[];
  graces: GraceGlyph[];
  ornaments: OrnamentGlyph[];
  octaves: AddedOctave[];
  /** Loudness wedges (core_09.AC111) and the marks of how a note is played (core_09.AC112), each at the height it has on the staff it is drawn over. */
  hairpins: HairpinGlyph[];
  articulations: ArticulationGlyph[];
  /** Finger numbers that are new or changed on a note that stays where it was (AUTO, a finger item). */
  fingers: AddedFinger[];
}

const r = (v: number) => Math.round(v * 10) / 10;
const tieKey = (g: TieGlyph) => [g.system, g.staff, r(g.x1), r(g.x2), r(g.y), g.up].join(':');
const slurKey = (g: SlurGlyph) => [g.system, g.staff, r(g.x1), r(g.x2), r(g.y1), r(g.y2), r(g.controlY)].join(':');
const graceKey = (g: GraceGlyph) => [g.system, g.staff, r(g.x), r(g.y)].join(':');

function added<T>(before: readonly T[], after: readonly T[], key: (g: T) => string): T[] {
  const had = new Set(before.map(key));
  return after.filter((g) => !had.has(key(g)));
}

/**
 * The marks drawn in `after` and not in `before` (an edit that takes a mark away adds none). They are drawn over the staff `on`:
 * `before` for what an edit would add, `after` for what it would take away (the two layouts are then given the other way round).
 */
export function addedMarks(before: StaffLayout, after: StaffLayout, on: StaffLayout = before): AddedMarks {
  // a new grace note moves the notes beside it, and their marks with them: those are not new
  if (after.graces.length > before.graces.length) return { ...NO_MARKS, graces: added(before.graces, after.graces, graceKey) };
  // a wedge or a mark on a note writes nothing else either; what stands near only moves aside for it (core_09.AC111, AC112)
  const hairpins = onStaff(added(before.hairpins ?? [], after.hairpins ?? [], (h) => [h.system, h.staff, h.kind, r(h.x1), r(h.x2)].join(':')), after, on);
  const articulations = onStaff(added(before.articulations ?? [], after.articulations ?? [], (a) => [a.system, a.staff, r(a.x), a.kind, a.note].join(':')), after, on);
  if (hairpins.length + articulations.length > 0) return { ...NO_MARKS, hairpins, articulations };
  // an octave line writes nothing else; the curves near it only make room for it, which is no new curve (core_09.AC110)
  const octaves = addedOctaves(before, after, on);
  if (octaves.length > 0) return { ...NO_MARKS, octaves };
  return { ties: added(before.ties, after.ties, tieKey), slurs: added(before.slurs, after.slurs, slurKey), graces: added(before.graces, after.graces, graceKey), ornaments: added(before.ornaments ?? [], after.ornaments ?? [], (o) => [o.system, r(o.x), r(o.y), o.kind].join(':')), octaves, hairpins, articulations, fingers: addedFingers(before, after) };
}

/** The wedges and marks of `before` that an edit writing others takes away with it (a wedge cut short, the accent under a marcato), as they stand now. */
export function replacedMarks(before: StaffLayout, after: StaffLayout): AddedMarks {
  const { hairpins, articulations } = addedMarks(after, before, before);
  return { ...NO_MARKS, hairpins, articulations };
}

/** No marks: what a refused edit adds. */
export const NO_MARKS: AddedMarks = { ties: [], slurs: [], graces: [], ornaments: [], octaves: [], hairpins: [], articulations: [], fingers: [] };

/** How far the staff of a mark of `after` stands from its place in `on`: a new mark makes room for itself, and its staff may move. */
function staffShift(after: StaffLayout, on: StaffLayout, mark: { system: number; staff: number }): number | null {
  const there = on.systems[mark.system]?.staves[mark.staff];
  return there ? there.topLineY - after.systems[mark.system]!.staves[mark.staff]!.topLineY : null;
}

/** Marks of `after` at their height over the staff as it stands in `on`. */
function onStaff<T extends { system: number; staff: number; y: number }>(marks: readonly T[], after: StaffLayout, on: StaffLayout): T[] {
  return marks.flatMap((mark) => {
    const by = staffShift(after, on, mark);
    return by === null ? [] : [{ ...mark, y: mark.y + by }];
  });
}

/**
 * The words along the staff (core_09.AC119) written in `after` and not in `before`, over the staff as it stands in `on`: each known
 * by its place in the music, as a new word moves those beside it; one both hands write there is drawn once.
 */
export function addedWords(before: Drawn, after: Drawn, on: StaffLayout = before.layout): WordGlyph[] {
  const placed = ({ chart, layout }: Drawn) => (layout.words ?? []).flatMap((glyph) => {
    const d = chart.directions?.[glyph.index];
    return d?.kind === 'words' ? [{ glyph, key: [glyph.staff, d.startTick, d.text].join(':') }] : [];
  });
  const had = new Set(placed(before).map(({ key }) => key));
  return onStaff(placed(after).filter(({ key }) => !had.has(key)).map(({ glyph }) => glyph), after.layout, on);
}

/** A chart and the staff laid out from it. */
export interface Drawn { chart: Pick<Chart, 'directions'>; layout: StaffLayout }

/** The new octave lines, each with its number, over the staff as it stands in `on`. */
function addedOctaves(before: StaffLayout, after: StaffLayout, on: StaffLayout): AddedOctave[] {
  return added(before.octaves ?? [], after.octaves ?? [], (o) => [o.system, o.staff, o.kind, r(o.x1), r(o.x2)].join(':')).flatMap((o) => {
    const by = staffShift(after, on, o);
    if (by === null) return [];
    const sign = after.words?.find((w) => w.index === o.index && w.system === o.system && w.staff === o.staff);
    return [{ system: o.system, number: o.kind.startsWith('8') ? '8' as const : '15' as const, x: sign?.x ?? o.x1, x1: o.x1, x2: o.x2, y: o.y + by, hook: o.y + by + o.hook }];
  });
}

/** The heads whose own finger the edit sets or changes, every head of a chord (ft_1_02d.AC33), matched by their place on the staff (a head that moved shows none). */
function addedFingers(before: StaffLayout, after: StaffLayout): AddedFinger[] {
  const was = new Map(before.notes.map((n) => [[n.system, r(n.x), r(n.y)].join(':'), n.headFinger]));
  const fingers: AddedFinger[] = [];
  for (const n of after.notes) {
    const key = [n.system, r(n.x), r(n.y)].join(':');
    if (n.headFinger === null || !was.has(key) || was.get(key) === n.headFinger) continue;
    fingers.push({ system: n.system, x: n.fingerX, y: n.fingerY, finger: n.headFinger });
  }
  return fingers;
}

/** Points along a quadratic curve from (x1, y1) through the control point to (x2, y2), `steps` + 1 of them. */
export function curvePoints(x1: number, y1: number, cx: number, cy: number, x2: number, y2: number, steps: number): { x: number; y: number }[] {
  const points: { x: number; y: number }[] = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    points.push({ x: (1 - t) * (1 - t) * x1 + 2 * (1 - t) * t * cx + t * t * x2, y: (1 - t) * (1 - t) * y1 + 2 * (1 - t) * t * cy + t * t * y2 });
  }
  return points;
}

/** The polyline a tie is drawn as (core_09.AC10): it bows away from the heads by twice its height. */
export function tiePoints(tie: TieGlyph): { x: number; y: number }[] {
  const bow = (tie.up ? -1 : 1) * tie.height * 2;
  return curvePoints(tie.x1, tie.y, (tie.x1 + tie.x2) / 2, tie.y + bow, tie.x2, tie.y, 12);
}

/** The polyline a slur is drawn as (core_09.AC27): from its first head to its last, bowing to its control point. */
export function slurPoints(slur: SlurGlyph): { x: number; y: number }[] {
  return curvePoints(slur.x1, slur.y1, (slur.x1 + slur.x2) / 2, slur.controlY, slur.x2, slur.y2, 16);
}

/**
 * The curve a waiting tie or slur shows from its first note to the pointer, before the pointer is on a note it can end on:
 * it bows above when the note's stem points down (the side a slur takes), by a share of the distance, at most `maxBow`.
 */
export function pendingArc(from: { x: number; y: number }, to: { x: number; y: number }, up: boolean, maxBow: number): { x: number; y: number }[] {
  const bow = Math.min(maxBow, Math.hypot(to.x - from.x, to.y - from.y) * 0.2) * (up ? -1 : 1);
  return curvePoints(from.x, from.y, (from.x + to.x) / 2, (from.y + to.y) / 2 + bow, to.x, to.y, 16);
}
