import type { Articulation } from '../../../core/chart/articulations';
import type { Hairpin } from '../../../core/chart/directions';
import type { Dynamic } from '../../../core/chart/dynamics';
import { ITEM_INK, ITEM_SIGNS, ITEM_SIZE, itemPicture, signOnly, type ItemSign, type RoadItem } from '../pixel/itemArt';
import type { LengthId } from '../pixel/lengthArt';
import { C } from '../pixel/palette';
import type { Clef } from '../../../core/chart/pitch';
import { ACCIDENTAL_STROKES, BASS_CLEF_BALL, BASS_CLEF_DOTS, BASS_CLEF_STROKE, CODA_CROSS, CODA_OVAL, QUARTER_REST_STROKE, SEGNO_DOTS, SEGNO_SLASH, SEGNO_STROKE, TREBLE_CLEF_STROKE, smoothPath, type Pt } from '../staff/glyphs';
import { ellipse, line, loop, partsBounds, pt, rect, scaleParts, text, type SharpIcon, type SharpPart } from './shapes';

/**
 * The piece maker's items as sharp shapes (d338): each scrap of `itemArt.ts` as a flat plate in the parchment's colours,
 * the sign on it in the staff's ink, in the same box on the fine grid (`ITEM_SIZE`, 56 x 40, half an art pixel to a unit).
 * The signs follow the pixel ones' geometry (the note heads leaning as on the staff, the stems, flags and dots), the sharp,
 * flat, natural and quarter rest are the staff's own strokes and a dynamic is the staff's bold italic, so the student
 * learns one picture for a sign (AX-0). Named `item.<sign>`; an item's sign alone, as the bubble and the strip show it
 * (`signOnly`), is `item.<sign>.sign.<w>x<h>` (`itemSignCut`). Drawn for this project; no pack (d084).
 */
const INK = ITEM_INK;
const { width: WIDTH, height: HEIGHT } = ITEM_SIZE;
/** How far a note head leans, as on the staff and the pixel items. */
const TILT = -0.38;

type Parts = SharpPart[];

/** Points round an ellipse turned by `tilt` radians (as `itemArt`'s `ellipse`). */
function tilted(cx: number, cy: number, rx: number, ry: number, tilt: number, steps = 32): Pt[] {
  const c = Math.cos(tilt), s = Math.sin(tilt);
  return Array.from({ length: steps }, (_, i) => {
    const a = (2 * Math.PI * i) / steps;
    const u = rx * Math.cos(a), v = ry * Math.sin(a);
    return pt(cx + u * c - v * s, cy + u * s + v * c);
  });
}

/** Points along part of an ellipse from angle `from` to `to` (as `itemArt`'s `arc`). */
const along = (cx: number, cy: number, rx: number, ry: number, from: number, to: number, steps = 24): Pt[] =>
  Array.from({ length: steps + 1 }, (_, k) => pt(cx + rx * Math.cos(from + ((to - from) * k) / steps), cy + ry * Math.sin(from + ((to - from) * k) / steps)));

const dot = (cx: number, cy: number): SharpPart => ellipse(cx, cy, 2.4, 2.4, { fill: INK });
const head = (cx: number, cy: number, rx: number, ry: number, hollow?: { rx: number; ry: number; tilt: number }): SharpPart => ({
  kind: 'polygon', points: tilted(cx, cy, rx, ry, TILT), fill: INK, ...(hollow ? { holes: [tilted(cx, cy, hollow.rx, hollow.ry, hollow.tilt)] } : {}),
});
const stroke = (points: readonly Pt[], width: number): SharpPart => line(smoothPath(points, 6), width, INK);

function note(length: LengthId): Parts {
  if (length === 'whole') return [{ kind: 'polygon', points: tilted(28, 22, 10, 6.5, 0), fill: INK, holes: [tilted(28, 22, 4.2, 4.6, 0.9)] }];
  const flagged = length === 'eighth' || length === 'dottedEighth' || length === 'sixteenth';
  const dotted = length === 'dottedHalf' || length === 'dottedQuarter' || length === 'dottedEighth';
  const cx = flagged || dotted ? 22 : 24;
  const hollow = length === 'half' || length === 'dottedHalf';
  const parts: Parts = [head(cx, 30, 7.2, 5, hollow ? { rx: 4.2, ry: 2, tilt: TILT - 0.2 } : undefined), rect(cx + 4.6, 4, 2.8, 26, INK)];
  if (flagged) parts.push(stroke([pt(cx + 7, 5), pt(cx + 12, 10), pt(cx + 14, 16), pt(cx + 12, 22)], 3));
  if (length === 'sixteenth') parts.push(stroke([pt(cx + 7, 12), pt(cx + 12, 17), pt(cx + 14, 23), pt(cx + 12, 28)], 3));
  if (dotted) parts.push(dot(cx + 14, 31));
  return parts;
}

/** The staff's quarter rest in the box from (x0, y0) to (x1, y1). */
function quarterRest(x0: number, y0: number, x1: number, y1: number): SharpPart {
  const xs = QUARTER_REST_STROKE.map((p) => p.x), ys = QUARTER_REST_STROKE.map((p) => p.y);
  const [minX, maxX, minY, maxY] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  return line(QUARTER_REST_STROKE.map((p) => pt(x0 + ((p.x - minX) / (maxX - minX)) * (x1 - x0), y0 + ((p.y - minY) / (maxY - minY)) * (y1 - y0))), 4.2, INK);
}

/** An eighth rest's blob at (x, y), its hook and its stem down to (sx, bottom). */
const eighthRest = (x: number, y: number, hookTo: Pt, bottom: Pt): Parts => [ellipse(x, y, 3.6, 3.6, { fill: INK }), line([pt(x, y + 2), pt(hookTo.x - 4, y + 2), hookTo], 3, INK), line([hookTo, bottom], 3.2, INK)];

function rest(length: LengthId): Parts {
  switch (length) {
    case 'whole': return [rect(14, 15, 28, 2, INK), rect(20, 17, 16, 7, INK)];
    case 'half': return [rect(20, 16, 16, 7, INK), rect(14, 23, 28, 2, INK)];
    case 'dottedHalf': return [rect(16, 16, 16, 7, INK), rect(10, 23, 28, 2, INK), dot(43, 20)];
    case 'quarter': return [quarterRest(22, 4, 33, 36)];
    case 'dottedQuarter': return [quarterRest(18, 4, 29, 36), dot(38, 20)];
    case 'eighth': return eighthRest(23, 11, pt(34, 9), pt(26, 34));
    case 'dottedEighth': return [...eighthRest(19, 11, pt(30, 9), pt(22, 34)), dot(38, 20)];
    case 'sixteenth': return [...eighthRest(25, 7, pt(36, 5), pt(26, 36)), ellipse(21, 17, 3.6, 3.6, { fill: INK }), line([pt(21, 19), pt(31, 18)], 3, INK)];
  }
}

/** A sign of the staff (`ACCIDENTAL_STROKES`) at (cx, cy), `space` units to a staff space, its thin strokes no thinner than the pixel sign's. */
function staffSign(kind: 'sharp' | 'flat' | 'natural', cx: number, cy: number, space: number): Parts {
  return ACCIDENTAL_STROKES[kind].map((s) => line(s.points.map((p) => pt(cx + p.x * space * 1.4, cy + p.y * space)), Math.max(2.6, s.width * space), INK, 'butt'));
}

/** Two notes under a tie; `toNote` adds an arrow head at its right end: from this note to that one. */
function tie(toNote: boolean): Parts {
  return [
    line(along(28, 24, 16, 12, Math.PI + 0.25, 2 * Math.PI - 0.25), 3.4, INK),
    line(along(28, 25, 16, 10, Math.PI + 0.5, 2 * Math.PI - 0.5), 2.6, INK),
    head(11, 30, 5.6, 4),
    head(45, 30, 5.6, 4),
    ...(toNote ? [line([pt(38, 14), pt(43, 20), pt(49, 14)], 3, INK)] : []),
  ];
}

/** A dynamic in the staff's own bold italic, centred on the scrap. */
const dynamic = (mark: Dynamic): Parts => [text(mark, WIDTH / 2, 10, 18, INK, 'center', true)];

/** A repeat sign: the thick and the thin bar line and two dots, the dots on the side the repeat looks back to; moved `dx`. */
function repeat(end: boolean, dx = 0): Parts {
  const x = (at: number, w = 0) => (end ? WIDTH - at - w : at) + dx;
  return [rect(x(16, 5), 4, 5, 32, INK), rect(x(24, 2), 4, 2, 32, INK), ellipse(x(31), 15, 2.4, 2.4, { fill: INK }), ellipse(x(31), 25, 2.4, 2.4, { fill: INK })];
}

/** A wedge from x0 to x1 round the line y, `open` high at its wide end. */
function wedge(kind: Hairpin, x0: number, x1: number, y: number, open: number): SharpPart {
  const [tip, wide] = kind === 'crescendo' ? [x0, x1] : [x1, x0];
  return line([pt(wide, y - open / 2), pt(tip, y), pt(wide, y + open / 2)], 3, INK);
}

/** A mark of how a note is played, over a note head at (28, 30). */
function articulation(kind: Articulation): Parts {
  switch (kind) {
    case 'staccato': return [ellipse(28, 14, 3, 3, { fill: INK })];
    case 'tenuto': return [rect(18, 12.5, 20, 3, INK)];
    case 'accent': return [line([pt(18, 7), pt(38, 13), pt(18, 19)], 3.2, INK)];
    case 'marcato': return [line([pt(20, 20), pt(28, 5), pt(36, 20)], 3.6, INK)];
    case 'staccatissimo': return [{ kind: 'polygon', points: [pt(23.5, 6), pt(32.5, 6), pt(28, 20)], fill: INK }];
    case 'fermata': return [line(along(28, 18, 11, 11, Math.PI, 2 * Math.PI), 3.2, INK), ellipse(28, 16, 2.6, 2.6, { fill: INK })];
  }
}

/** The staff's own clefs. */
function clef(kind: Clef): Parts {
  const at = (S: number, dx: number, dy: number) => (p: Pt) => pt(28 + (p.x - dx) * S, 20 + (p.y - dy) * S);
  if (kind === 'treble') return [line(TREBLE_CLEF_STROKE.map(at(4.6, 1.35, 3.55)), 2.6, INK)];
  const place = at(9, 1.55, 1.75), ball = place(BASS_CLEF_BALL);
  return [line(BASS_CLEF_STROKE.map(place), 3.6, INK), ellipse(ball.x, ball.y, BASS_CLEF_BALL.r * 9, BASS_CLEF_BALL.r * 9, { fill: INK }), ...BASS_CLEF_DOTS.map(place).map((p) => ellipse(p.x, p.y, 2, 2, { fill: INK }))];
}

/** A sign of the way back: the staff's segno or coda, or its words in the staff's bold. */
function road(item: RoadItem): Parts {
  const at = (x: number, S: number) => (p: Pt) => pt(x + p.x * S, 20 + p.y * S);
  const coda = (x: number, S: number): Parts => [ellipse(x, 20, (CODA_OVAL.width / 2) * S, (CODA_OVAL.height / 2) * S, { stroke: INK, width: 2.8 }), ...CODA_CROSS.map((l) => line(l.map(at(x, S)), 2.2, INK))];
  switch (item) {
    case 'segno': return [line(SEGNO_STROKE.map(at(28, 15)), 3.4, INK), line(SEGNO_SLASH.map(at(28, 15)), 2.2, INK), ...SEGNO_DOTS.map(at(28, 15)).map((p) => ellipse(p.x, p.y, 2, 2, { fill: INK }))];
    case 'coda': return coda(28, 16);
    case 'toCoda': return [text('To', 17, 15, 10, INK), ...coda(39, 13)];
    case 'fine': return [text('Fine', 28, 14, 12, INK)];
    default: return [text(item, 28, 14, 12, INK)];
  }
}

function sign(name: ItemSign): Parts {
  if (name.startsWith('note.')) return note(name.slice(5) as LengthId);
  if (name.startsWith('rest.')) return rest(name.slice(5) as LengthId);
  if (name.startsWith('dynamic.')) return dynamic(name.slice(8) as Dynamic);
  if (name.startsWith('clef.')) return clef(name.slice(5) as Clef);
  if (name.startsWith('road.')) return road(name.slice(5) as RoadItem);
  if (name.startsWith('wedge.')) return [wedge(name.slice(6) as Hairpin, 8, 48, 20, 16)];
  if (name.startsWith('mark.')) return [head(28, 30, 7.2, 5), ...articulation(name.slice(5) as Articulation)];
  // an accent and a dot at the accidental's side
  if (name.startsWith('marked.')) return [...scaleParts(sign(name.slice(7) as ItemSign), 1, pt(28, 20), pt(18, 20)), line([pt(36, 7), pt(48, 12), pt(36, 17)], 3, INK), ellipse(42, 28, 3, 3, { fill: INK })];
  switch (name) {
    case 'sharp': return staffSign('sharp', 28, 20, 12);
    case 'flat': return staffSign('flat', 26, 25, 14);
    case 'natural': return staffSign('natural', 28, 20, 11);
    case 'tie': return tie(false);
    case 'tieTo': return tie(true);
    case 'curves': return [...tie(false), ellipse(28, 23, 3.4, 3, { stroke: INK, width: 2.6 }), ellipse(28, 31, 4.1, 3.6, { stroke: INK, width: 2.6 })];
    case 'words': return [text('rit.', 28, 12, 15, INK, 'center', true)];
    case 'loudness': return [text('f', 28, 2, 14, INK, 'center', true), wedge('crescendo', 12, 44, 29, 11)];
    case 'barMarks': return [wedge('crescendo', 10, 46, 9, 11), head(18, 24, 5.6, 4), dot(18, 34), head(38, 24, 5.6, 4), dot(38, 34)];
    case 'tieOff': return [...tie(false), line([pt(14, 36), pt(42, 6)], 3.6, INK)];
    case 'repeatStart': return repeat(false);
    case 'repeatEnd': return repeat(true);
    case 'repeat': return [...repeat(false, -10), ...repeat(true, 10)];
    case 'endings': return [
      line([pt(8, 18), pt(8, 9), pt(25, 9), pt(25, 18)], 2, INK, 'butt'), text('1', 16.5, 12, 11, INK, 'center', true),
      line([pt(31, 18), pt(31, 9), pt(49, 9)], 2, INK, 'butt'), text('2', 40, 12, 11, INK, 'center', true),
      rect(27, 14, 2, 20, INK),
    ];
    default: return [];
  }
}

/** The scrap's sides, as `itemArt`'s (before its tears), and the room a sign keeps inside them. */
const SCRAP = { left: 3, top: 1, right: 53, bottom: 39 } as const;
const INNER = { left: 6, top: 4, right: 50, bottom: 36 } as const;

/** The sign moved to the scrap's middle, and made smaller where it would come nearer its edge than the pixel item lets it. */
function fitted(parts: Parts): Parts {
  if (parts.length === 0 || parts.every((p) => p.kind === 'text')) return parts;
  const b = partsBounds(parts);
  const k = Math.min(1, (INNER.right - INNER.left) / (b.right - b.left), (INNER.bottom - INNER.top) / (b.bottom - b.top));
  return scaleParts(parts, k, pt((b.left + b.right) / 2, (b.top + b.bottom) / 2), pt((INNER.left + INNER.right) / 2, (INNER.top + INNER.bottom) / 2));
}

/** The plate of a scrap: the groove round it, its rim a tone darker than its pale body, flat (no tears or grain). */
const plate = (): Parts => {
  const { left, top, right, bottom } = SCRAP;
  return [
    loop([pt(left - 0.5, top - 0.5), pt(right + 0.5, top - 0.5), pt(right + 0.5, bottom + 0.5), pt(left - 0.5, bottom + 0.5)], 1, C.groove),
    rect(left, top, right - left, bottom - top, C.buff, 1),
    rect(left + 1.2, top + 1.2, right - left - 2.4, bottom - top - 2.4, C.buffLight, 0.8),
    rect(left + 2.5, top + 2.5, right - left - 5, bottom - top - 5, C.cream, 0.6),
  ];
};

/** An item: its plate with the sign on it, `ITEM_SIZE`. */
export function itemShape(name: ItemSign): SharpIcon {
  return { width: WIDTH, height: HEIGHT, parts: [...plate(), ...fitted(sign(name))] };
}

/** Every item by its name (`item.<sign>`). */
export const ITEM_ICONS: Readonly<Record<string, () => SharpIcon>> = Object.fromEntries(ITEM_SIGNS.map((name) => [`item.${name}`, () => itemShape(name)]));

const CUT = /^item\.(.+)\.sign\.(\d+)x(\d+)$/;

/**
 * An item's sign alone in white (`signOnly`'s cut, `item.<sign>.sign.<w>x<h>`), in the same box as that cut: the sign
 * scaled to fill it and centred; null for another name or an item with no sign.
 */
export function itemSignCut(id: string): SharpIcon | null {
  const match = CUT.exec(id);
  if (!match) return null;
  const name = match[1] as ItemSign;
  if (!ITEM_SIGNS.includes(name)) return null;
  const parts = fitted(sign(name)).map((part): SharpPart => ({ ...part, ...('fill' in part && part.fill !== undefined ? { fill: C.white } : {}), ...('stroke' in part && part.stroke !== undefined ? { stroke: C.white } : {}) }));
  if (parts.length === 0) return null;
  const box = signOnly(itemPicture(name), Number(match[2]), Number(match[3]));
  const b = partsBounds(parts);
  const k = Math.min(box.width / (b.right - b.left), box.height / (b.bottom - b.top));
  return { width: box.width, height: box.height, parts: scaleParts(parts, k, pt((b.left + b.right) / 2, (b.top + b.bottom) / 2), pt(box.width / 2, box.height / 2)) };
}
