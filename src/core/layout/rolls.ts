import { glissandosOf, type Glissando } from '../chart/glissando.ts';
import type { Chart } from '../chart/schema.ts';
import type { BarLayout, GraceGlyph, NoteGlyph, RollGlyph, SlideGlyph, StaffLayout } from './staffTypes.ts';

/** The wavy line of a rolled chord (core_09.AC95), in staff spaces: its width, and the clear gap to the chord's ink right of it. */
export const ROLL_WIDTH = 0.5;
export const ROLL_GAP = 0.3;
/** The line reaches this far past the middles of the chord's outer heads. */
const ROLL_REACH = 0.6;
/** The length of one wave. */
const ROLL_WAVE = 0.9;

/** The wavy lines of a staff's rolled chords: one a staff and tick, from the lowest head to the highest, both voices together. */
function layoutRolls(notes: readonly NoteGlyph[], S: number): RollGlyph[] {
  const lines = new Map<string, RollGlyph>();
  for (const n of notes) {
    if (n.rollX === undefined) continue;
    const key = `${n.system}/${n.staff}/${n.rollX}`;
    const line = lines.get(key);
    const [top, bottom] = [n.y - ROLL_REACH * S, n.y + ROLL_REACH * S];
    if (line) Object.assign(line, { top: Math.min(line.top, top), bottom: Math.max(line.bottom, bottom), notes: [...line.notes, n.index] });
    else lines.set(key, { system: n.system, staff: n.staff, x: n.rollX, top, bottom, notes: [n.index] });
  }
  return [...lines.values()];
}

/** A wave `length` long, in whole half-waves: how far along the line each of its points is, and how far off it. */
function wave(length: number, S: number): { along: number; off: number }[] {
  const steps = Math.max(3, Math.round(length / ((ROLL_WAVE / 2) * S))) * 6;
  return Array.from({ length: steps + 1 }, (_, i) => ({ along: (length * i) / steps, off: Math.sin((i / 6) * Math.PI) * (ROLL_WIDTH / 2) * S }));
}

/** The wavy line as a polyline, from its top to its bottom. */
export const rollPoints = (roll: Pick<RollGlyph, 'x' | 'top' | 'bottom'>, S: number): { x: number; y: number }[] =>
  wave(roll.bottom - roll.top, S).map(({ along, off }) => ({ x: roll.x + off, y: roll.top + along }));

/** The room a glissando's line has at least, in staff spaces: the bar gives it to the note it goes to. */
export const SLIDE_ROOM = 2;
/** A part of a glissando's line shorter than this is not drawn. */
const SLIDE_SHORTEST = 2;
/** The gap a glissando's line keeps to the ink of its two notes, in staff spaces. */
const SLIDE_GAP = 0.35;

/** The wavy lines of the glissandos (core_09.AC98), from head to head; one that goes on in the next line is drawn in two parts. */
function layoutSlides(slides: readonly Glissando[], notes: readonly NoteGlyph[], graces: readonly GraceGlyph[], bars: readonly Pick<BarLayout, 'system' | 'x' | 'width'>[], S: number): SlideGlyph[] {
  const glyphOf = new Map(notes.map((n) => [n.index, n]));
  const edge = (system: number, side: 'left' | 'right') => {
    const line = bars.filter((b) => b.system === system);
    return side === 'left' ? Math.min(...line.map((b) => b.x)) : Math.max(...line.map((b) => b.x + b.width));
  };
  return slides.flatMap(({ from, to }): SlideGlyph[] => {
    const a = glyphOf.get(from), b = glyphOf.get(to);
    if (!a || !b) return [];
    const start = { x: Math.max(a.x + a.headRx, a.dot?.x ?? 0, a.dot2?.x ?? 0) + SLIDE_GAP * S, y: a.y };
    const end = { x: Math.min(b.accidentalLeft ?? b.x - b.headRx, ...graces.filter((g) => g.main === to).map((g) => g.left)) - SLIDE_GAP * S, y: b.y };
    const line = (system: number, p: typeof start, q: typeof end): SlideGlyph => ({ system, staff: a.staff, from, to, x1: p.x, y1: p.y, x2: q.x, y2: q.y });
    if (a.system === b.system) return end.x > start.x ? [line(a.system, start, end)] : [];
    // over a line's end: each part aims at the height half-way between the two notes, on its own staff
    const half = ((a.position - b.position) / 2) * (S / 2);
    const first = line(a.system, start, { x: edge(a.system, 'right') - SLIDE_GAP * S, y: a.y + half });
    const second = line(b.system, { x: edge(b.system, 'left') + SLIDE_GAP * S, y: b.y - half }, end);
    // a note right at the line's start leaves no room for a line that says anything
    return second.x2 - second.x1 < SLIDE_SHORTEST * S ? [first] : [first, second];
  });
}

/** The wavy lines of rolled chords and of glissandos, each only when the chart has some. */
export function layoutWaves(chart: Chart, notes: readonly NoteGlyph[], graces: readonly GraceGlyph[], bars: readonly Pick<BarLayout, 'system' | 'x' | 'width'>[], S: number): Pick<StaffLayout, 'rolls' | 'slides'> {
  const rolls = layoutRolls(notes, S), slides = layoutSlides(glissandosOf(chart), notes, graces, bars, S);
  return { ...(rolls.length > 0 ? { rolls } : {}), ...(slides.length > 0 ? { slides } : {}) };
}

/** A wavy line from one point to another, starting and ending on the straight line between them. */
export function slidePoints({ x1, y1, x2, y2 }: Pick<SlideGlyph, 'x1' | 'y1' | 'x2' | 'y2'>, S: number): { x: number; y: number }[] {
  const length = Math.max(1, Math.hypot(x2 - x1, y2 - y1));
  return wave(length, S).map(({ along, off }) => ({ x: x1 + ((x2 - x1) * along - (y2 - y1) * off) / length, y: y1 + ((y2 - y1) * along + (x2 - x1) * off) / length }));
}
