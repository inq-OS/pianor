/**
 * What an edit would add to the staff, for its preview before it is made (d286: no silent tool action). The scene lays out
 * the piece as it is and as the edit would leave it; the marks found only in the second are drawn faint over the staff
 * while the pointer waits, so the author sees where a tie, a slur or a pre-note goes before the click. Pure.
 */
import { ACCIDENTAL_BOX, accidentalKind } from './accidentals';
import type { ArticulationGlyph, GraceGlyph, HairpinGlyph, NoteGlyph, OrnamentGlyph, SlurGlyph, StaffLayout, TieGlyph, WordGlyph } from './staffTypes';
import type { Chart } from '../chart/schema';

/** A finger number an edit would write or change, where the staff draws it. */
export interface AddedFinger {
  system: number;
  x: number;
  y: number;
  finger: number;
}

/** A sharp, flat or natural an edit would print left of a head (ft_1_02g.AC16). */
export interface AddedSign {
  system: number;
  x: number;
  y: number;
  alter: number;
}

/** A loudness mark an edit would write under a note (ft_1_02g.AC16). */
export interface AddedDynamic {
  system: number;
  x: number;
  y: number;
  text: string;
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
  /** Finger numbers, signs and loudness marks of the notes: only `noteMarks` finds these. */
  fingers: AddedFinger[];
  signs: AddedSign[];
  dynamics: AddedDynamic[];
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
  return { ties: added(before.ties, after.ties, tieKey), slurs: added(before.slurs, after.slurs, slurKey), graces: added(before.graces, after.graces, graceKey), ornaments: added(before.ornaments ?? [], after.ornaments ?? [], (o) => [o.system, r(o.x), r(o.y), o.kind].join(':')), octaves, hairpins, articulations, fingers: [], signs: [], dynamics: [] };
}

/** The wedges and marks of `before` that an edit writing others takes away with it (a wedge cut short, the accent under a marcato), as they stand now. */
export function replacedMarks(before: StaffLayout, after: StaffLayout): AddedMarks {
  const { hairpins, articulations } = addedMarks(after, before, before);
  return { ...NO_MARKS, hairpins, articulations };
}

/** No marks: what a refused edit adds. */
export const NO_MARKS: AddedMarks = { ties: [], slurs: [], graces: [], ornaments: [], octaves: [], hairpins: [], articulations: [], fingers: [], signs: [], dynamics: [] };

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

/** The heads of a layout by what an edit of signs, fingers or loudness leaves alone: the bar, the staff, the line or space, and which of those there, in time. */
function headsByPlace(layout: StaffLayout): Map<string, NoteGlyph> {
  const count = new Map<string, number>(), heads = new Map<string, NoteGlyph>();
  for (const n of [...layout.notes].sort((a, b) => a.system - b.system || a.column - b.column)) {
    const place = `${n.bar}:${n.staff}:${n.position}`, nth = count.get(place) ?? 0;
    count.set(place, nth + 1);
    heads.set(`${place}:${nth}`, n);
  }
  return heads;
}

/**
 * What an edit of signs, fingers or loudness changes on the notes (ft_1_02g.AC16), over the staff as it stands: `added`, each as
 * far from its head as it will be, and `gone`, what it takes the place of or takes away. Every other mark only makes room for
 * it and is no change. What replaces another stands clear of it, so both are read: a finger right of it, a sign left of all
 * its chord has now, a loudness mark under it.
 */
export function noteMarks(before: StaffLayout, after: StaffLayout): { added: AddedMarks; gone: AddedMarks } {
  const added: AddedMarks = { ...NO_MARKS, fingers: [], signs: [], dynamics: [] }, gone: AddedMarks = { ...NO_MARKS, fingers: [], signs: [], dynamics: [] };
  const later = headsByPlace(after), S = before.staffSpace;
  const signs = new Map<string, { edge: number | null; marks: (AddedSign & { right: number })[] }>();
  for (const [place, head] of headsByPlace(before)) {
    const n = later.get(place);
    if (!n) continue;
    const { system } = head;
    if (n.headFinger !== head.headFinger) {
      // the staff writes a finger level with its head
      if (head.headFinger !== null) gone.fingers.push({ system, x: head.fingerX, y: head.y, finger: head.headFinger });
      if (n.headFinger !== null) added.fingers.push({ system, x: head.x + n.fingerX - n.x + (head.headFinger === null ? 0 : 0.9 * S), y: head.y, finger: n.headFinger });
    }
    if (n.accidental?.alter !== head.accidental?.alter) {
      if (head.accidental) gone.signs.push({ system, x: head.accidental.x, y: head.accidental.y, alter: head.accidental.alter });
      if (n.accidental) {
        const chord = `${system}:${head.staff}:${head.column}`, x = head.x + n.accidental.x - n.x, { alter } = n.accidental;
        const of = signs.get(chord) ?? { edge: head.accidentalLeft, marks: [] };
        of.marks.push({ system, x, y: head.y + n.accidental.y - n.y, alter, right: x + (ACCIDENTAL_BOX[accidentalKind(alter)].width / 2) * S });
        signs.set(chord, of);
      }
    }
    if (n.dynamic?.text !== head.dynamic?.text) {
      if (head.dynamic) gone.dynamics.push({ system, x: head.dynamic.x, y: head.dynamic.y, text: head.dynamic.text });
      if (n.dynamic) added.dynamics.push({ system, x: head.dynamic?.x ?? head.x + n.dynamic.x - n.x, y: head.dynamic ? head.dynamic.y + 1.3 * S : head.y + n.dynamic.y - n.y, text: n.dynamic.text });
    }
  }
  for (const { edge, marks } of signs.values()) {
    const by = edge === null ? 0 : Math.min(0, edge - 0.25 * S - Math.max(...marks.map((m) => m.right)));
    for (const { system, x, y, alter } of marks) added.signs.push({ system, x: x + by, y, alter });
  }
  return { added, gone };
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
  return curvePoints(slur.x1, slur.y1, slur.controlX ?? (slur.x1 + slur.x2) / 2, slur.controlY, slur.x2, slur.y2, 16);
}

/**
 * The curve a waiting tie or slur shows from its first note to the pointer, before the pointer is on a note it can end on:
 * it bows above when the note's stem points down (the side a slur takes), by a share of the distance, at most `maxBow`.
 */
export function pendingArc(from: { x: number; y: number }, to: { x: number; y: number }, up: boolean, maxBow: number): { x: number; y: number }[] {
  const bow = Math.min(maxBow, Math.hypot(to.x - from.x, to.y - from.y) * 0.2) * (up ? -1 : 1);
  return curvePoints(from.x, from.y, (from.x + to.x) / 2, (from.y + to.y) / 2 + bow, to.x, to.y, 16);
}
