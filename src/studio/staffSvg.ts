/**
 * The staff of the desk's stage as SVG (ft_1_43 rule 3): draws a `StaffLayout` with the shapes and strokes of the game's own
 * `StaffView`, in the layout's pixels. It only draws; what a press means is read in `stage.ts`.
 */
import { barShapes } from '../core/layout/barlines';
import { markSides } from '../core/layout/lessonMarks';
import { isChord, isNumeral, isScale, isTone } from '../core/lessons/parts';
import type { LessonMark } from '../core/lessons/lesson';
import { slurPoints, tiePoints } from '../core/layout/preview';
import { accidentalKind, type StaffLayout } from '../core/layout/staff';
import { ACCIDENTAL_STROKES, BASS_CLEF_BALL, BASS_CLEF_DOTS, BASS_CLEF_STROKE, BRACE_PATH, DIGITS, TREBLE_CLEF_STROKE, type Pt } from '../game/ui/staff/glyphs';
import { inkOf, MARK_INK, underMark } from '../game/markText';
import { hex, svg } from './dom';

export const INK = '#1d1b2a';
/** The note chosen on the staff. */
export const CHOSEN = '#7a1fa2';
/** A dashed outline and a ✎ tag round the chosen block on the picture. */
export function chosenOutline(x: number, y: number, w: number, hgt: number): SVGElement {
  return svg('g', { class: 'chosenMark', 'data-chosen': 'yes' },
    svg('rect', { x, y, width: w, height: hgt, fill: 'none', stroke: CHOSEN, 'stroke-dasharray': '3 2', 'pointer-events': 'none' }),
    svg('rect', { x: x + w - 12, y: y - 6, width: 12, height: 10, rx: 2, fill: CHOSEN, 'pointer-events': 'none' }),
    svg('text', { x: x + w - 6, y: y + 2, 'text-anchor': 'middle', class: 'chosenTag', 'pointer-events': 'none' }, '✎'));
}

const line = (x1: number, y1: number, x2: number, y2: number, width: number, ink = INK) => svg('line', { x1, y1, x2, y2, stroke: ink, 'stroke-width': width });
const stroke = (points: readonly Pt[], x: number, y: number, sx: number, sy: number, width: number, ink = INK) =>
  svg('polyline', { points: points.map((p) => `${(x + p.x * sx).toFixed(1)},${(y + p.y * sy).toFixed(1)}`).join(' '), fill: 'none', stroke: ink, 'stroke-width': width });
const dot = (cx: number, cy: number, r: number) => svg('circle', { cx, cy, r, fill: INK });

function accidental(alter: number, x: number, y: number, S: number, ink = INK): SVGElement[] {
  return ACCIDENTAL_STROKES[accidentalKind(alter)].map((s) => stroke(s.points, x, y, S, S, Math.max(2, s.width * S), ink));
}

/** A number in the staff's pixel digits, its middle at `cx`, `cy`. */
function digits(value: number, cx: number, cy: number, height: number): SVGElement[] {
  const cell = height / 5, text = String(value), left = cx - (text.length * 4 - 1) * cell / 2;
  return [...text].flatMap((digit, d) => DIGITS[digit]!.flatMap((row, r) => [...row].flatMap((mark, c) => (mark === '#' ? [svg('rect', { x: left + (d * 4 + c) * cell, y: cy - height / 2 + r * cell, width: cell + 0.3, height: cell + 0.3, fill: INK })] : []))));
}

/** The lines, clefs, signs and numbers of the staff, without its notes. */
function paper(layout: StaffLayout): SVGElement[] {
  const S = layout.staffSpace, thin = Math.max(1.5, S * 0.08), bars = barShapes(layout.barlines, layout.repeatSigns ?? [], S, thin);
  return [
    ...layout.staffLines.map((l) => line(l.x1, l.y, l.x2, l.y, thin)),
    ...bars.strokes.map((b) => line(b.x, b.y1, b.x, b.y2, b.width)),
    ...layout.braces.map((b) => stroke(BRACE_PATH, b.x - S * 1.1, b.y1, S * 1.1, b.y2 - b.y1, S * 0.22)),
    ...layout.clefs.flatMap((c) => (c.clef === 'treble' ? [stroke(TREBLE_CLEF_STROKE, c.x, c.y, S, S, S * 0.3)]
      : [stroke(BASS_CLEF_STROKE, c.x, c.y, S, S, S * 0.32), dot(c.x + BASS_CLEF_BALL.x * S, c.y + BASS_CLEF_BALL.y * S, BASS_CLEF_BALL.r * S), ...BASS_CLEF_DOTS.map((d) => dot(c.x + d.x * S, c.y + d.y * S, S * 0.2))])),
    ...layout.keySignature.flatMap((k) => accidental(k.alter, k.x, k.y, S)),
    ...layout.timeSignatures.flatMap((ts) => [...digits(ts.num, ts.x, ts.yNum, ts.digitHeight), ...digits(ts.den, ts.x, ts.yDen, ts.digitHeight)]),
  ];
}

/** Marks' letters stand this high, in staff spaces, each this wide by its height (STAFF_FONT is even). */
const MARK_LETTER = 1.5, LETTER_WIDTH = 0.6;

/**
 * The staff's marks (ft_1_44 rule 7) as the lesson screen has them: a bracket from note to note with what it says, over the staff or
 * under it where two would touch (`markSides`); on one note or one chord no bracket, and a ring round a tone out of the chord.
 */
export function drawMarks(layout: StaffLayout, marks: readonly LessonMark[], says: (mark: LessonMark) => { text: string; words: boolean }, faint: LessonMark | null = null): SVGElement {
  const S = layout.staffSpace, size = MARK_LETTER * S, g = svg('g', { 'pointer-events': 'none' });
  const scaled = marks.some((mark) => isScale(mark.kind));
  const placed = marks.flatMap((mark) => {
    const a = layout.notes.find((n) => n.index === mark.from), b = layout.notes.find((n) => n.index === mark.to), { text, words } = says(mark);
    return a && b ? [{ mark, a, b, text, beneath: words ? underMark(mark) : [], line: a.system, under: scaled && !isScale(mark.kind), from: a.x - S * 0.3, to: b.x + S * 0.3, width: text.length * size * LETTER_WIDTH }] : [];
  });
  const sides = markSides(placed, marks.some((mark) => isChord(mark.kind) || isNumeral(mark.kind)));
  placed.forEach((p, i) => {
    const { mark, a, b } = p, ink = hex(MARK_INK[inkOf(mark.kind)]), below = sides[i] === 'below', system = layout.systems[a.system]!;
    const near = layout.notes.filter((n) => n.system === a.system && ((n.index >= mark.from && n.index <= mark.to) || n.column === a.column));
    const top = Math.min(system.topLineY, ...near.map((n) => Math.min(n.y - n.headRy, n.stem?.y2 ?? n.y))), foot = Math.max(system.bottomLineY, ...near.map((n) => Math.max(n.y + n.headRy, n.stem?.y2 ?? n.y)));
    const y = below ? Math.min(layout.height - size, foot + (p.beneath.length > 0 ? 2.8 : 1.1) * S) : Math.max(size * 1.2, top - 1.1 * S), leg = (below ? -0.6 : 0.6) * S;
    const mine = svg('g', { opacity: faint && faint.kind === mark.kind && faint.from === mark.from && faint.to === mark.to ? 0.5 : 1 });
    g.append(mine);
    if (Math.abs(a.x - b.x) > 2 * S && a.system === b.system) mine.append(svg('path', { d: `M${p.from} ${y + leg}V${y}H${p.to}V${y + leg}`, fill: 'none', stroke: ink, 'stroke-width': S * 0.14 }));
    if (isTone(mark.kind)) mine.append(svg('circle', { cx: a.x, cy: a.y, r: S, fill: 'none', stroke: ink, 'stroke-width': S * 0.14 }));
    mine.append(svg('text', { x: (p.from + p.to) / 2, y: below ? y + size * 0.95 : y - size * 0.25, 'text-anchor': 'middle', class: 'staffMark', 'font-size': size, fill: ink, 'data-staff-mark': `${mark.kind}:${mark.from}:${mark.to}` }, p.text));
    for (const { text, from, to } of p.beneath) {
      const xs = [from, to].map((at) => layout.notes.find((n) => n.index === at)!.x);
      mine.append(svg('text', { x: (xs[0]! + xs[1]!) / 2, y: Math.min(layout.height, foot + 2 * S), 'text-anchor': 'middle', class: 'staffMark', 'font-size': size * 0.85, fill: ink }, text));
    }
  });
  return g;
}

/** The staff with its notes, ties and slurs, each head marked with its key (`data-note`; the second head of a tied note with none); note `chosen` in its own colour, with a ring. */
export function drawStaff(layout: StaffLayout, notes: readonly number[], chosen: number | null): SVGElement {
  const S = layout.staffSpace, thin = Math.max(1.5, S * 0.08);
  const curve = (points: readonly Pt[], width: number) => stroke(points, 0, 0, 1, 1, Math.max(2, S * width));
  const g = svg('g', { 'pointer-events': 'none' }, ...paper(layout), ...layout.ties.map((tie) => curve(tiePoints(tie), 0.13)), ...layout.slurs.map((slur) => curve(slurPoints(slur), 0.1)));
  for (const n of layout.notes) {
    const ink = n.index === chosen ? CHOSEN : INK;
    for (const l of n.ledgerLines) g.append(line(l.x1, l.y, l.x2, l.y, thin));
    if (n.stem) g.append(line(n.stem.x, n.stem.y1, n.stem.x, n.stem.y2, Math.max(2, S * 0.13), ink));
    if (n.accidental) g.append(...accidental(n.accidental.alter, n.accidental.x, n.accidental.y, S, ink));
    const thick = n.filled ? 0 : S * (n.value === 'whole' ? 0.32 : 0.24);
    g.append(svg('ellipse', { cx: n.x, cy: n.y, rx: n.headRx - thick / 2, ry: n.headRy - thick * 0.3, fill: n.filled ? ink : 'none', stroke: ink, 'stroke-width': thick, ...(n.index < notes.length ? { 'data-note': notes[n.index]!, 'data-note-at': n.index } : {}) }));
    if (n.index === chosen) g.append(svg('circle', { cx: n.x, cy: n.y, r: S * 0.95, fill: 'none', stroke: CHOSEN, 'stroke-width': thin * 1.5, 'data-note-chosen': notes[n.index]! }));
    if (n.headFinger !== null) g.append(svg('text', { x: n.fingerX, y: n.y + S * 0.4, 'text-anchor': 'middle', class: 'staffFinger', 'font-size': S * 1.2 }, String(n.headFinger)));
  }
  return g;
}
