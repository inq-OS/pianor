import { isOctaveLine, OCTAVES_UP } from '../chart/octaveLines.ts';
import type { Chart } from '../chart/schema.ts';
import type { BeamGlyph, EndingGlyph, GraceGlyph, HairpinGlyph, NoteGlyph, OctaveGlyph, SlurGlyph, SystemLayout, TupletGlyph, WordGlyph } from './staffTypes.ts';
import { LETTER } from './words.ts';

/** Staff spaces a staff keeps over or under it for an octave line, and how long the hook at the line's end is. */
export const OCTAVE_ROOM = 1.8;
export const OCTAVE_HOOK = 0.9;
/** The clear space between the notes and the line, and between its number and its dashes. */
const APART = 1.1;
const BESIDE = 0.35;
/** The clear space between the line and the bracket of an ending over it. */
const UNDER_ENDING = 1.2;

/** Whether a line on this side of a staff stands between the two staves of a grand staff. */
const isInner = (staff: number, over: boolean, staves: number): boolean => staves > 1 && (staff === 0) !== over;

/** The octave lines of one staff, by the side of the staff they stand on. */
const linesOf = (chart: Pick<Chart, 'directions'>, track: string, over: boolean) =>
  (chart.directions ?? []).flatMap((d, index) => (isOctaveLine(d) && d.track === track && OCTAVES_UP[d.kind] > 0 === over ? [{ ...d, index }] : []));

/** The room a staff keeps for its octave lines on one side: over it for 8va and 15ma, under it for 8vb and 15mb. */
export const octaveRoom = (chart: Pick<Chart, 'directions'>, track: string, side: 'over' | 'under'): number => (linesOf(chart, track, side === 'over').length > 0 ? OCTAVE_ROOM : 0);

/** Whether an octave line stands between the staves (from one tick to another), which then keep the room of all their notes and names. */
export const hasInnerOctave = (chart: Pick<Chart, 'directions'>, tracks: readonly string[], from = 0, to = Infinity): boolean =>
  tracks.some((t, i) => [true, false].some((over) => isInner(i, over, tracks.length) && linesOf(chart, t, over).some((d) => d.startTick <= to && d.endTick > from)));

interface Ink {
  readonly notes: readonly NoteGlyph[];
  readonly graces: readonly GraceGlyph[];
  readonly beams: readonly BeamGlyph[];
  readonly tuplets: readonly TupletGlyph[];
  readonly slurs: readonly SlurGlyph[];
  readonly hairpins: readonly HairpinGlyph[];
  /** Ornaments and articulations, by their middle and height. */
  readonly marks: readonly { readonly system: number; readonly staff: number; readonly x: number; readonly y: number; readonly height: number }[];
  readonly systems: readonly SystemLayout[];
  readonly staffSpace: number;
}

/** The heights of all that stands on a staff between two places across the page, with the names under the notes. */
function inkBetween(ink: Ink, system: number, staff: number, x1: number, x2: number, marks: boolean): number[] {
  const S = ink.staffSpace, near = (a: number, b = a) => a < x2 + 0.5 * S && b > x1 - 0.5 * S;
  const here = <T extends { system: number; staff: number }>(all: readonly T[]) => all.filter((x) => x.system === system && x.staff === staff);
  return [
    ...here(ink.notes).filter((n) => near(n.column)).flatMap((n) => [n.y - n.headRy, n.y + n.headRy, n.stem?.y1 ?? n.y, n.stem?.y2 ?? n.y, ...(n.label === '' ? [] : [n.labelY + (n.labelLines - 0.5) * S]), ...(marks && n.dynamic ? [n.dynamic.y + 0.7 * S] : [])]),
    ...here(ink.graces).filter((g) => near(g.left, g.right)).flatMap((g) => [g.y - g.headRy, g.y + g.headRy, g.stem.y2]),
    ...here(ink.beams).filter((b) => near(b.x1, b.x2)).map((b) => b.y),
    ...here(ink.tuplets).filter((t) => near(t.bracket?.x1 ?? t.number.x, t.bracket?.x2 ?? t.number.x)).flatMap((t) => [t.top, t.bottom]),
    ...here(ink.slurs).filter((s) => near(s.x1, s.x2)).map((s) => (s.y1 + s.y2) / 4 + s.controlY / 2),
    ...here(ink.hairpins).filter((p) => near(p.x1, p.x2)).flatMap((p) => [p.y - p.open1 / 2, p.y + Math.max(p.open1, p.open2) / 2]),
    ...here(ink.marks).filter((m) => near(m.x)).flatMap((m) => [m.y - m.height / 2, m.y + m.height / 2]),
  ];
}

/**
 * The octave lines (core_09.AC103), a part for each line of the page: "8va" from the first note, then dashes to the last one,
 * hooked toward the staff where the line ends; on a later line of the page its sign stands in brackets, as printed music
 * repeats it. Over the staff's notes for 8va and 15ma, under them for 8vb and 15mb. Those between the staves (`inner`) come
 * before the marks that stand there too, which then keep clear of them; the others clear the marks.
 */
export function layoutOctaveLines(chart: Chart, tracks: readonly string[], ink: Ink, inner: boolean): { octaves: OctaveGlyph[]; words: WordGlyph[] } {
  const S = ink.staffSpace, octaves: OctaveGlyph[] = [], words: WordGlyph[] = [];
  tracks.forEach((track, staff) => {
    for (const over of [true, false]) for (const line of isInner(staff, over, tracks.length) === inner ? linesOf(chart, track, over) : []) {
      const under = ink.notes.filter((n) => n.staff === staff && chart.notes[n.index]!.tick >= line.startTick && chart.notes[n.index]!.tick < line.endTick);
      const pages = [...new Set(under.map((n) => n.system))].sort((a, b) => a - b);
      pages.forEach((system, k) => {
        const notes = under.filter((n) => n.system === system), { topLineY, bottomLineY } = ink.systems[system]!.staves[staff]!;
        const text = k === 0 ? line.kind : `(${line.kind})`, width = text.length * LETTER * S;
        const x1 = Math.min(...notes.map((n) => n.column)) - 0.6 * S, x2 = Math.max(...notes.map((n) => n.column + n.headRx)) + 0.4 * S;
        const heights = inkBetween(ink, system, staff, x1, Math.max(x2, x1 + width), !inner);
        const y = over ? Math.min(topLineY, ...heights) - APART * S : Math.max(bottomLineY, ...heights) + APART * S;
        words.push({ index: line.index, system, staff, text, x: x1, y, width, strong: false });
        octaves.push({ index: line.index, system, staff, kind: line.kind, x1: x1 + width + BESIDE * S, x2: Math.max(x2, x1 + width + 2 * BESIDE * S), y, hook: k < pages.length - 1 ? 0 : (over ? 1 : -1) * OCTAVE_HOOK * S });
      });
    }
  });
  return { octaves, words };
}

/** Moves the bracket of an ending over the octave lines it would run into. */
export function clearEndings(endings: readonly EndingGlyph[], octaves: readonly OctaveGlyph[], words: readonly WordGlyph[], S: number): void {
  for (const e of endings) for (const o of octaves) {
    const from = words.find((w) => w.index === o.index && w.system === o.system)?.x ?? o.x1;
    if (o.system === e.system && o.staff === 0 && o.hook >= 0 && from < e.x2 && o.x2 > e.x1) e.y = Math.min(e.y, o.y - UNDER_ENDING * S);
  }
}
