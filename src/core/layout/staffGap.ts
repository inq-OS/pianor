/**
 * What stands in the gap between the two staves of a grand staff, kept clear of both hands: the top staff's note names
 * (core_09.AC58) and its dynamic marks (core_09.AC15), and the bottom staff's hand-shift arrows (ft_1_30.AC10). Pure; it runs after both staves are laid out, as the gap belongs to
 * neither, and moves only what would land on ink.
 */
import { ACCIDENTAL_BOX, accidentalKind } from './accidentals.ts';
import type { BarLayout, BeamGlyph, HairpinGlyph, NoteGlyph, SlurGlyph, StaffLayout, SystemLayout } from './staffTypes.ts';

/** Half the height of a hint label, and from one line of a two-line label to the next (core_09.AC59), in staff spaces. */
export const LABEL_HALF = 0.55;
export const LABEL_LINE = 2 * LABEL_HALF + 0.1;
/** Between two stacked tempo scores of a chord, in staff spaces. */
export const SCORE_STEP = 1.4;

/** The width of one character of a hint label or a dynamic mark, in staff spaces (the staff's font at the size the view writes them). */
const CHAR = 0.66;
/** Where a dynamic's word starts, right of its mark's centre (as the view writes it). */
const WORD_OFFSET = 1.2;
/** How far to the side of its note a mark may stand in search of clear paper, and the step it looks by, in staff spaces. */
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
  /** Octave lines that stand in the gap already (core_09.AC103), from their sign to their end. */
  lines?: readonly { system: number; x1: number; x2: number; y: number }[];
}

const lineBoxes = (ink: Pick<GapInk, 'lines' | 'staffSpace'>, system: number): Box[] =>
  (ink.lines ?? []).filter((l) => l.system === system).map((l) => ({ x1: l.x1, x2: l.x2, y1: l.y - LABEL_HALF * ink.staffSpace, y2: l.y + LABEL_HALF * ink.staffSpace }));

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
 * The nearest clear place for a mark of `half` by `tall` (half its width and height) that belongs to the note `n`: at `y`
 * or up and down from it by `reach`, under or beside the note (left first, as printed music has it), in its bar and never
 * past halfway to its neighbours. Without a clear place, the one with the least ink under it.
 */
function clearPlace(n: NoteGlyph, boxes: readonly Box[], near: readonly NoteGlyph[], bar: BarLayout, S: number, size: { half: number; tall: number }, y: number, reach: number): { x: number; y: number; box: Box } {
  const { half, tall } = size;
  const before = Math.max(-Infinity, ...near.filter((m) => m.column < n.column - 0.1 * S).map((m) => m.column));
  const after = Math.min(Infinity, ...near.filter((m) => m.column > n.column + 0.1 * S).map((m) => m.column));
  const left = Math.max(bar.x + half, (before + n.column) / 2);
  const right = Math.min(bar.x + bar.width - half, (after + n.column) / 2);
  const xs = [n.column];
  for (let d = MARK_STEP * S; d <= MARK_REACH * S; d += MARK_STEP * S) {
    if (n.column - d >= left) xs.push(n.column - d);
    if (n.column + d <= right) xs.push(n.column + d);
  }
  const at = (x: number, cy: number): Box => ({ x1: x - half, x2: x + half, y1: cy - tall, y2: cy + tall });
  // only the ink the mark could reach: a line of a big piece holds hundreds of boxes, and some hundred places are tried
  const from = Math.min(...xs) - half, to = Math.max(...xs) + half;
  const reached = boxes.filter((b) => b.x2 > from && b.x1 < to && b.y2 > y - reach - tall && b.y1 < y + reach + tall);
  let best = { x: n.column, y, hit: Infinity, far: Infinity };
  for (const x of xs) {
    for (let dy = 0; dy <= reach + 1e-6; dy += MARK_STEP * S) {
      for (const cy of dy === 0 ? [y] : [y - dy, y + dy]) {
        const hit = reached.reduce((sum, b) => sum + overlap(at(x, cy), b), 0);
        const far = Math.max(n.column - x, 1.5 * (x - n.column)) + dy;
        if (hit < best.hit - 1e-6 || (hit < best.hit + 1e-6 && far < best.far)) best = { x, y: cy, hit, far };
      }
    }
  }
  return { x: best.x, y: best.y, box: at(best.x, best.y) };
}

/** The notes of the bar of `n` and of the bars beside it on its line. */
const nearOf = (n: NoteGlyph, inBar: ReadonlyMap<number, NoteGlyph[]>) => [n.bar - 1, n.bar, n.bar + 1].flatMap((b) => inBar.get(b) ?? []).filter((m) => m.system === n.system);
const noteBoxes = (m: NoteGlyph, S: number) => [...inkBoxes(m, S), ...nameBox(m, S), ...fingerBox(m, S)];

/**
 * The top staff's dynamic marks go between the staves (core_09.AC15): halfway, under their note, or at the nearest clear
 * place in the gap (`clearPlace`). The word beside a mark gets the clear width it has.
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
    const near = nearOf(n, inBar);
    const boxes = [...near.flatMap((m) => noteBoxes(m, S)), ...ink.beams.filter((b) => b.system === n.system).map(beamBox), ...lineBoxes(ink, n.system), ...placed];
    const { x, y, box } = clearPlace(
      n, boxes, near, bars.get(n.bar)!, S, { half: (mark.text.length * CHAR * S) / 2, tall: LABEL_HALF * S },
      (upper!.bottomLineY + lower!.topLineY) / 2, Math.max(0, (lower!.topLineY - upper!.bottomLineY) / 2 - LABEL_HALF * S),
    );
    mark.x = x;
    mark.y = y;
    placed.push(box);
    const wordLeft = x + WORD_OFFSET * S;
    const ahead = boxes.filter((b) => b.x2 > wordLeft && b.y1 < box.y2 && b.y2 > box.y1).map((b) => b.x1);
    mark.wordRoom = Math.max(0, Math.min(ink.systems[n.system]!.right, ...ahead) - wordLeft);
  }
}

/** How wide a hairpin opens, and the clear space from its ends to a mark or a note beside them, in staff spaces. */
export const HAIRPIN = { open: 1.1, clear: 0.4 } as const;

/** The box of a dynamic mark's letters. */
const dynamicBox = (n: NoteGlyph, S: number): Box[] => {
  if (!n.dynamic) return [];
  const half = (n.dynamic.text.length * CHAR * S) / 2;
  return [{ x1: n.dynamic.x - half, x2: n.dynamic.x + half, y1: n.dynamic.y - LABEL_HALF * S, y2: n.dynamic.y + LABEL_HALF * S }];
};

/** The height between the staves where a hairpin from `x1` to `x2` covers the least ink, nearest to `level` (its mark's) or to halfway. */
function gapHeight(ink: Omit<GapInk, 'slurs' | 'marks'>, system: number, { x1, x2 }: { x1: number; x2: number }, half: number, level?: number): number {
  const S = ink.staffSpace, staves = ink.systems[system]!.staves, top = staves[0]!, bottom = staves[1]!;
  const middle = (top.bottomLineY + bottom.topLineY) / 2, from = level ?? middle;
  const near = ink.notes.filter((n) => n.system === system && n.column >= x1 - 2 * S && n.column <= x2 + 2 * S);
  const boxes = [...near.flatMap((n) => [...noteBoxes(n, S), ...dynamicBox(n, S)]), ...ink.beams.filter((b) => b.system === system).map(beamBox), ...lineBoxes(ink, system)];
  const reach = Math.max(0, (bottom.topLineY - top.bottomLineY) / 2 - half);
  let y = from, best = Infinity;
  for (let d = 0; d <= 2 * reach + 1e-6; d += MARK_STEP * S) for (const cy of d === 0 ? [from] : [from - d, from + d]) {
    if (d > 0 && Math.abs(cy - middle) > reach) continue;
    const hit = boxes.reduce((sum, b) => sum + overlap({ x1, x2, y1: cy - half, y2: cy + half }, b), 0);
    if (hit < best - 1e-6) [best, y] = [hit, cy];
  }
  return y;
}

/**
 * The hairpins (core_09.AC86), a part for each line one crosses: from its first note to where its last note ends, short of the
 * bar line or the note there and clear of a dynamic mark at either end, level with that mark. Under the names of its staff's
 * notes; the top staff's of two between the staves, at the height with the least ink under it. `drop`: from a name down to it.
 */
export function layoutHairpins(
  ink: Omit<GapInk, 'slurs' | 'marks'>, spans: readonly { index: number; staff: number; kind: HairpinGlyph['kind']; startTick: number; endTick: number }[], tickOf: (n: NoteGlyph) => number, drop: number,
): HairpinGlyph[] {
  const S = ink.staffSpace, half = (HAIRPIN.open * S) / 2;
  const out: HairpinGlyph[] = [], under: { pin: HairpinGlyph; marks: NoteGlyph[] }[] = [];
  for (const { index, staff, kind, startTick, endTick } of spans) {
    const own = ink.notes.filter((n) => n.staff === staff);
    const lines = [...new Set(own.filter((n) => tickOf(n) >= startTick && tickOf(n) < endTick).map((n) => n.system))].sort((a, b) => a - b);
    const parts = lines.map((system) => {
      const here = own.filter((n) => n.system === system);
      const covered = here.filter((n) => tickOf(n) >= startTick && tickOf(n) < endTick);
      const first = covered.reduce((a, b) => (b.column < a.column ? b : a)), last = covered.reduce((a, b) => (b.column > a.column ? b : a));
      const next = here.filter((n) => tickOf(n) >= endTick).reduce<NoteGlyph | null>((a, b) => (a && a.column <= b.column ? a : b), null);
      const bar = ink.bars.find((b) => b.index === last.bar)!;
      const starts = system === lines[0], ends = system === lines.at(-1);
      const opening = here.filter((n) => tickOf(n) === tickOf(first)).flatMap((n) => dynamicBox(n, S));
      const x1 = starts && opening.length > 0 ? Math.max(...opening.map((b) => b.x2)) + HAIRPIN.clear * S : first.column - 0.6 * S;
      // up to a mark on the note it leads to, else to the bar line, else to that note
      const closing = next && ends ? here.filter((n) => tickOf(n) === tickOf(next)).flatMap((n) => dynamicBox(n, S)) : [];
      const right = closing.length > 0 && next!.bar === last.bar ? Math.min(...closing.map((b) => b.x1)) : next?.bar === last.bar && ends ? next.column - next.headRx : bar.x + bar.width;
      const x2 = Math.max(x1 + 1.5 * S, right - HAIRPIN.clear * S);
      return { system, x1, x2, marks: [...(starts ? here.filter((n) => n.dynamic && tickOf(n) === tickOf(first)) : []), ...(next && ends ? here.filter((n) => n.dynamic && tickOf(n) === tickOf(next)) : [])], covered };
    });
    const total = parts.reduce((sum, p) => sum + p.x2 - p.x1, 0);
    let run = 0;
    for (const { system, x1, x2, marks, covered } of parts) {
      const share = (at: number) => (kind === 'crescendo' ? at / total : 1 - at / total) * HAIRPIN.open * S;
      const open1 = share(run);
      run += x2 - x1;
      const staves = ink.systems[system]!.staves;
      const names = covered.map((n) => n.labelY + ((n.labelLines - 1) * LABEL_LINE + drop) * S);
      const gap = staff === 0 && staves.length > 1;
      const y = gap ? gapHeight(ink, system, { x1, x2 }, half, marks[0]?.dynamic?.y) : Math.max(...names, ...marks.map((n) => n.dynamic!.y));
      const pin = { index, system, staff, kind, x1, x2, y, open1, open2: share(run) };
      out.push(pin);
      if (!gap) under.push({ pin, marks });
    }
  }
  // the marks at its ends stand level with it, and with the next hairpin that shares one: the lowest of them gives the height
  for (let moved = true; moved;) {
    moved = false;
    for (const { pin, marks } of under) for (const { dynamic } of marks) {
      if (dynamic!.y === pin.y) continue;
      dynamic!.y = pin.y = Math.max(dynamic!.y, pin.y);
      moved = true;
    }
  }
  return out;
}

/** The hairpins to draw while some notes are `hidden`: one over hidden notes alone would tell which way a line not shown yet goes. */
export function hairpinsOver(layout: Pick<StaffLayout, 'hairpins' | 'notes'>, hidden: ReadonlySet<number>): readonly HairpinGlyph[] {
  return (layout.hairpins ?? []).filter((pin) => {
    const under = layout.notes.filter((n) => n.system === pin.system && n.staff === pin.staff && n.column >= pin.x1 && n.column <= pin.x2);
    return under.length === 0 || under.some((n) => !hidden.has(n.index));
  });
}

/** Half the length and half the height of a hand-shift arrow (ft_1_30 rule 4), in staff spaces, as the view draws it. */
export const SHIFT_ARROW = { half: 0.9, tall: 0.45 } as const;
/** How far over its staff or its note a shift arrow stands, in staff spaces. */
const SHIFT_RISE = 1.2;

/**
 * Where the hand-shift arrows stand (ft_1_30.AC10), by chart note index: over the staff and over the note. The bottom
 * staff's stand between the staves, where the top staff's low notes, names and marks are too, so each goes to the nearest
 * place clear of both hands (`clearPlace`).
 */
export function shiftPlaces(layout: Pick<StaffLayout, 'notes' | 'beams' | 'bars' | 'systems' | 'staffSpace' | 'octaves' | 'words'>, shifts: ReadonlyMap<number, 'up' | 'down'>): { note: number; system: number; staff: number; column: number; x: number; y: number; direction: 'up' | 'down' }[] {
  const S = layout.staffSpace;
  const bars = new Map(layout.bars.map((b) => [b.index, b]));
  const inBar = byBar(layout.notes);
  const lines = (layout.octaves ?? []).map((o) => ({ system: o.system, x1: layout.words?.find((w) => w.index === o.index && w.system === o.system)?.x ?? o.x1, x2: o.x2, y: o.y }));
  return layout.notes.flatMap((n) => {
    const direction = shifts.get(n.index);
    if (direction === undefined) return [];
    const staves = layout.systems[n.system]!.staves;
    const y = Math.min(staves[n.staff]!.topLineY, n.y - S) - SHIFT_RISE * S;
    const place = { note: n.index, system: n.system, staff: n.staff, column: n.column, x: n.column, y, direction };
    if (n.staff === 0) return [place];
    const near = nearOf(n, inBar);
    const dynamics = near.flatMap((m) => (m.dynamic ? [{ x1: m.dynamic.x - (m.dynamic.text.length * CHAR * S) / 2, x2: m.dynamic.x + (m.dynamic.text.length * CHAR * S) / 2, y1: m.dynamic.y - LABEL_HALF * S, y2: m.dynamic.y + LABEL_HALF * S }] : []));
    const boxes = [...near.flatMap((m) => noteBoxes(m, S)), ...dynamics, ...layout.beams.filter((b) => b.system === n.system).map(beamBox), ...lineBoxes({ lines, staffSpace: S }, n.system)];
    const { x, y: clear } = clearPlace(n, boxes, near, bars.get(n.bar)!, S, { half: SHIFT_ARROW.half * S, tall: SHIFT_ARROW.tall * S }, y, S);
    return [{ ...place, x, y: clear }];
  });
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
