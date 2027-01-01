import type { Chart } from '../chart/schema.ts';
import type { BarLayout, BreathGlyph, GraceGlyph, NoteGlyph, SlurGlyph, SystemLayout } from './staffTypes.ts';
import { columnOfTick } from './words.ts';

/** The bow of a slur across the hands over what stands highest, and the clear space it keeps from the ink it passes, in staff spaces. */
const BOW = 1.6;
const CLEAR = 0.5;
/** Where along its length such a slur turns from the run to the other hand's note, as the prints draw it: nearly over that note. */
const TURN = 0.88;
/** A breath mark over the staff, and how far before the next note or bar line it stands, in staff spaces. */
const BREATH_RISE = 0.9;
const BREATH_BEFORE = 1.1;
const BREATH_AFTER_HEAD = 1.3;

interface Placed { notes: readonly NoteGlyph[]; systems: readonly SystemLayout[]; bars: readonly BarLayout[]; staffSpace: number }
interface Point { x: number; y: number }

/** How high the curve stands at `x`: its x runs one way only, so the place along it is found by halving. */
function curveYAt({ x1, y1, x2, y2, controlX, controlY }: Required<Pick<SlurGlyph, 'x1' | 'y1' | 'x2' | 'y2' | 'controlX' | 'controlY'>>, x: number): number {
  const at = (t: number, a: number, b: number, c: number) => (1 - t) * (1 - t) * a + 2 * (1 - t) * t * b + t * t * c;
  let low = 0, high = 1;
  for (let i = 0; i < 24; i++) {
    const mid = (low + high) / 2;
    if (at(mid, x1, controlX, x2) < x) low = mid;
    else high = mid;
  }
  return at(low, y1, controlY, y2);
}

/**
 * The slurs that go from one hand to the other (core_09.AC126): from the first note, over the run of its hand and what the other hand
 * plays after it, to the last note. The curve bows up and stays high until it is nearly over (or, going up, right after) the
 * note of the lower staff. One that crosses a line of the page is drawn in two parts, a whole line between them in a third. A slur
 * with an end that is not on the page's staves is not drawn.
 */
export function layoutHandSlurs(chart: Chart, { notes, systems, bars, staffSpace: S }: Placed, tracks: readonly string[]): SlurGlyph[] {
  const noteOf = (g: NoteGlyph) => chart.notes[g.index]!;
  const highest = (group: readonly NoteGlyph[]) => group.reduce<NoteGlyph | undefined>((best, g) => (best && best.y <= g.y ? best : g), undefined);
  const topOf = (g: NoteGlyph): Point => (g.stem?.up ? { x: g.stem.x, y: g.stem.y2 - CLEAR * S } : { x: g.x, y: g.y - g.headRy - CLEAR * S });
  return (chart.directions ?? []).flatMap((d): SlurGlyph[] => {
    if (d.kind !== 'handSlur') return [];
    const own = notes.filter((g) => noteOf(g).track === d.track), other = notes.filter((g) => tracks.includes(noteOf(g).track) && noteOf(g).track !== d.track);
    const from = highest(own.filter((g) => noteOf(g).tick === d.startTick)), to = highest(other.filter((g) => noteOf(g).tick === d.endTick));
    if (!from || !to) return [];
    const run = own.filter((g) => noteOf(g).tick > d.startTick && noteOf(g).tick < d.endTick);
    const crosses = Math.max(d.startTick, ...run.map((g) => noteOf(g).tick));
    const passed = [from, ...run, ...other.filter((g) => noteOf(g).tick > crosses && noteOf(g).tick < d.endTick)];
    // a chord's one stem is kept on its lowest head, so the tip is looked for among all its heads
    const tipOf = (g: NoteGlyph) => highest(notes.filter((n) => n.system === g.system && n.staff === g.staff && n.column === g.column && noteOf(n).tick === noteOf(g).tick && n.stem?.up)) ?? g;
    const parts: SlurGlyph[] = [];
    for (const system of systems.slice(from.system, to.system + 1)) {
      const here = passed.filter((g) => g.system === system.index), starts = system.index === from.system, ends = system.index === to.system;
      const points = here.filter((g) => g !== from).map(topOf), onLine = bars.filter((b) => b.system === system.index);
      const level = Math.min(system.topLineY, ...points.map((p) => p.y));
      const a = starts ? topOf(tipOf(from)) : { x: Math.min(...onLine.map((b) => b.x)), y: level };
      const b = ends ? topOf(tipOf(to)) : { x: Math.max(...onLine.map((l) => l.x + l.width)), y: Math.min(level, a.y) };
      const falls = b.y > a.y, controlX = a.x + (falls ? TURN : 1 - TURN) * (b.x - a.x);
      const curve = { x1: a.x, y1: a.y, x2: b.x, y2: b.y, controlX, controlY: Math.min(a.y, b.y) - BOW * S };
      // raised a little at a time until the curve passes over every note on its way
      for (let i = 0; i < 40 && points.some((p) => p.x > a.x && p.x < b.x && curveYAt(curve, p.x) > p.y); i++) curve.controlY -= S / 2;
      parts.push({ system: system.index, staff: starts ? from.staff : to.staff, from: starts ? from.index : null, to: ends ? to.index : null, ...curve, up: true, label: { x: (a.x + b.x) / 2, y: curve.controlY } });
    }
    return parts;
  });
}

/** The breath marks (core_09.AC127): each a comma over its staff right before the next note of its hand, or before the bar line where its note ends the bar. */
export function layoutBreaths(chart: Chart, layout: Placed & { graces: readonly GraceGlyph[] }, tracks: readonly string[]): BreathGlyph[] {
  const S = layout.staffSpace;
  return (chart.directions ?? []).flatMap((d): BreathGlyph[] => {
    const staff = tracks.indexOf(d.track);
    if (d.kind !== 'breath' || staff < 0) return [];
    const own = (g: { index: number }) => chart.notes[g.index]!.track === d.track;
    const note = layout.notes.find((g) => own(g) && chart.notes[g.index]!.tick + chart.notes[g.index]!.dur === d.endTick);
    const bar = note && layout.bars.find((b) => b.index === note.bar), system = note && layout.systems[note.system];
    if (!note || !bar || !system) return [];
    // small notes and accidentals before the next note stand in its way too
    const small = layout.graces.filter((g) => own({ index: g.main }) && chart.notes[g.main]!.tick === d.endTick && g.bar === note.bar).map((g) => g.left);
    const signs = layout.notes.filter((g) => own(g) && g.bar === note.bar && chart.notes[g.index]!.tick === d.endTick).map((g) => g.accidentalLeft ?? Infinity);
    const next = Math.min(...small, ...signs, d.endTick < chart.bars[note.bar]!.endTick ? columnOfTick(chart, layout, d.endTick)!.x : bar.x + bar.width);
    return [{ system: note.system, staff, note: note.index, x: Math.max(note.x + BREATH_AFTER_HEAD * S, next - BREATH_BEFORE * S), y: system.staves[staff]!.topLineY - BREATH_RISE * S }];
  });
}
