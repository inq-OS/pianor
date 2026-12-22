/**
 * What stands in the gap between the two staves of a grand staff, kept clear of both hands: the top staff's note names
 * (core_09.AC58) and its dynamic marks (core_09.AC15). Pure; it runs after both staves are laid out, as the gap belongs to
 * neither, and moves only what would land on ink.
 */
import { ACCIDENTAL_BOX, accidentalKind } from './accidentals.ts';
import type { BarLayout, BeamGlyph, NoteGlyph, SlurGlyph, SystemLayout } from './staffTypes.ts';

/** Half the height of a hint label, and from one line of a two-line label to the next (core_09.AC59), in staff spaces. */
export const LABEL_HALF = 0.55;
export const LABEL_LINE = 2 * LABEL_HALF + 0.1;
/** Between two stacked tempo scores of a chord, in staff spaces. */
export const SCORE_STEP = 1.4;

/** The width of one character of a hint label or a dynamic mark, in staff spaces (the staff's font at the size the view writes them). */
const CHAR = 0.66;
/** Where a dynamic's word starts, right of its mark's centre (as the view writes it). */
const WORD_OFFSET = 1.2;
/** How far to the side of its note a dynamic mark may stand in search of clear paper, and the step it looks by, in staff spaces. */
const MARK_REACH = 3;
const MARK_STEP = 0.25;

interface Box {
  x1: number;
  x2: number;
  y1: number;
  y2: number;
}

const overlap = (a: Box, b: Box) => Math.max(0, Math.min(a.x2, b.x2) - Math.max(a.x1, b.x1)) * Math.max(0, Math.min(a.y2, b.y2) - Math.max(a.y1, b.y1));

/** A note's name as drawn, both lines of it; none for a head that carries no name. */
function nameBox(n: NoteGlyph, S: number): Box[] {
  if (n.label === '') return [];
  const half = (Math.max(...n.label.split('\n').map((line) => line.length)) * CHAR * S) / 2;
  return [{ x1: n.column - half, x2: n.column + half, y1: n.labelY - LABEL_HALF * S, y2: n.labelY + ((n.labelLines - 1) * LABEL_LINE + LABEL_HALF) * S }];
}

/** The finger beside a head, or none. */
const fingerBox = (n: NoteGlyph, S: number): Box[] =>
  (n.headFinger === null ? [] : [{ x1: n.fingerX - (CHAR * S) / 2, x2: n.fingerX + (CHAR * S) / 2, y1: n.y - LABEL_HALF * S, y2: n.y + LABEL_HALF * S }]);

/** A note's ink: its head, its stem and its accidental. */
function inkBoxes(n: NoteGlyph, S: number): Box[] {
  const out: Box[] = [{ x1: n.x - n.headRx, x2: n.x + n.headRx, y1: n.y - n.headRy, y2: n.y + n.headRy }];
  if (n.stem) out.push({ x1: n.stem.x - 0.05 * S, x2: n.stem.x + 0.05 * S, y1: Math.min(n.stem.y1, n.stem.y2), y2: Math.max(n.stem.y1, n.stem.y2) });
  if (n.accidental) {
    const box = ACCIDENTAL_BOX[accidentalKind(n.accidental.alter)];
    out.push({ x1: n.accidental.x - (box.width * S) / 2, x2: n.accidental.x + (box.width * S) / 2, y1: n.accidental.y - box.up * S, y2: n.accidental.y + box.down * S });
  }
  return out;
}

const beamBox = (b: BeamGlyph): Box => ({ x1: b.x1, x2: b.x2, y1: b.up ? b.y : b.y - b.thickness, y2: b.up ? b.y + b.thickness : b.y });

/** What the gap needs of a layout: both staves' glyphs in one list each. */
export interface GapInk {
  notes: readonly NoteGlyph[];
  beams: readonly BeamGlyph[];
  slurs: readonly SlurGlyph[];
  /** The marks over the notes (ornament signs, articulations): `staff`, their centre and their box. */
  marks: readonly { system: number; staff: number; x: number; y: number; width: number; height: number }[];
  bars: readonly BarLayout[];
  systems: readonly SystemLayout[];
  staffSpace: number;
}

/**
 * A name of the top staff that would lie on a head, stem, beam or accidental of the staff under it stands over its note
 * instead, where nothing of the other hand is (core_09.AC58); the tempo scores then start a step further up. A note under
 * a slur keeps its name below, as the slur runs where the name would go.
 */
export function clearNames(ink: GapInk, tickOf: (n: NoteGlyph) => number): void {
  const S = ink.staffSpace;
  const lower = byBar(ink.notes.filter((n) => n.staff === 1));
  for (const n of ink.notes) {
    if (n.staff !== 0 || n.label === '') continue;
    const [name] = nameBox(n, S);
    const under = [...(lower.get(n.bar) ?? []).flatMap((m) => inkBoxes(m, S)), ...ink.beams.filter((b) => b.staff === 1 && b.system === n.system).map(beamBox)];
    if (!under.some((b) => overlap(name!, b) > 0)) continue;
    if (ink.slurs.some((s) => s.staff === 0 && s.system === n.system && s.up && s.x1 <= n.x + 2 * n.headRx && s.x2 >= n.x - 2 * n.headRx)) continue;
    const over = ink.marks.filter((m) => m.staff === 0 && m.system === n.system && Math.abs(m.x - n.column) < m.width).map((m) => m.y - m.height / 2 - LABEL_HALF * S);
    n.labelY = Math.min(n.fingerY, ...over) - (n.labelLines - 1) * LABEL_LINE * S;
    for (const m of ink.notes) if (m.staff === 0 && m.bar === n.bar && tickOf(m) === tickOf(n)) m.scoreY += n.labelY - n.fingerY - SCORE_STEP * S;
  }
}

/**
 * The top staff's dynamic marks go between the staves (core_09.AC15): halfway, under their note; where ink or a name is in
 * the way, at the nearest clear place in the gap, up or down in it or beside the note (left first, as printed music has it),
 * never past halfway to its neighbours. A gap with no clear place gives the one with the least ink under it. The word beside a mark gets the clear width it has.
 */
export function placeGapDynamics(ink: GapInk): void {
  const S = ink.staffSpace;
  const bars = new Map(ink.bars.map((b) => [b.index, b]));
  const inBar = byBar(ink.notes);
  const placed: Box[] = [];
  for (const n of [...ink.notes].sort((a, b) => a.bar - b.bar || a.column - b.column)) {
    if (n.staff !== 0 || !n.dynamic) continue;
    const mark = n.dynamic;
    const [upper, lower] = ink.systems[n.system]!.staves;
    const middle = (upper!.bottomLineY + lower!.topLineY) / 2;
    const reach = Math.max(0, (lower!.topLineY - upper!.bottomLineY) / 2 - LABEL_HALF * S);
    const half = (mark.text.length * CHAR * S) / 2;
    const near = [n.bar - 1, n.bar, n.bar + 1].flatMap((b) => inBar.get(b) ?? []).filter((m) => m.system === n.system);
    const boxes = [...near.flatMap((m) => [...inkBoxes(m, S), ...nameBox(m, S), ...fingerBox(m, S)]), ...ink.beams.filter((b) => b.system === n.system).map(beamBox), ...placed];
    const before = Math.max(-Infinity, ...near.filter((m) => m.column < n.column - 0.1 * S).map((m) => m.column));
    const left = Math.max(n.column - MARK_REACH * S, bars.get(n.bar)!.x + half, (before + n.column) / 2);
    const at = (x: number, y: number): Box => ({ x1: x - half, x2: x + half, y1: y - LABEL_HALF * S, y2: y + LABEL_HALF * S });
    const after = Math.min(Infinity, ...near.filter((m) => m.column > n.column + 0.1 * S).map((m) => m.column));
    const bar = bars.get(n.bar)!;
    const right = Math.min(n.column + MARK_REACH * S, bar.x + bar.width - half, (after + n.column) / 2);
    const xs = [n.column];
    for (let d = MARK_STEP * S; d <= MARK_REACH * S; d += MARK_STEP * S) {
      if (n.column - d >= left) xs.push(n.column - d);
      if (n.column + d <= right) xs.push(n.column + d);
    }
    let best = { x: n.column, y: middle, hit: Infinity, far: Infinity };
    for (const x of xs) {
      for (let dy = 0; dy <= reach + 1e-6; dy += MARK_STEP * S) {
        for (const y of dy === 0 ? [middle] : [middle - dy, middle + dy]) {
          const hit = boxes.reduce((sum, b) => sum + overlap(at(x, y), b), 0);
          const far = Math.max(n.column - x, 1.5 * (x - n.column)) + dy;
          if (hit < best.hit - 1e-6 || (hit < best.hit + 1e-6 && far < best.far)) best = { x, y, hit, far };
        }
      }
    }
    mark.x = best.x;
    mark.y = best.y;
    const box = at(best.x, best.y);
    placed.push(box);
    const wordLeft = best.x + WORD_OFFSET * S;
    const ahead = boxes.filter((b) => b.x2 > wordLeft && b.y1 < box.y2 && b.y2 > box.y1).map((b) => b.x1);
    mark.wordRoom = Math.max(0, Math.min(ink.systems[n.system]!.right, ...ahead) - wordLeft);
  }
}

function byBar(notes: readonly NoteGlyph[]): Map<number, NoteGlyph[]> {
  const out = new Map<number, NoteGlyph[]>();
  for (const n of notes) {
    const bar = out.get(n.bar);
    if (bar) bar.push(n);
    else out.set(n.bar, [n]);
  }
  return out;
}
